import test from 'node:test'
import assert from 'node:assert/strict'
import { adjustVolume } from '../src/volume.ts'

test('volume is sent to exactly one device per tap and falls back after LG disconnects', () => {
  const events = []
  const box = { key: (key) => events.push(key) }
  const tv = { send: (action) => events.push(action) }
  adjustVolume('up', null, box)
  adjustVolume('down', null, box)
  adjustVolume('up', tv, box)
  adjustVolume('down', tv, box)
  adjustVolume('down', null, box)
  assert.deepEqual(events, [24, 25, 'Vol +', 'Vol −', 25])
})
