import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { registerHooks } from 'node:module'
import { setImmediate } from 'node:timers/promises'
import { Frames, encode, decode } from '../src/wire.ts'

const modules = {
  'react-native-tcp-socket': 'export default globalThis.stubTransport',
  'expo-crypto':
    'export const getRandomValues = a => crypto.getRandomValues(a)',
  'expo-secure-store':
    'export const setItemAsync=(k,v)=>globalThis.store.set(k,v),getItemAsync=k=>globalThis.store.get(k)',
}
registerHooks({
  resolve(name, context, next) {
    if (Object.hasOwn(modules, name))
      return {
        shortCircuit: true,
        url: 'data:text/javascript,' + encodeURIComponent(modules[name]),
      }
    if (['./wire', './identity'].includes(name))
      return next(name + '.ts', context)
    return next(name, context)
  },
})
let socket
const peer = { modulus: 'cc22', exponent: '0x10001' }
const client = { modulus: 'abff', exponent: '0x10001' }
globalThis.store = new Map()
globalThis.stubTransport = {
  hasIdentity: () => true,
  connectTLS(options) {
    const writes = []
    socket = Object.assign(new EventEmitter(), {
      options,
      writes,
      getPeerCertificate: () => peer,
      getCertificate: () => client,
      write: (chunk) => writes.push(new Frames().push(chunk)[0]),
      destroy() {},
      async receive(payload) {
        this.emit('data', encode(payload, true))
        await setImmediate()
      },
    })
    return socket
  },
}
const { connect } = await import('../src/box.ts')
const host = '192.168.1.4'
test('refuse control before pairing and before peer verification', async () => {
  await assert.rejects(connect(host, false, () => {}))
  globalThis.store.set('box.' + host, 'wrong-peer')
  let state
  const remote = await connect(host, false, (s) => (state = s))
  remote.key(23)
  await socket.receive({ 1: { 1: 615 } })
  await socket.receive({ 40: { 1: 1 } })
  assert.equal(state, 'Offline')
  assert.equal(socket.writes.length, 0)
})
test('pair, reconnect, exchange configuration, respond to ping and send text', async () => {
  let state
  const update = (s) => (state = s)
  const pairing = await connect(host, true, update)
  socket.emit('secureConnect')
  assert.ok(socket.writes[0][10])
  for (const tag of [11, 20, 31]) await socket.receive({ 2: 200, [tag]: {} })
  assert.equal(state, 'Enter TV code')
  await assert.rejects(pairing.confirm('xxx'))
  const { createHash } = await import('node:crypto')
  const digest = createHash('sha256')
    .update(Buffer.from('abff010001cc220100011234', 'hex'))
    .digest()
  await pairing.confirm(digest.toString('hex').slice(0, 2) + '1234')
  assert.deepEqual(Buffer.from(decode(socket.writes.at(-1)[40])[1]), digest)
  await socket.receive({ 2: 200, 41: {} })
  assert.equal(state, 'Offline')
  const remote = await connect(host, false, update)
  await socket.receive({ 1: { 1: 615 } })
  await socket.receive({ 2: { 1: 615 } })
  await socket.receive({ 8: { 1: 123 } })
  assert.equal(decode(socket.writes.at(-1)[9])[1], 123)
  await socket.receive({ 40: { 1: 1 } })
  assert.equal(state, 'Ready')
  remote.key(23)
  assert.equal(decode(socket.writes.at(-1)[10])[1], 23)
  await socket.receive({ 21: { 1: 2, 2: 7 } })
  remote.key(67)
  assert.equal(decode(socket.writes.at(-1)[10])[1], 67)
  remote.text(' ')
  const space = decode(socket.writes.at(-1)[21])
  assert.equal(Buffer.from(decode(decode(space[3])[2])[3]).toString(), ' ')
  remote.text('Đoković')
  const batch = decode(socket.writes.at(-1)[21])
  assert.equal(batch[2], 7)
  assert.equal(
    Buffer.from(decode(decode(batch[3])[2])[3]).toString(),
    'Đoković',
  )
  await socket.receive({ 20: { 1: { 1: 9 }, 2: { 1: 12 } } })
  await socket.receive({ 22: { 2: { 1: 13 } } })
  await socket.receive({ 21: { 1: 2, 2: 7 } })
  remote.text('Нови Сад')
  const focused = decode(socket.writes.at(-1)[21])
  assert.equal(focused[1], 9)
  assert.equal(focused[2], 13)
  // A new focus with no counters must allow fallback again.
  await socket.receive({ 20: { 1: {}, 2: {} } })
  await socket.receive({ 21: { 1: 14, 2: 15 } })
  remote.text('Sport')
  const fallback = decode(socket.writes.at(-1)[21])
  assert.equal(fallback[1], 14)
  assert.equal(fallback[2], 15)
  remote.close()
})
test('cancelling during identity preparation prevents a late connection', async () => {
  const previous = socket
  let stopped = false
  await assert.rejects(
    connect(host, true, (_, message) => {
      if (message) stopped = true
    }, () => stopped),
    /Cancelled/,
  )
  assert.equal(socket, previous)
})
