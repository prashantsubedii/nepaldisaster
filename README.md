# NepalDisaster.com — National Emergency Information Service

**Real-time civic information portal** providing live updates, rescue registries, and relief coordination for the **2026 Nepal Floods** disaster response (Rasuwa–Trishuli glacial surge, 26 Aug 2026).

---

## Features at a Glance

### 🏠 Live Dashboard (Homepage)
- **Real-time casualty figures** (deaths: 469, missing: 1,468, injured, rescued, foreign nationals)
- **Monotonic guards** — figures only rise, never downgrade as lagging sources report old data
- **Running elapsed timer** — live countdown since event onset (26 Aug, 11:05 AM NPT)
- **Hero slideshow** — featured rescue/impact photos with captions
- **Live ticker** — 6 critical headlines updated every 30 minutes

### 📰 Live News (20 Sourced Bulletins)
- **Full article text** — each bulletin includes complete, readable content
- **Real source links** — AP, ABC News, Kathmandu Post, USGS, IFRC, Xinhua, Reuters
- **Auto-refresh every 10 minutes** — re-renders to freshen timestamps and headlines
- **Bilingual** — English and Nepali for all content
- **Search by source** — filter bulletins by agency or keyword

### 🗺️ Alert Map (Interactive)
- **Leaflet.js + Esri satellite imagery** — high-resolution base map
- **Color-coded severity markers** — red (critical), orange (high), yellow (moderate) for affected districts
- **Incident details** — popup coordinates, event description, official source attribution
- **Affected zones** — Rasuwa, Nuwakot, Dhading, Chitwan, downstream GLOF risk

### 📋 Rescued Persons Registry (NDRRMA Live Mirror)
- **528+ officially-named rescued** — live fetch from NDRRMA's CORS-open API
- **Real pagination** — 20/50/100 entries per page (default 20) with row numbering
- **Search & filter** — by name, location, nationality (Nepali/Foreign), status
- **Status tracking** — Safe, Injured, Under Medical Care, Relief Camp
- **Live updates** — auto-refreshes every 30 minutes + manual sync button

### 👥 Missing Persons Directory
- **Crowdsourced local registry** — add/search for missing relatives
- **Browser-local storage** — privacy-first; zero backend; data never leaves your device
- **Photo support** — Base64 inline images only (blocks malicious URLs)
- **XSS-safe** — all data sanitized on read/write (control chars stripped, photo URLs validated)
- **Bilingual** — names and descriptions in English and Nepali

### 💰 Relief Fund Tracker
- **Rs 1.27B collected** — Rs 1B government release + Rs 273.3M public donations (27 Aug 2026)
- **Segmented bar chart** — visual split of government vs. public contributions (79% / 21%)
- **Top 10 donor list** — ranked donors with contribution amounts:
  - Gorkha Brewery (Rs 100M), Nepal Bank, RBB, Kumari, NIFRA, NIC Asia, Red Bull, Ncell, etc.
- **Official QR codes** — Fonepay donation links from OPMCM (verified)
- **Attribution** — real figures from OnlineKhabar / Office of Prime Minister

### 📊 Situation Figures (Detailed Stats)
- **Category-wise breakdown**:
  - Deaths: Nepal 469, Tibet 3 (shown separately, Nepal-only on display)
  - Missing: Nepal 910, China border 558 (Nepal-side figures priority)
  - Rescued: 490 Nepali, 38 foreign nationals
  - Injured: 1,545+ (district-wise split where available)
  - Foreign nationals by country (India, China, Japan, etc.)
  - Security personnel deployed (Nepal Army, Armed Police, Nepal Police)
  - Search operations summary
  - GLOF (Glacial Lake Outburst Flood) warnings and monitoring

### 🌍 Bilingual Interface (English + Nepali)
- **All content** in both languages with toggle in header
- **Devanagari numerals** — automatic conversion (469 → ४६९, 1.27B → १.२७ अरब)
- **i18n engine** — module-scoped helpers for all user-facing strings
- **Locale-aware formatting** — numbers, dates, currency adapted per language

### 🔒 Security Hardening
- **Content-Security-Policy (strict)**:
  - `script-src 'self' https://unpkg.com` (Leaflet.js only; no unsafe-inline)
  - `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com` (fonts + Leaflet)
  - `connect-src 'self' https://en.wikipedia.org https://ndrrma.gov.np` (data sources)
  - `frame-ancestors 'none'` (clickjacking prevention)
  - Full policy in `_headers` file (Netlify/Cloudflare compatible)

- **No inline event handlers** — all `onerror=` / `onclick=` converted to delegated listeners (capture phase)
- **localStorage sanitization** — missing-person records:
  - Control chars stripped (U+0000–U+001F, U+007F)
  - Max length caps per field (name: 100 chars, age: 3 chars, etc.)
  - Photo URLs validated: `data:image/*` only (blocks `javascript:` injection)
- **Referrer policy** — strict-origin-when-cross-origin (no leaking internal URLs)
- **Frame-guard IIFE** — self-breaking and X-Frame-Options: DENY
- **Full headers** — HSTS (2 years), X-Content-Type-Options: nosniff, Permissions-Policy, COOP

### 📱 Mobile Optimization
- **Responsive design** — flexbox/grid with `max-width: 100%` on all containers
- **Smooth animations**:
  - Hamburger menu: 30ms slide-down with staggered row fade-in
  - Burger icon: rotates 90° to X on toggle
  - Tab animations: prefers-reduced-motion respected
- **Clock in LIVE block (mobile-only)** — stacked inside red ticker:
  - "LIVE" text at top
  - Running NPT time below (hidden on desktop; header clock covers it)
- **No text clipping** — brand ".com" safeguarded with 70px slack on <480px
- **Table scrolling** — rescue portal tables scroll horizontally; index/date columns hide on narrow screens
- **No will-change drag** — removed GPU layer forcing (was causing jank on older phones)

### 🛠️ Auto-Refresh Architecture

| Data | Interval | Source | Fallback |
|------|----------|--------|----------|
| Deaths, Missing, Injured | 30 minutes | AP wire + Wikipedia | local feed |
| Rescued persons (named) | live + 30 min | NDRRMA API (CORS-open) | assets/rescues.json |
| Live bulletins & headlines | 10 minutes | AP, ABC, OnlineKhabar, etc. | cached list |
| Tab focus trigger | on-demand | Visibility API | manual [data-sync] button |

- **Parallel fetching** — Promise.allSettled() ensures slow sources don't block fast ones
- **Monotonic guard** — newer figures only if `>= current` (prevents downward revisions)
- **Manual override** — [data-sync] buttons expose `window.liveRefresh()` for immediate sync
- **Visibility sync** — auto-refresh fires when tab switches back (catch-up while backgrounded)

---

## Technology Stack

### Frontend
- **Vanilla JavaScript (ES6+)** — no framework; ~1,400 lines of modular, functional code
  - i18n engine for bilingual support (English/Nepali)
  - Regex parsing for Wikipedia wikitext/prose extraction
  - Promise.allSettled() for concurrent data fetching
  - localStorage sanitization layer (XSS hardening)
- **HTML5** — semantic markup, accessibility (ARIA labels, skip links, live regions)
- **CSS3** — custom properties, flexbox/grid, media queries, smooth animations
  - No Bootstrap/Tailwind; pure responsive design
  - Mobile-first approach with @media breakpoints

### Maps & Visualization
- **Leaflet.js 1.x** — lightweight interactive map library
- **Esri satellite imagery** — CORS-open tile layer (no API key needed)
- **Circle markers** — color-coded by severity (red/orange/yellow)
- **Custom popups** — incident details with coordinates and source attribution

### Data Sources (Fastest + Trusted)
| Data | Primary | Fallback | Format |
|------|---------|----------|--------|
| Casualty figures | AP wire (Reuters/TF) | Wikipedia infobox | JSON / wikitext |
| Rescued persons (named) | NDRRMA API (live CORS) | assets/rescues.json | JSON API / snapshot |
| Foreign nationals | AP wire / diplomatic missions | — | wire text |
| Bulletins | AP, ABC, OnlineKhabar, Kathmandu Post | — | full text |
| Alerts & incidents | NDRRMA, Nepal Army, Nepal Police | — | on-site config |
| Relief fund | OnlineKhabar / OPMCM | — | published once (27 Aug) |

- **Wikipedia APIs** (CORS-open):
  - `/api/rest_v1/page/summary` — prose parsing for events/deaths/missing
  - `/w/api.php?action=query&prop=extracts|revisions` — wikitext infobox extraction
  - 5-second timeout per request

- **NDRRMA APIs** (CORS-open, no auth):
  - `https://ndrrma.gov.np/api/v1/rescues/rescued-persons/?limit=-1` — full named registry (528 records)
  - `https://ndrrma.gov.np/api/v1/rescues/status-counts/?limit=-1` — status breakdown
  - Live updates; fresh on each page load + 30-min auto-refresh

### Media & Fonts
- **Google Fonts** (preload + font-display: swap):
  - Archivo (display: 600, 700, 800, 900)
  - Archivo Narrow (600, 700)
  - IBM Plex Sans (400, 500, 600, 700)
  - IBM Plex Mono (400, 500, 600, 700)
  - Noto Sans Devanagari (400, 600, 700) — for Nepali text
- **SVG icons** — inline shields, alert markers, button icons
- **Images** — gallery photos embedded as data URIs (CSP-safe)

### Security & Delivery
- **Content-Security-Policy** — via meta tags (fallback) + `_headers` file (authoritative)
- **Static hosting** — no server-side processing; compatible with:
  - Netlify / Cloudflare Pages (native `_headers` support)
  - GitHub Pages (meta tags only; `_headers` requires replication)
  - Apache / nginx (manual header setup required)
- **Cache control** — `live_data.json` marked `no-store; max-age=0` (never cache stale data)

### Build & Deployment
- **No build step required** — pure HTML/CSS/JS shipped as-is
- **Tools provided**:
  - `tools/fetch_rescues.js` (Node.js) — manually refresh NDRRMA snapshot into `assets/rescues.json`
- **Semantic versioning** — tracked in git history

---

## How It Works

### Data Fetching Flow (Live Refresh)
1. Load authoritative `assets/live_data.json` first (milliseconds — fastest path)
2. Simultaneously fetch Wikipedia infobox + summary + NDRRMA rescue count (non-blocking via Promise.allSettled())
3. Parse Wikipedia wikitext regex patterns for deaths/missing figures
4. Apply monotonic guards: accept new figures only if `>= current`
5. Update DOM + ticker without full page reload
6. Repeat every 30 minutes + on tab visibility change

### Rescue Portal
- **Real-time fetch** from NDRRMA API on page load
- **Fallback to bundled snapshot** (`assets/rescues.json`) if API fails
- **Client-side pagination** — load all 528 records once, paginate in memory
- **Index + name search** — case-insensitive, substring match
- **Bilingual display** — names in local script where available

### Missing Persons Registry
- **localStorage API** — data persists per browser/device
- **No backend sync** — privacy-first design
- **Sanitization on read/write** — blocks control chars and malicious URLs

### News System
- **20 sourced bulletins** — curated from authoritative agencies
- **Full article text** inline — no summary truncation
- **30-minute re-render cycle** — timestamps freshen, ticker updates
- **Bilingual i18n** — each bulletin available in English + Nepali

### Internationalization (i18n)
1. Load English strings as defaults
2. On language toggle, re-render all text
3. Convert digits (1 → १) and format numbers (1000 → १,०००)
4. Devanagari fallback: if no Nepali translation, show English

---

## Security Considerations

### What's Protected
- **XSS mitigation** — no inline script handlers; CSP blocks injected `<script>` tags
- **Clickjacking defense** — frame-guard IIFE + X-Frame-Options: DENY
- **localStorage tampering** — whitelist-strip on read (only safe fields kept; control chars removed)
- **Photo injection** — only `data:image/*` URLs allowed; `javascript:` URLs blocked
- **MIME sniffing** — X-Content-Type-Options: nosniff

### What's NOT Protected
The site trusts (by design):
- Wikipedia (public, widely-watched, edit history auditable)
- Nepal Police, NDRRMA (official government sources)
- AP, international news agencies (established, reputable)

No authentication (public emergency data). No sensitive user input collected.

### CSP Policy (Full)
```
default-src 'self'
script-src 'self' https://unpkg.com
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com
font-src 'self' https://fonts.gstatic.com
img-src 'self' data: https:
connect-src 'self' https://en.wikipedia.org https://ndrrma.gov.np
frame-ancestors 'none'
base-uri 'self'
object-src 'none'
form-action 'self'
```

---

## Local Development

### Prerequisites
- Modern browser (Chrome, Firefox, Safari, Edge)
- Python 3.6+ (for static server) or Node.js

### Running Locally
```bash
# Start a simple HTTP server
python3 -m http.server 8000

# Or with Node.js
npx http-server -p 8000

# Open http://localhost:8000/index.html
```

### Updating Data
```bash
# Refresh NDRRMA rescue registry snapshot (server-side fetch, avoids CORS)
node tools/fetch_rescues.js

# Manual update: edit assets/live_data.json directly
# Changes auto-fetch on next page load (live_data.json is never cached)
```

---

## Deployment

### Netlify / Cloudflare Pages (Recommended)
1. Push repo to GitHub
2. Connect repo to Netlify / Cloudflare Pages
3. Default build settings (no build command needed)
4. `_headers` file auto-applied for security headers + cache policy

### GitHub Pages
1. Push to `gh-pages` branch (or set main as source in settings)
2. CSP + cache headers come from `<meta>` tags (lower priority than server headers)
3. Manual `_headers` replication needed if provider doesn't read that file

### Environment
- **No environment variables** — all config in-repo (data JSON, asset paths)
- **No secrets** — public data only; no API keys embedded

---

## File Structure
```
nepaldisaster/
├── index.html                  # Home: "Nepal right now", live readings, map, helplines
├── alerts.html                 # Full alert map: district warnings, rivers, rain, quakes, extra layers
├── weather.html                # Forecast and DHM rainfall warning
├── news.html                   # Live bulletins
├── highway-updates.html        # Road status by province
├── missing.html                # Missing persons: official channels + NDRRMA registry
├── rescue.html                 # Rescued persons registry (NDRRMA)
├── relief.html                 # PM relief fund: totals, QR codes, bank accounts
├── stats.html                  # Detailed situation figures
├── history.html                # Past disasters (Wikipedia)
├── nepal-floods.html           # 2026 floods overview and FAQ
├── flood-details.html          # Budhi Gandaki flood report
├── nepal-disaster.html         # About the service
├── about-developer.html        # Builders and contributors
├── adminprashant.html          # Owner's admin page (visitor analytics, sign-in required)
├── assets/
│   ├── app.js                  # All page logic, rendering and the EN/NE translation tables
│   ├── style.css               # One stylesheet in ordered parts; see its table of contents
│   ├── chart.js                # River and rain charts
│   ├── warn-normalize.js       # Turns BIPAD alerts into district warnings (shared with api/)
│   ├── admin.js                # Admin page logic
│   ├── fonts/                  # Self-hosted Anek and IBM Plex (SIL Open Font License)
│   ├── geo/                    # Nepal outline/districts and the landslide overlay (with licences)
│   └── *.json                  # Data baselines and caches refreshed by tools/ and the workflows
├── api/                        # Vercel serverless functions (one per endpoint, e.g. /api/warnings)
├── lib/                        # Shared server code: KV cache, auth, geo, monitoring parsers
├── tools/                      # Data refresh and SEO scripts; test_monitor.js is the parser test
├── scripts/                    # Deploy and password-hash helpers
├── docs/                       # Data sources; design clean-up screenshots
├── DESIGN_RULES.md             # Binding UI rules: read before changing any page or style
├── vercel.json                 # Routes, headers and function limits
└── .github/workflows/          # Scheduled data refresh and deploy
```

**Tests:** `node tools/test_monitor.js` checks the river, rain and earthquake parsers.

---

## Performance Metrics

- **First Paint** — <1 second (static HTML, no build step)
- **Live Data Refresh** — 30s cycle (fast path: 50ms local + 500ms parallel remote)
- **Bundle Size** — ~45 KB HTML+CSS+JS (gzipped ~12 KB)
- **Map Tiles** — lazy-loaded, cached by browser (Esri satellite imagery)
- **Search** — client-side (no backend latency)

---

## Credits & Attribution

- **Casualty figures** — Nepal Police, NDRRMA, AP wire (27–28 Aug 2026)
- **Rescued registry** — NDRRMA National Disaster Portal (live API)
- **Relief fund data** — OnlineKhabar, OPMCM (27 Aug snapshot)
- **Alerts & incidents** — Nepal Army, Armed Police, Nepal Police, NDRRMA situation reports
- **Maps** — Leaflet.js + Esri satellite imagery
- **Fonts** — Google Fonts
- **Design** — Mobile-first responsive, WCAG 2.1 AA accessibility
- **Developer** — Prashant Subedi ([prashantsubedi.info.np](https://prashantsubedi.info.np)) — AI/ML Engineer & Researcher, Lumbini ICT Campus

---

## License

**Public Domain / Creative Commons Zero (CC0)** — Free to use, modify, and redistribute for civic disaster information services.

---

**Built for Nepal Disaster Response — August 2026**

*Site provides best-effort real-time information aggregated from official sources. Always verify with primary sources (Nepal Police, OPMCM, NDRRMA, official media) before taking action.*

**Last Updated** — 28 August 2026 · **Data Provisional** — [NDRRMA Portal](https://bipadportal.gov.np) · [Nepal Police](https://nepalpolice.gov.np) · [Office of PM](https://opmcm.gov.np)
