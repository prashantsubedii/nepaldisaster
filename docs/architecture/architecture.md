# Architecture

*Structured with the [arc42](https://arc42.org/overview) template. Sections that do not
apply yet are kept short rather than left out, so the numbering stays standard.*

## 1. Introduction and goals

NepalDisaster.com gathers official hazard and emergency information for Nepal into one fast,
bilingual site. See [../research/project-overview.md](../research/project-overview.md).

Top quality goals, in order:

1. **Honest freshness.** A reader can always tell how old each figure is. A failing source is
   never shown as "all clear".
2. **Works on a phone on a slow connection.**
3. **Accessible and bilingual.**
4. **Cheap and simple to run** for a small volunteer team.

## 2. Constraints

- **At most 12 serverless functions** (`api/*.js`) on Vercel's free plan, and the site uses all 12. Shared code goes in `lib/`, and a new feed is served from an existing function (see [ADR-0008](decisions/0008-official-notices-and-reviewed-english.md)).
- No budget for servers. Hosting is Vercel (static files plus serverless functions); shared state is Upstash Redis.
- Official sources are public but undocumented. Some, such as NSC earthquakes, have no feed at all.
- Several sources do not send CORS headers, so the browser cannot read them directly.
- The NDRRMA rescue registry is read straight from the browser first. If that fails, the site uses a same-origin snapshot (`assets/rescues.json`, refreshed with `tools/fetch_rescues.js`).
- Data reuse terms for BIPAD are not yet published (see [../DATA_SOURCES.md](../DATA_SOURCES.md)).

## 3. Context and scope

```
 Readers (phone / desktop)                Admin (one account)
          │                                        │
          ▼                                        ▼
 ┌──────────────────────────── nepaldisaster.com (Vercel) ─────────────────────────────┐
 │  Static pages + assets/app.js + assets/style.css     api/* serverless functions      │
 └──────────────────────────────────────────────────────────┬───────────────────────────┘
                                                            │  (server-side, cached in Upstash Redis)
      ┌───────────────┬───────────────┬──────────────┬──────┴────────┐
      ▼               ▼               ▼              ▼               ▼
  BIPAD (DHM,      NSC website     GDACS         NASA GIBS /      Google News
  NDRRMA)          (earthquakes)                  FIRMS            RSS

 Called from the browser directly: NDRRMA rescue registry API, Open-Meteo forecasts, Wikipedia summaries.
```

## 4. Solution strategy

- **Static first.** Pages are plain HTML with one stylesheet and one script, so the first paint
  needs no server code. ([ADR-0002](decisions/0002-static-site-with-serverless-functions.md))
- **Server-side relay with caching.** Functions fetch each source at most about once a minute,
  normalise it and cache it, then serve every reader from the cache.
  ([ADR-0003](decisions/0003-relay-through-cached-serverless-functions.md))
- **Official data only, labelled with its age.** ([ADR-0001](decisions/0001-relay-official-data-only.md))
- **Aggregate, cookie-free analytics.** ([ADR-0004](decisions/0004-privacy-first-analytics.md))

## 5. Building blocks

| Block | Files | Responsibility |
|---|---|---|
| Pages | `*.html` | One page per topic, each with a crawler-readable headline |
| Header and navigation | markup in every `*.html`; `wireMore()` in `assets/app.js` | One bar, phone tab bar, More panel ([ADR-0007](decisions/0007-one-bar-navigation-and-phone-tab-bar.md)) |
| Official notices | `lib/updates.js` (served as `/api/news?feed=updates`), `assets/updates_en.json`, `renderUpdates()` in `assets/app.js` | "From the government" section on the home page ([ADR-0008](decisions/0008-official-notices-and-reviewed-english.md)) |
| Front-end script | `assets/app.js` | Rendering, translations (`I18N`), map, live refresh, analytics beacon |
| Charts | `assets/chart.js` | River and rain station charts |
| Warning normaliser | `assets/warn-normalize.js` | One parser for warnings, shared by server and browser |
| Stylesheet | `assets/style.css` | All styling, in ordered parts with a table of contents |
| Server functions | `api/*.js` | Data relays, analytics, admin sign-in ([reference](../reference/api.md)) |
| Shared server code | `lib/*.js` | Redis access, auth, monitor parsers, place names |
| Scheduled tools | `tools/*.js`, `.github/workflows/` | Hourly snapshots, SEO build, deploy |
| Map data | `assets/geo/` | Nepal border, landslide susceptibility overlay, with licences |

## 6. Runtime view: a reader opens the home page

1. The browser loads the static HTML, stylesheet, script and self-hosted fonts.
2. The script calls `/api/warnings` and `/api/monitor`.
3. Each function returns its cached copy if it is fresh. Otherwise it fetches the source, normalises
   it, stores it in Redis and returns it. If the source fails, it returns the last good copy with its original time.
4. The page shows each figure with its age and source. The script refreshes on a timer.

## 7. Deployment

- Vercel hosts the static files and functions. Security headers and caching are set in `vercel.json`.
- `scripts/deploy.sh` deploys. It runs from GitHub Actions on every push to `main` (`deploy.yml`)
  and after the hourly data refresh (`refresh.yml`).

## 8. Cross-cutting concepts

- **Translations:** every label has `en` and `ne` entries in `I18N` in `assets/app.js`.
- **Design rules:** [../../DESIGN_RULES.md](../../DESIGN_RULES.md) is binding for visual changes.
- **Security:** strict security headers, a Content-Security-Policy per page, a signed HttpOnly admin
  session, rate limits on sign-in and on the analytics beacon.
- **Accessibility:** status shown by word and shape as well as colour; 4.5:1 contrast; reduced motion respected.

## 9. Architecture decisions

See [decisions/](decisions/). Each decision is a numbered record that is never rewritten. A
changed decision gets a new record that supersedes the old one.

## 10. Quality requirements

| Quality | Scenario | Measure |
|---|---|---|
| Freshness | DHM publishes a new river reading | Shown on the site within about a minute (cache 30–60 s) |
| Resilience | BIPAD is unreachable | Page shows the last good readings, labelled "last heard from … ago" |
| Performance | First visit on a phone | No framework download; one stylesheet and one script |
| Accessibility | A colour-blind reader checks a road | Status is readable from its word and shape alone |

## 11. Risks and technical debt

- **Data permission:** reuse of BIPAD data is not yet confirmed in writing.
- **Scraped earthquake source:** NSC has no feed; a site redesign would break the parser.
- **Stylesheet overrides:** about 250 `!important` declarations remain from earlier design layers.
  Removing them needs rule-by-rule rewrites (see `unslop-ui-design-report.md`).
- **Single admin account and single maintainer for the domain.**

## 12. Glossary

| Term | Meaning |
|---|---|
| BIPAD | Nepal's national disaster information platform, run by NDRRMA |
| DHM | Department of Hydrology and Meteorology |
| NDRRMA | National Disaster Risk Reduction and Management Authority |
| NSC | National Seismological Centre (National Earthquake Monitoring & Research Centre) |
| GDACS | Global Disaster Alert and Coordination System (UN and European Commission) |
| GLOF | Glacial lake outburst flood |
| CAP | Common Alerting Protocol, a standard format for public warnings |
