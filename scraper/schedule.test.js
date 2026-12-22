import test from 'node:test'
import assert from 'node:assert/strict'
import { schedule } from './schedule.js'

const now = Date.parse('2026-12-22T00:10:00+01:00')
const day = 86400000
const rows = Array.from({length:8}, (_, i) => ({
  id:i, channelId:1, title:'Dnevnik',
  startTime:new Date(now + (i-7)*day).toISOString(),
  endTime:new Date(now + (i-6)*day).toISOString()
}))
const parse = items => schedule({id:1},items,now)
test('sorts repeated broadcasts and keeps local dates', () => {
  const result = parse([...rows].reverse())
  assert.equal(result.events.length,8)
  assert.equal(result.events[0].localStart,'2026-12-15 00:10:00')
  assert.deepEqual(result.issues,[])
})
test('rejects wrong channels, empty, short and stale history', () => {
  for (const items of [[], rows.slice(1), rows.slice(0,-1), [...rows,{...rows[0],channelId:2}]])
    assert.throws(() => parse(items))
})
test('flags gaps and overlaps', () => {
  assert.equal(parse(rows.filter(r=>r.id!==3)).issues[0].type,'gap')
  assert.equal(parse([...rows,rows[0]]).issues[0].type,'overlap')
})
