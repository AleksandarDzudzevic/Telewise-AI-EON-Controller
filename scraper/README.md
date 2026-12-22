# EON Serbia schedule importer

Use Node 24, npm and installed Google Chrome on the Mac. Run these commands from this directory after `npm ci`. Live runs use the public EON guide. There is no XML fallback or recurring job.

| Command | Effect |
|---|---|
| `npm test` | Offline schedule and snapshot tests |
| `npm run fetch -- --list` | Refresh and print the directory |
| `npm run fetch -- "N1 HD (RS)" "RTS 1 HD"` | Refresh named channels. Use full regional names for duplicates. No arguments selects RTS 1 HD and Arena Sport 1. |
| `npm run priority` | Refresh the 40 EON IDs in priority.json |
| `npm run benchmark` | Check priority channels first, then all remaining TV channels. Uses macOS ps for memory sampling. |
| `node audit.js` | Revalidate saved files against data/benchmark.json at the original check times |
| `node audit.js last-run` | Include a later targeted retry from data/last-run.json in the audit |

The browser opens a fresh session and reads only the directory and schedules loaded by normal channel selection. The importer does not save credentials or cookies. Run one importer at a time. Data under data/ is excluded from Git. A benchmark replaces benchmark.json. Other fetches replace last-run.json. To keep multiple retry reports, copy them to distinct basenames in data/ and pass the basenames to audit.js in time order.

## What counts as a successful check

A schedule must match its channel and contain valid titles and times, reach the date seven days ago in Belgrade and include the current time. The importer sorts events before comparing. UTC times retain milliseconds. No fixed future horizon is assumed. Gaps, overlaps and reductions in end coverage go to a separate review file. Review files may remain from earlier runs. Failed checks set a nonzero exit status and keep the prior channel snapshot. HTTP 401, 403 and 429 on a selected schedule stop the batch. Investigate the cause before retrying.

Changed files are published by atomic rename per channel. The schedule's fetchedAt records the last content write. The report's checked field records a successful check even if unchanged. A successful guide check establishes neither TV replay rights nor the selected TV item.

## Independent rendered-page check

Choose a completed local date in the cached window. Run `node public-check.js YYYY-MM-DD "RTS 1 HD" "Arena Sport 1"`, then `node verify-guide.js YYYY-MM-DD "RTS 1 HD" "Arena Sport 1"`. This compares title and start minute in display order. Both views share the same source. If a page is still rendering, repeat the affected channel separately.

The full refresh schedule and mobile synchronization are later implementation steps. No scheduled jobs are installed.

## Memory and timing

Chrome skips images, web fonts, videos and analytics. The importer selects channels using DOM events without scrolling, hides the expensive event list and closes Chrome every 20 selections. Set EON_BATCH_SIZE to change the limit or 0 to disable recycling. The visible guide check runs separately without these optimizations.

Mac benchmark across 307 channels, 22 December 2026. Baseline 182.0 seconds, priority 40 in 16.5 seconds, peak summed RSS 2,282 MiB. With the 20-channel browser limit the run took 82.0 seconds, priority 40 in 7.0 seconds, peak 1,435 MiB. All 307 passed on the first pass. An intermediate 40-channel context-only run took 69.8 seconds at 1,654 MiB with one rejected overlapping schedule. The lower memory variant is the default. The 1,000 MiB target remains open.

Single-run observations, including site and network variation. RSS sampled every two seconds sums process and descendant resident sets and may double-count shared pages. No test on an Arduino has run.
