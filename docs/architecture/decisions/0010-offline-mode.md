# ADR-0010: The site opens offline, but live figures are never kept

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

About half of Nepal is online at any time and 4G is patchy, especially in the places that flood. The home
page is about 420 KB. A person in a bad-signal area should still get the helplines, the pages and the map
outline. The danger is the opposite one: a saved "all calm" shown later as if it were today's reading.

## Decision

- `sw.js` (a service worker) keeps the pages, styles, scripts, fonts, logos, map outline and Leaflet on the
  device. Pages and scripts load network-first (a new deploy is never held back) and fall back to the saved
  copy when the network does not answer within 4 seconds.
- `/api/*`, `assets/live_data.json` and every government site go straight to the network and are never
  saved. Without signal the home card says it cannot confirm the situation. It adds what this device last
  confirmed and how long ago ("Last confirmed on this device: ... (3 hours ago)"), stored by the page in
  `localStorage` only from a status worked out from live feeds.
- The offline notice reads "Offline: live figures are not updating".
- Map pictures are saved as they are viewed (up to 300).

## Consequences

- First visit needs signal; the second visit onward can open offline.
- A page not visited before may fall back to the home page offline.
- Bumping `VERSION` in `sw.js` clears every saved copy on the next visit.
- Tested with Playwright: pages open offline, the notice shows, no `/api` or live file is in any cache.
