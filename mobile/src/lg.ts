import * as Store from 'expo-secure-store'
import { localAddress } from './wire'
export const actions = {
  'Vol −': 'audio/volumeDown',
  'Vol +': 'audio/volumeUp',
  Mute: 'audio/setMute',
  Unmute: 'audio/setMute',
  'HDMI 1': 'tv/switchInput',
  'HDMI 2': 'tv/switchInput',
  'HDMI 3': 'tv/switchInput',
  'Power off': 'system/turnOff',
}
export async function connectTV(
  host: string,
  notify: (text: string, ready: boolean) => void,
) {
  if (!localAddress(host)) throw Error('Enter a local IPv4 address')
  const name = 'lg.' + host
  const key = await Store.getItemAsync(name)
  const ws = new WebSocket('ws://' + host + ':3000')
  let ready = false,
    seq = 0,
    closed = false
  const timeout = setTimeout(() => close('Connection timed out'), 45000)
  function close(message = 'Offline') {
    if (closed) return
    closed = true
    ready = false
    clearTimeout(timeout)
    ws.close()
    notify(message, false)
  }
  ws.onopen = () => {
    if (closed) return
    notify('Approve Telewise on the TV', false)
    ws.send(
      JSON.stringify({
        type: 'register',
        id: 'register',
        payload: {
          pairingType: 'PROMPT',
          'client-key': key || undefined,
          manifest: {
            manifestVersion: 1,
            appVersion: '1.0',
            permissions: ['CONTROL_AUDIO', 'CONTROL_INPUT_TV', 'CONTROL_POWER'],
          },
        },
      }),
    )
  }
  ws.onmessage = async ({ data }) => {
    if (closed) return
    try {
      const message = JSON.parse(data)
      if (message.type === 'registered') {
        const issued = message.payload?.['client-key']
        if (issued) await Store.setItemAsync(name, issued)
        if (closed) return
        clearTimeout(timeout)
        ready = true
        notify('Ready', true)
      } else if (
        message.type === 'error' ||
        message.payload?.returnValue === false
      ) {
        if (!ready) close('TV denied pairing')
        else notify('Command declined by TV', true)
      } else if (ready) notify('Ready', true)
    } catch {
      close('Invalid TV reply or storage error')
    }
  }
  ws.onerror = () => close('Check TV address and LG Connect Apps')
  ws.onclose = () => close()
  return {
    close,
    send(action: keyof typeof actions) {
      if (!ready) return
      const payload = action.startsWith('HDMI')
        ? { inputId: action.replace(' ', '_') }
        : actions[action] === 'audio/setMute'
          ? { mute: action === 'Mute' }
          : {}
      ws.send(
        JSON.stringify({
          id: String(++seq),
          type: 'request',
          uri: 'ssap://' + actions[action],
          payload,
        }),
      )
    },
  }
}
