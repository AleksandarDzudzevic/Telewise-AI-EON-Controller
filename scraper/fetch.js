import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { atomic, publish } from './snapshots.js'
import priority from './priority.json' with { type: 'json' }

const folder = fileURLToPath(new URL('./data/', import.meta.url))
const args = process.argv.slice(2)
const full = args[0] === '--all'
const started = Date.now()
const elapsed = () => Date.now() - started
const report = {
  started: new Date(started).toISOString(),
  peakTreeKiB: 0,
  results: [],
}
function measure() {
  // Sum resident sets of this process and its descendants. Shared pages may be counted twice.
  const rows = execFileSync('ps', ['-axo', 'pid=,ppid=,rss='], {
    encoding: 'utf8',
  })
    .trim()
    .split('\n')
    .map((line) => line.trim().split(/\s+/).map(Number))
  const rss = (pid) =>
    rows.reduce(
      (sum, [child, parent, kib]) =>
        parent === pid ? sum + kib + rss(child) : sum,
      0,
    )
  report.peakTreeKiB = Math.max(
    report.peakTreeKiB,
    rss(process.pid) + Math.ceil(process.memoryUsage().rss / 1024),
  )
}
await mkdir(folder, { recursive: true })
const batchSize = Number(process.env.EON_BATCH_SIZE ?? 20)
if (!Number.isInteger(batchSize) || batchSize < 0)
  throw Error('Invalid batch size')
report.batchSize = batchSize
const launch = () => chromium.launch({
  channel: 'chrome',
  args: ['--blink-settings=imagesEnabled=false'],
})
let browser = await launch()
const timer = full ? setInterval(measure, 2000) : undefined
try {
  let page, labels, names, positions
  async function openGuide() {
    if (page) {
      await browser.close()
      browser = await launch()
    }
    page = await browser.newPage({ timezoneId: 'Europe/Belgrade' })
    page.setDefaultTimeout(12000)
    const session = await page.context().newCDPSession(page)
    await session.send('Network.enable')
    await session.send('Network.setBlockedURLs', {
      urls: [
        '*.woff*',
        '*.ttf*',
        '*.mp4*',
        '*.webm*',
        '*googletagmanager.com/*',
        '*typekit.net/*',
      ],
    })
    pending.clear()
    let tv
    page.on('response', (response) => {
      const url = new URL(response.url())
      if (!url.hostname.endsWith('.united.cloud')) return
      if (
        url.pathname === '/v1/public/channels' &&
        url.searchParams.get('channelType') === 'TV'
      )
        tv = response
      // Chrome can evict the initially displayed channel before its turn in the queue.
      if (url.pathname === '/v1/public/events/epg') {
        const id = url.searchParams.get('cid')
        pending.set(
          id,
          response.ok()
            ? response.json().then(
                (body) => ({ rows: body[id] }),
                (error) => ({ error }),
              )
            : Promise.resolve({ status: response.status() }),
        )
      }
    })
    await page.goto('https://epg.sbb.rs/', { waitUntil: 'domcontentloaded' })
    labels = page.locator('.channel-title')
    await labels.first().waitFor()
    if (!tv?.ok()) throw Error('Channel list unavailable')
    // Channel selection uses DOM events. Avoid painting thousands of offscreen guide entries.
    await page.addStyleTag({ content: '.event-list, .img-wrap {display:none!important}' })
    names = (await labels.allTextContents()).map((v) => v.trim())
    positions = await page.locator('.channel-position').allTextContents()
    return tv.json()
  }
  const pending = new Map()
  const channels = (await openGuide()).map(
    ({ id, name, shortName, position }) => ({
      id,
      name: (shortName || name).trim(),
      fullName: name.trim(),
      position,
    }),
  )
  if (
    !channels.length ||
    new Set(channels.map((c) => c.id)).size !== channels.length ||
    channels.some((c) => !Number.isSafeInteger(c.id) || !c.name)
  )
    throw Error('Invalid directory')
  await atomic(folder, 'channels.json', channels)
  const main = channels.filter((c) => priority.includes(c.id))
  const rest = channels.filter((c) => !priority.includes(c.id))
  report.directory = channels.length
  report.missingPriority = priority.filter(
    (id) => !main.some((c) => c.id === id),
  )
  let targets
  if (full) targets = [...main, ...rest]
  else if (args[0] === '--priority') targets = main
  else if (args[0] === '--list') {
    console.table(channels)
    targets = []
  } else
    targets = [
      ...new Set(args.length ? args : ['RTS 1 HD', 'Arena Sport 1']),
    ].map((target) => {
      const matches = channels.filter((c) =>
        [c.name, c.fullName].some(
          (n) => n.toLowerCase() === target.trim().toLowerCase(),
        ),
      )
      if (matches.length !== 1)
        throw Error('Unknown or ambiguous channel: ' + target)
      return matches[0]
    })
  for (const channel of targets) {
    if (
      batchSize &&
      report.results.length &&
      report.results.length % batchSize === 0
    )
      await openGuide()
    const id = String(channel.id),
      begin = elapsed()
    const row = {
      id: channel.id,
      name: channel.fullName,
      priority: priority.includes(channel.id),
    }
    let stop = false
    try {
      if (!pending.has(id)) {
        const index = names.findIndex(
          (n, i) =>
            n === channel.name && Number(positions[i]) === channel.position,
        )
        if (index < 0) throw Error('Missing channel in guide')
        await labels.nth(index).dispatchEvent('click')
      }
      while (!pending.has(id) && elapsed() - begin < 10000)
        await page.waitForTimeout(30)
      const response = await pending.get(id)
      pending.delete(id)
      if (response?.error) throw response.error
      if (!response || response.status) {
        stop = [401, 403, 429].includes(response?.status)
        throw Error('Schedule unavailable: ' + (response?.status ?? 'timeout'))
      }
      const data = response.rows
      row.received = data?.length
      Object.assign(row, await publish(folder, channel, data))
    } catch (err) {
      row.status = 'failed'
      row.error = err.message.split('\n')[0]
      process.exitCode = 1
      console.error(row.name, row.error)
    }
    row.ms = elapsed() - begin
    report.results.push(row)
    if (full && report.results.length === main.length)
      report.priorityMs = elapsed()
    if (report.results.length % 20 === 0 || !full)
      console.log(report.results.length, channel.name, row.status, elapsed())
    if (stop || page.isClosed()) break
  }
} finally {
  clearInterval(timer)
  report.durationMs = elapsed()
  report.nodePeakKiB = process.resourceUsage().maxRSS
  await browser.close()
  await atomic(folder, full ? 'benchmark.json' : 'last-run.json', report)
  console.log(report.results.length, 'processed in', report.durationMs, 'ms')
}
