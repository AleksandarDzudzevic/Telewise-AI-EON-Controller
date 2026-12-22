// Compare a separately rendered day in the public guide with the saved snapshots.
import { readFileSync } from 'node:fs'
const read = (path) => JSON.parse(readFileSync(path))
const [day, ...names] = process.argv.slice(2)
if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !names.length)
  throw Error('Expected YYYY-MM-DD and full channel names')
for (const name of names) {
  const matches = read('data/channels.json').filter((c) =>
    [c.name, c.fullName].includes(name),
  )
  if (matches.length !== 1) throw Error('Unknown or ambiguous: ' + name)
  const id = matches[0].id
  const expected = read('data/' + id + '.json').events.filter((e) =>
    e.localStart.startsWith(day),
  )
  const { markers, rows } = read('data/' + day + '/' + id + '.dom.json')
  const exact = expected.filter((e, i) => {
    const shown = rows[markers[i]]
    return (
      shown &&
      shown[0] === e.localStart.slice(11, 16) &&
      shown[1].trim() === e.title
    )
  }).length
  const ok = exact > 0 && exact === expected.length && exact === markers.length
  console.log(
    name,
    exact,
    'matched,',
    expected.length,
    'stored,',
    markers.length,
    'displayed',
    ok ? 'PASS' : 'FAIL',
  )
  if (!ok) process.exitCode = 1
}
