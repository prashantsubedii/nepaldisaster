# NepalDisaster.com — Independent disaster information for Nepal

An independent, bilingual (English and Nepali) site that gathers official hazard and emergency
information for Nepal into one place: district warnings, river and rain stations, earthquakes,
highway status, casualty and rescue figures, and the official relief fund. Every figure shows its
source and age, and the site never reports "all clear" when a source goes quiet.

Launched on 27 August 2026, the day after the 2026 Rasuwa–Trishuli flood began.
Live at [nepaldisaster.com](https://nepaldisaster.com).

## Documentation

Everything is in [docs/](docs/README.md):

- **What it is and why:** [project overview](docs/research/project-overview.md), [timeline](docs/research/timeline.md)
- **How it works:** [architecture](docs/architecture/architecture.md), [decision records](docs/architecture/decisions/), [server endpoints](docs/reference/api.md), [data sources](docs/DATA_SOURCES.md)
- **How it was done:** [methods](docs/research/methods.md), [impact and evaluation](docs/research/impact-and-evaluation.md)
- **Working on it:** [run locally](docs/how-to/run-locally.md), [release](docs/how-to/release.md), [keep the docs current](docs/how-to/keep-docs-current.md), [design rules](DESIGN_RULES.md)
- **Changes:** [CHANGELOG.md](CHANGELOG.md). **Citing:** [CITATION.cff](CITATION.cff)

## Quick start

```bash
python3 -m http.server 8000
```

Open http://localhost:8000/index.html for the pages. For live data and the admin page, run
`vercel dev` with the environment variables listed in [docs/how-to/run-locally.md](docs/how-to/run-locally.md).

## File Structure
```
nepaldisaster/
├── index.html                  # Home: "Nepal right now", your district, live readings (numbers are in the header Call button)
├── alerts.html                 # Full alert map: district warnings, rivers, rain, quakes, extra layers
├── weather.html                # Forecast and DHM rainfall warning
├── news.html                   # Live bulletins
├── highway-updates.html        # Road status by province
├── missing.html                # Missing persons: official channels + NDRRMA registry
├── rescue.html                 # Rescued persons registry (NDRRMA)
├── relief.html                 # PM relief fund: totals, QR codes, bank accounts
├── /lite                       # Plain page for weak signal, built on the server (lib/lite.js)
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
│   ├── geo/                    # Nepal outline/districts and the landslide overlay (with licences)
│   └── *.json                  # Data baselines and caches refreshed by tools/ and the workflows
├── api/                        # Vercel serverless functions (one per endpoint, e.g. /api/warnings)
├── lib/                        # Shared server code: KV cache, auth, geo, monitoring parsers
├── tools/                      # Data refresh and SEO scripts; test_monitor.js is the parser test
├── scripts/                    # Deploy and password-hash helpers
├── docs/                       # Documentation: research record, architecture, decisions, reference, how-to
├── CHANGELOG.md                # Notable changes, newest first
├── changes/                    # One changelog entry per open pull request, folded into CHANGELOG.md
├── CITATION.cff                # How to cite the project
├── DESIGN_RULES.md             # Binding UI rules: read before changing any page or style
├── vercel.json                 # Routes, headers and function limits
└── .github/workflows/          # Scheduled data refresh and deploy
```

**Tests:** `node tools/test_monitor.js` checks the river, rain and earthquake parsers; `node tools/test_lite.js` checks the lite page; `node tools/test_alerts.js` checks alert sign-up with every outside service faked; `node tools/test_relay.js` checks the relay kit's SMS, read-aloud and notice texts; `node tools/test_sharecard.js` checks the district share picture's layout; `node tools/test_dcwarn.js` checks the district warnings sign-up's key and list; `node tools/test_safe.js` checks the "I'm safe" message board; `node tools/test_travel.js` checks the Travel tonight road check; `node tools/test_lang.js` checks which language the site opens in; `node tools/check_functions.js` checks that `api/` stays within Vercel Hobby's 12 functions.

---

## Credits & Attribution

- **Casualty figures** — Nepal Police, NDRRMA, AP wire (27–28 Aug 2026)
- **Rescued registry** — NDRRMA National Disaster Portal (live API)
- **Relief fund data** — OnlineKhabar, OPMCM (27 Aug snapshot)
- **Alerts & incidents** — Nepal Army, Armed Police, Nepal Police, NDRRMA situation reports
- **Maps** — Leaflet.js + Esri satellite imagery
- **Fonts** — the phone's own system fonts; no font files are downloaded
- **Design** — Mobile-first responsive, WCAG 2.1 AA accessibility
- **Developer** — Prashant Subedi ([prashantsubedi.info.np](https://prashantsubedi.info.np)) — AI/ML Engineer & Researcher, Lumbini ICT Campus

---

## License

**Public Domain / Creative Commons Zero (CC0)** — Free to use, modify, and redistribute for civic disaster information services.

---

**Built for Nepal Disaster Response — August 2026**

*Site provides best-effort real-time information aggregated from official sources. Always verify with primary sources (Nepal Police, OPMCM, NDRRMA, official media) before taking action.*

**Last Updated** — 28 August 2026 · **Data Provisional** — [NDRRMA Portal](https://bipadportal.gov.np) · [Nepal Police](https://nepalpolice.gov.np) · [Office of PM](https://opmcm.gov.np)
