# Impact and evaluation

*How the site's reach is measured, what can honestly be claimed from it, and how to
export the figures for the paper.*

## What is measured

The site has its own analytics: `api/track.js` writes and `api/stats.js` reads, stored in
Upstash Redis. Each page view sends one request carrying a random id that the browser
generates once and keeps in `localStorage` (`__vid`). The server records only aggregate
counters:

| Counter | Redis key | Meaning |
|---|---|---|
| Page views | `stats:pageviews` | Total page loads since tracking began |
| Unique visitors | `stats:uniques` (HyperLogLog) | Distinct browser ids. HyperLogLog estimates the count with a standard error of about 0.81% |
| Countries | `stats:countries` | Page views per country, from Vercel's server-side geo headers |
| Cities in Nepal | `stats:cities:NP` | Page views per Nepali city |
| Daily | `stats:daily` | Page views per day |
| Hourly | `stats:hourly` | Page views per hour of day |

No IP address, cookie, name or other personal data is stored. A per-IP limit of 20
page views a minute keeps scripts from inflating the counts.

## What the numbers can and cannot support

- **"Unique visitors" counts browsers, not people.** One person on a phone and a laptop
  counts twice. Someone who clears their storage, or browses privately, counts again on the
  next visit. People who block `localStorage` are not counted at all. Write "about N unique
  browsers" or "an estimated N visitors", and give the date range.
- **Country and city come from the network, not the person.** Mobile carriers and VPNs can put
  a reader in the wrong city. Report them as an approximate distribution.
- **Daily page views show when people came**, for example spikes on the days of the
  26 Aug flood, the 23–28 Sep rain warning and the 11 Oct Budhi Gandaki flood. Plotting
  daily views against the event dates in [timeline.md](timeline.md) is the strongest evidence
  of use during the emergency.
- **Tracking start.** Analytics were added on 28 Aug 2026, one day after launch, so the first
  day's visits are not counted.

## Exporting figures for the paper

1. Sign in to the admin page and open the analytics view, or call `GET /api/stats` with an
   admin session.
2. Save the JSON response with the date and time of export in
   `docs/research/data/stats-YYYY-MM-DD.json`. It holds aggregates only, so it is safe to commit.
3. Record the export in the table below.

| Export date | Unique visitors (est.) | Page views | Top countries | File |
|---|---|---|---|---|
| *to be filled* | | | | |

The figure of approximately 2,000–3,000 people reached should be confirmed from such an
export before it appears in the paper, with its date range.

## Other evidence worth collecting

- **Screenshots with dates** of the site during each event (the Wayback Machine at
  web.archive.org may already hold copies of nepaldisaster.com).
- **Search Console** impressions and clicks, if the domain is verified there.
- **Feedback** from readers, officials or journalists. Save messages with the sender's
  permission and remove personal details.
- **Freshness and latency.** PR #6 cut the delay for district warnings from up to about 35
  minutes to about a minute. Measured improvements like this belong in the paper's results.
