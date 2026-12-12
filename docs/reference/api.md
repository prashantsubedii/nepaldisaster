# Server endpoints

Every endpoint is a Vercel serverless function in `api/`. All responses carry
`Cache-Control: no-store` to browsers and `X-Robots-Tag: noindex`. Shared server caching
uses Upstash Redis (`lib/kv.js`). When a source fails, the last good copy is served with its
original time, never an empty "all clear".

For researchers and other apps reading the public feeds, [open-data.md](open-data.md) lists their fields,
the fair-use limits and whose data each one is.

## Public data

| Endpoint | Returns | Source | Server cache |
|---|---|---|---|
| `GET /api/warnings` | Today's district-level flood, rainfall and road alerts | BIPAD alert feed (DHM stations, Department of Roads notices), tagged by ward | 30 s |
| `GET /api/monitor` | Every river station and rain station, plus recent earthquakes. Each source is cached separately | BIPAD river and rain APIs; National Seismological Centre homepage table | 60 s per source |
| `GET /api/history?kind=river\|rain&station=<id>&hours=24\|72\|168` | One station's readings for the charts, with warning and danger marks for rivers | BIPAD river and rain APIs. Input is checked strictly: whole-number id, fixed hour choices | 120 s |
| `GET /api/alerts` | International flood alerts for Nepal | GDACS event list | 60 s |
| `GET /api/satrain` | Time of the newest available NASA GPM IMERG half-hour rain image | NASA GIBS (WMTS) | 10 min |
| `GET /api/fires` | Satellite heat spots near Nepal in the last 24 hours | NASA FIRMS (VIIRS NOAA-20, NOAA-21, MODIS) | 30 min |
| `GET /api/news?feed=updates` | The newest official notices from NDRRMA: its homepage notice, press notes and the daily bulletin. Titles are NDRRMA's own; nothing is translated here. Each source is cached separately and falls back to its last good copy | NDRRMA public API (`pressnotenews`, `bulletin`, `website/popup`) | 10 min |
| `GET /api/news` | Nepal natural-hazard stories with `url`, `source`, `host`, `img`, `ts` | Outlets' own RSS feeds + Google News RSS | 10 min; 1 min with `?fast=1` (sent by the page during a warning) |
| `GET /lite` (`/api/news?feed=lite`, `?lang=ne` for Nepali, `?d=<district>` for one district, e.g. `?d=kaski`) | The whole situation as one plain HTML page for weak signal and old phones: status, rivers above warning, district alerts, road notices, heavy rain, recent earthquakes, NDRRMA notices, helplines. With `?d=`, the district's own and upstream river stations, its alerts, road notices and heavy rain, plus one line on the rest of Nepal. Sections with nothing to report fold into one line. No scripts, fonts or pictures; about 3 to 4 KB compressed. Built from the same server copies as the endpoints above, in `lib/lite.js` | CDN 30 s, then served stale for up to 5 min while it rebuilds |
| `GET /api/highways` | Headlines that read as road-status updates | Google News RSS | 10 min |

Functions that wait on slow sources (`monitor`, `history`, `satrain`, `fires`) may run for up to
30 seconds (`vercel.json`).

## Analytics and admin

| Endpoint | Purpose | Protection |
|---|---|---|
| `POST /api/track` `{ v }` | Counts one page view against an anonymous browser id | Same-site check; 20 requests a minute per IP; stores aggregates only |
| `GET /api/stats` | Aggregated analytics for the admin page | Signed session cookie required |
| `POST /api/login` `{ email, password }` | Admin sign-in | Rate-limited; fails closed if the limiter is unreachable; generic errors |
| `POST /api/logout` | Clears the session cookie | None needed |

## Flood alert sign-up

See `docs/how-to/set-up-alerts.md` and ADR-0011. Each endpoint answers "not switched on" until its keys are set.

| Endpoint | Purpose | Protection |
|---|---|---|
| `GET /api/subscribe` | The push public key, the Telegram bot's name and the 77 districts | None needed; cached 5 min |
| `POST /api/subscribe` `{ action: "save" \| "status" \| "remove", ... }` | Follow up to 5 districts or river stations by browser push, see them, or delete the sign-up | Same-site check; 10 requests a minute per IP; endpoint must be a known push service |
| `POST /api/telegram` | Telegram bot webhook: `/district`, `/river`, `/list`, `/remove`, `/stop` | `X-Telegram-Bot-Api-Secret-Token` must match; 20 commands a minute per chat |
| `GET /api/notify[?dry=1]` | Sends alerts for topics whose official level rose. `dry=1` only reports | `Authorization: Bearer CRON_SECRET`; 55 s lock; 10 messages a day per subscriber |

`/api/subscribe`, `/api/telegram` and `/api/notify` all run in one function, `api/signup.js` (handlers in
`lib/alerts/`), and `/api/logout` runs in `api/login.js`: `vercel.json` rewrites each address. The Hobby plan
builds at most 12 functions and a 13th stops every deployment, production included. `node tools/check_functions.js`
checks the count; add a new endpoint the same way rather than as a new file in `api/`.

## Scheduled jobs

`.github/workflows/refresh.yml` runs every hour at :07:

1. `tools/refresh_live.js` writes news and highway snapshots (`assets/news_cache.json`, `assets/highways_cache.json`).
2. `tools/build_seo.js` updates the crawler-facing HTML and `sitemap.xml`.
3. `scripts/deploy.sh` deploys to Vercel.
