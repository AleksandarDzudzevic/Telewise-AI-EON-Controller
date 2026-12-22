// Offline audit: read only local EON snapshots. Missing files are distinct from stale copies.
import { readFile } from 'node:fs/promises'
import priority from './priority.json' with { type: 'json' }
import { schedule } from './schedule.js'

const load = async (name) =>
  JSON.parse(
    await readFile(new URL('./data/' + name + '.json', import.meta.url)),
  )
const channels = await load('channels')
const run = await load('benchmark')
const checks = new Map(run.results.map((row) => [row.id, row]))
for (const name of process.argv.slice(2)) {
  if (!/^[\w-]+$/.test(name)) throw Error('Expected a report basename')
  const retry = await load(name)
  if (retry.started < run.started) throw Error('Retry predates benchmark')
  for (const row of retry.results) checks.set(row.id, row)
}
let bytes = 0,
  events = 0,
  main = 0
const failed = []
for (const channel of channels) {
  const row = checks.get(channel.id)
  try {
    if (!row?.checked) throw Error(row?.error ?? 'Not checked')
    const raw = await readFile(
      new URL('./data/' + channel.id + '.json', import.meta.url),
    )
    const snapshot = JSON.parse(raw)
    if (
      snapshot.channel.id !== channel.id ||
      snapshot.events.length !== row.count
    )
      throw Error('File does not match report')
    const input = snapshot.events.map((e) => ({
      id: e.id,
      channelId: channel.id,
      title: e.title,
      startTime: e.start,
      endTime: e.end,
    }))
    const valid = schedule(channel, input, Date.parse(row.checked))
    if (
      valid.issues.length ||
      JSON.stringify(valid.events) !== JSON.stringify(snapshot.events)
    )
      throw Error('Continuity or ordering mismatch')
    bytes += raw.length
    events += input.length
    if (priority.includes(channel.id)) main++
  } catch (error) {
    failed.push([channel.id, channel.fullName, error.message])
  }
}
console.log({
  started: run.started,
  directory: channels.length,
  valid: channels.length - failed.length,
  priority: main,
  events,
  bytes,
  firstPassFailures: run.results.filter((r) => r.status === 'failed').length,
  priorityMs: run.priorityMs,
  durationMs: run.durationMs,
  peakTreeKiB: run.peakTreeKiB,
  nodePeakKiB: run.nodePeakKiB,
  failed,
})
if (failed.length || main !== priority.length) process.exitCode = 1
