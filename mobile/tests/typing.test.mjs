import { test } from 'node:test'
import assert from 'node:assert/strict'
import { editSuffix, liveEditor } from '../src/typing.ts'

test('suffix edits preserve Serbian, spaces, paste and code points', () => {
  assert.deepEqual(editSuffix('Đoković', 'Đoković '), {
    deletes: 0,
    insert: ' ',
  })
  assert.deepEqual(editSuffix('Меч ⚽', 'Меч 🏀'), { deletes: 1, insert: '🏀' })
  assert.deepEqual(editSuffix('A🏀', 'A'), { deletes: 1, insert: '' })
  assert.deepEqual(editSuffix('ABC', 'AXC'), { deletes: 2, insert: 'XC' })
})
test('live typing coalesces edits, deletes existing TV text and submits last', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const events = []
  const editor = liveEditor(
    (k) => events.push(k),
    (s) => events.push(s),
  )
  editor.eraseTV()
  editor.change('Koš')
  editor.change('Košar')
  editor.change('Košarka')
  t.mock.timers.tick(35)
  editor.change('Koš')
  editor.search()
  for (let i = 0; i < 6; i++) t.mock.timers.tick(35)
  assert.deepEqual(events, [67, 'Koš', 'arka', 67, 67, 67, 67, 66])
  editor.change('')
  editor.cancel()
  t.mock.timers.tick(500)
  assert.equal(events.length, 9)
})
