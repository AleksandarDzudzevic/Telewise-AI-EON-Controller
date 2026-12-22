import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Frames, encode, decode, localAddress } from '../src/wire.ts'

test('short press of OK encodes to RemoteKeyInject in a delimited envelope', () => {
  assert.deepEqual(
    [...encode({ 10: { 1: 23, 2: 3 } }, true)],
    [6, 82, 4, 8, 23, 16, 3],
  )
})
test('reassemble bytewise and coalesced frames with a multibyte length', () => {
  const text = 'Ђоковић · Đoković '.repeat(12)
  const batch = encode(
    { 21: { 1: 7, 2: 22, 3: { 1: 1, 2: { 3: text } } } },
    true,
  )
  const ping = encode({ 8: { 1: 91 } }, true)
  const payload = Buffer.concat([batch, ping])
  const decoder = new Frames()
  const messages = [...payload].flatMap((b) => decoder.push(Buffer.of(b)))
  assert.equal(messages.length, 2)
  assert.deepEqual(
    messages.map((m) => Object.keys(m)),
    [['21'], ['8']],
  )
  const edit = decode(messages[0][21])
  assert.equal(Buffer.from(decode(decode(edit[3])[2])[3]).toString(), text)
  assert.equal(decode(messages[1][8])[1], 91)
  assert.equal(new Frames().push(payload).length, 2)
})
test('reject invalid input before connecting', () => {
  for (const s of [
    '8.8.8.8',
    '127.0.0.1',
    '192.168.1.256',
    '10.0.0.1/path',
    '172.32.0.1',
    '',
  ])
    assert.equal(localAddress(s), false)
  for (const s of ['10.0.1.1', '192.168.0.10', '172.16.0.3'])
    assert.ok(localAddress(s))
  assert.throws(() => new Frames().push(Buffer.from([255, 255, 255, 255])))
})
