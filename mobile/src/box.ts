import { apps, digitKeys, type Channel } from './shortcuts'
import { Buffer } from 'buffer'
import Tcp from 'react-native-tcp-socket'
import * as Store from 'expo-secure-store'
import { Frames, encode, decode, localAddress, type Fields } from './wire'
import { identity, proof, publicKey } from './identity'

export type Status = 'Connecting' | 'Enter TV code' | 'Ready' | 'Offline'
export async function connect(
  host: string,
  pair: boolean,
  update: (s: Status, message?: string) => void,
  cancelled: () => boolean = () => false,
) {
  if (!localAddress(host)) throw Error('Enter a local IPv4 address')
  const pinKey = 'box.' + host
  const pin = await Store.getItemAsync(pinKey)
  if (!pair && !pin) throw Error('Pair this box first')
  if (cancelled()) throw Error('Cancelled')
  if (pair)
    update('Connecting', 'Preparing phone. First setup may take a minute.')
  const options = {
    host,
    port: pair ? 6467 : 6466,
    ...(await identity()),
    rejectUnauthorized: false,
  }
  if (cancelled()) throw Error('Cancelled')
  update('Connecting')
  const frames = new Frames()
  let active = true,
    ready = false,
    waiting = false,
    features = 615,
    ime = 0,
    field = 0,
    focusedIme = false,
    focusedField = false
  let digitTimer: ReturnType<typeof setTimeout> | undefined
  function cancelDigits() {
    clearTimeout(digitTimer)
    digitTimer = undefined
  }
  const socket = Tcp.connectTLS(options)
  const timeout = setTimeout(
    () => close('Connection timed out'),
    pair ? 90000 : 15000,
  )
  function close(reason?: string) {
    if (!active) return
    cancelDigits()
    active = false
    ready = false
    clearTimeout(timeout)
    socket.destroy()
    update('Offline', reason)
  }
  function send(data: Fields) {
    if (!active) throw Error('Connect again')
    socket.write(
      Buffer.from(encode(pair ? { 1: 2, 2: 200, ...data } : data, true)),
    )
  }
  const peer = async () => publicKey(await socket.getPeerCertificate())
  async function handle(msg: ReturnType<typeof decode>) {
    if (!active) return
    if (pair) {
      if (msg[2] !== 200) return close('Pairing rejected')
      if (msg[11]) send({ 20: { 1: { 1: 3, 2: 6 }, 3: 1 } })
      if (msg[20]) send({ 30: { 1: { 1: 3, 2: 6 }, 2: 1 } })
      if (msg[31]) {
        waiting = true
        update('Enter TV code')
      }
      if (msg[41] && verifiedPeer) {
        await Store.setItemAsync(pinKey, verifiedPeer)
        close('Paired. Tap Connect.')
      }
      return
    }
    if (msg[1] instanceof Uint8Array) {
      if ((await peer()).toString('hex') !== pin)
        return close('Box identity changed. Pair again.')
      features &= Number(decode(msg[1])[1])
      send({
        1: {
          1: features,
          2: {
            1: 'Telewise',
            2: 'Telewise',
            3: 1,
            4: '1',
            5: 'telewise',
            6: '1.0',
          },
        },
      })
      trusted = true
    }
    if (!trusted) return
    if (msg[2]) send({ 2: { 1: features } })
    if (msg[8] instanceof Uint8Array)
      send({ 9: { 1: Number(decode(msg[8])[1] ?? 0) } })
    if (msg[40]) {
      clearTimeout(timeout)
      ready = true
      update('Ready')
    }
    // The focused field takes precedence over delayed batch-edit counters.
    if (msg[20] instanceof Uint8Array) {
      const focus = decode(msg[20])
      ime =
        focus[1] instanceof Uint8Array ? Number(decode(focus[1])[1] ?? 0) : 0
      field =
        focus[2] instanceof Uint8Array ? Number(decode(focus[2])[1] ?? 0) : 0
      focusedIme = ime !== 0
      focusedField = field !== 0
    }
    if (msg[22] instanceof Uint8Array) {
      const status = decode(msg[22])[2]
      if (status instanceof Uint8Array) {
        field = Number(decode(status)[1] ?? 0)
        focusedField = true
      }
    }
    if (msg[21] instanceof Uint8Array) {
      const edit = decode(msg[21])
      if (!focusedIme) ime = Number(edit[1] ?? 0)
      if (!focusedField) field = Number(edit[2] ?? 0)
    }
  }
  let trusted = false,
    verifiedPeer = '',
    queue = Promise.resolve()
  socket.on('secureConnect', () => {
    if (pair && active)
      send({ 10: { 1: 'com.google.android.tv.remote.service', 2: 'Telewise' } })
  })
  socket.on('data', (chunk) => {
    if (typeof chunk === 'string') return close('Expected binary data')
    queue = queue
      .then(async () => {
        for (const msg of frames.push(chunk)) await handle(msg)
      })
      .catch(() => close('Remote protocol error'))
  })
  socket.on('error', () => close('Check box and network'))
  socket.on('close', () => close('Disconnected'))
  return {
    close,
    async confirm(code: string) {
      if (!waiting || !active) return
      const server = await peer()
      const digest = proof(
        publicKey(await socket.getCertificate()),
        server,
        code,
      )
      verifiedPeer = server.toString('hex')
      waiting = false
      send({ 40: { 1: digest } })
    },
    launch(app: keyof typeof apps) {
      if (!ready || !(features & 512)) return false
      cancelDigits()
      send({ 90: { 1: apps[app] } })
      return true
    },
    tune(channel: Channel) {
      if (!ready || digitTimer) return
      const digits = digitKeys(channel)
      function next() {
        digitTimer = undefined
        const key = digits.shift()
        if (!ready || key === undefined) return
        send({ 10: { 1: key, 2: 3 } })
        digitTimer = setTimeout(next, digits.length ? 120 : 850)
      }
      next()
    },
    key(key: number) {
      cancelDigits()
      if (ready) send({ 10: { 1: key, 2: 3 } })
    },
    text(text: string) {
      cancelDigits()
      if (ready && text.length)
        send({
          21: {
            1: ime,
            2: field,
            3: { 1: 1, 2: { 1: text.length, 2: text.length, 3: text } },
          },
        })
    },
  }
}
