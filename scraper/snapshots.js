import { readFile, writeFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { schedule } from './schedule.js'

export async function atomic(folder, name, value) {
  const file = join(folder, name)
  const temp = file + '.' + process.pid + '.tmp'
  await writeFile(temp, JSON.stringify(value, null, 2) + '\n')
  await rename(temp, file)
}

export async function publish(folder, channel, rows, now = Date.now()) {
  const name = channel.id + '.json'
  let previous
  try {
    previous = JSON.parse(await readFile(join(folder, name), 'utf8'))
  } catch (err) {
    if (err.code !== 'ENOENT') throw err
  }
  const result = schedule(channel, rows, now)
  const { events, issues } = result
  if (
    issues.length ||
    (previous && events.at(-1).end < previous.events.at(-1).end)
  ) {
    await atomic(folder, channel.id + '.review.json', result)
    throw Error(
      issues.length ? issues.length + ' gaps/overlaps' : 'Reduced end coverage',
    )
  }
  const unchanged =
    previous &&
    JSON.stringify(previous.events) === JSON.stringify(events) &&
    JSON.stringify(previous.channel) === JSON.stringify(channel)
  if (!unchanged) await atomic(folder, name, result)
  return {
    status: unchanged ? 'unchanged' : previous ? 'updated' : 'new',
    count: events.length,
    first: events[0].start,
    last: events.at(-1).end,
    checked: result.fetchedAt,
  }
}
