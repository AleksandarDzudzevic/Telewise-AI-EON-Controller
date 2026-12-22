const local = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Belgrade', dateStyle: 'short', timeStyle: 'medium'
})

export function schedule(channel, rows, now = Date.now()) {
  if (!Array.isArray(rows) || !rows.length) throw Error('Missing schedule')
  const events = rows.map(row => {
    const start = Date.parse(row.startTime), end = Date.parse(row.endTime)
    if (row.channelId !== channel.id || !row.title?.trim() || !(end > start))
      throw Error('Invalid program or channel')
    return { id: row.id, title: row.title.trim(), start: new Date(start).toISOString(),
      end: new Date(end).toISOString(), localStart: local.format(start), localEnd: local.format(end) }
  }).sort((a,b) => a.start.localeCompare(b.start))
  const issues = []
  for (let i = 1; i < events.length; i++) {
    const prev = events[i-1], current = events[i]
    if (prev.end !== current.start)
      issues.push({ index: i, type: prev.end < current.start ? 'gap' : 'overlap' })
  }
  const weekAgo = new Date(local.format(now).slice(0,10))
  weekAgo.setUTCDate(weekAgo.getUTCDate() - 7)
  if (events[0].localStart.slice(0,10) > weekAgo.toISOString().slice(0,10) ||
      !events.some(e => Date.parse(e.start) <= now && now < Date.parse(e.end)))
    throw Error('Check coverage ' + events[0].localStart + ' to ' + events.at(-1).localEnd + ' now ' + local.format(now))
  return { channel, fetchedAt: new Date(now).toISOString(), timezone: 'Europe/Belgrade', issues, events }
}
