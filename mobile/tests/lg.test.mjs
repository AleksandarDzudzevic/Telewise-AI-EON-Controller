import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
const kv = new Map()
globalThis.lgStore = kv
registerHooks({
  resolve(name, context, next) {
    if (name === 'expo-secure-store')
      return {
        shortCircuit: true,
        url:
          'data:text/javascript,' +
          encodeURIComponent(
            'export const setItemAsync=(k,v)=>globalThis.lgStore.set(k,v),getItemAsync=k=>globalThis.lgStore.get(k)',
          ),
      }
    return next(name === './wire' ? './wire.ts' : name, context)
  },
})
let ws
globalThis.WebSocket = class {
  constructor(url) {
    this.url = url
    ws = this
  }
  sent = []
  send(value) {
    this.sent.push(JSON.parse(value))
  }
  close() {}
}
const { connectTV } = await import('../src/lg.ts')
test('TV registration gates commands and saved credentials are scoped to a host', async () => {
  let ready
  const host = '192.168.1.10'
  const tv = await connectTV(host, (_, ok) => (ready = ok))
  ws.onopen()
  tv.send('Mute')
  assert.equal(ws.sent.length, 1)
  assert.equal(ws.sent[0].type, 'register')
  await ws.onmessage({
    data: JSON.stringify({
      type: 'registered',
      payload: { 'client-key': 'fixture' },
    }),
  })
  assert.ok(ready)
  tv.send('Mute')
  tv.send('HDMI 2')
  assert.equal(ws.sent[1].payload.mute, true)
  assert.equal(ws.sent[2].payload.inputId, 'HDMI_2')
  tv.send('Power off')
  assert.equal(ws.sent[3].uri, 'ssap://system/turnOff')
  tv.send('Vol +')
  tv.send('Vol −')
  assert.equal(ws.sent[4].uri, 'ssap://audio/volumeUp')
  assert.equal(ws.sent[5].uri, 'ssap://audio/volumeDown')
  tv.close()
  assert.equal(ready, false)
  for (const addr of [host, '192.168.1.11']) {
    const next = await connectTV(addr, () => {})
    ws.onopen()
    assert.equal(
      ws.sent[0].payload['client-key'],
      addr === host ? 'fixture' : undefined,
    )
    next.close()
  }
})
