import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { publish } from './snapshots.js'

const now = Date.parse('2026-12-22T12:00:00+01:00')
const channel = { id: 5, name: 'Test' }
const times = Array.from({ length: 11 }, (_, i) =>
  new Date(now + (i - 8) * 86400000).toISOString(),
)
const rows = times.slice(1).map((endTime, i) => ({
  id: i,
  channelId: 5,
  title: 'Program ' + i,
  startTime: times[i],
  endTime,
}))
async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'eon-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  assert.equal((await publish(dir, channel, rows, now)).status, 'new')
  return { dir, file: join(dir, '5.json') }
}
test('ignore fetch time and incoming row order, publish an edited title', async (t) => {
  const { dir, file } = await fixture(t)
  const initial = await stat(file)
  const result = await publish(dir, channel, [...rows].reverse(), now + 1000)
  assert.equal(result.status, 'unchanged')
  assert.equal((await stat(file)).ino, initial.ino)
  const edit = structuredClone(rows)
  edit[1].title = 'Corrected sports listing'
  assert.equal(
    (await publish(dir, channel, edit, now + 2000)).status,
    'updated',
  )
  assert.equal(JSON.parse(await readFile(file)).events[1].title, edit[1].title)
})
test('failure never replaces the last good schedule', async (t) => {
  const { dir, file } = await fixture(t)
  const original = await readFile(file, 'utf8')
  for (const bad of [
    [],
    null,
    rows.slice(0, -1),
    rows.slice(3),
    rows.filter((r) => r.id !== 4),
    [...rows, rows[3]],
    rows.map((r) => ({ ...r, channelId: 8 })),
  ]) {
    await assert.rejects(publish(dir, channel, bad, now))
    assert.equal(await readFile(file, 'utf8'), original)
  }
  assert.equal(
    JSON.parse(await readFile(join(dir, '5.review.json'))).issues[0].type,
    'overlap',
  )
})
