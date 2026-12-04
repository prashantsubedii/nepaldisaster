# Data sources (Phase 0 check, 26 Nov 2026)

What official data NepalDisaster can rely on, how fresh it is, and what we may do with it.
Checked with read-only requests on 26 Nov 2026 (NPT). Re-check before each monsoon.

In use since 30 Nov 2026: `/api/monitor` reads BIPAD rivers and rain and the NSC homepage table
(at most once a minute per source, cached in KV). It is shown on the Live Alert Map page.

Rule for the whole site: we only relay official data. If a source goes quiet, the page says
when we last heard from it. It never falls back to "all clear".

## Live hazard data

| Source | What it gives | Freshness found | Access | Notes |
|---|---|---|---|---|
| BIPAD `/api/v1/alert/` | DHM river, rain and road alerts, tagged to ward | Newest alert 21 Nov 2026 (alerts only appear when a threshold is crossed) | Public JSON, no key | Already used by `/api/warnings`. ~135 KB, ~3 s per call. |
| BIPAD `/api/v1/river/` | Every DHM river station: water level, warning level, danger level, trend (`steady`), time | Readings every ~10 min; newest ~15 min old | Public JSON, no key | **Must use `ordering=-modified_on`.** The default order returns September 2026 readings. Some stations have no danger level. |
| BIPAD `/api/v1/rain/` | Rain stations with hourly and multi-hour totals | Newest reading current to the hour | Public JSON, no key | Use `ordering=-measured_on`. |
| BIPAD `/api/v1/incident/` | Reported incidents with `verified` and `approved` flags, ward links | Newest 25 Nov 2026 | Public JSON, no key | Only show `verified`/`approved` incidents. |
| BIPAD `/api/v1/earthquake/` | Earthquakes with ward and municipality | **Stale: newest 22 Aug 2025** | Public JSON | Do not use for earthquakes. |
| NSC, seismonepal.gov.np | Earthquakes with time (BS and AD), magnitude, location, "Did you feel it?" link | Current: M5.6 Taplejung, 24 Nov 2026 | **HTML page only, no feed** | Read the homepage table politely (once a minute at most) and ask NSC for a feed. |
| GDACS | International flood, cyclone and earthquake events | Event-level, slow-moving | Public JSON, no key | Already used by `/api/alerts`. Fallback, not primary. |
| hydrology.gov.np | DHM's own station site | — | Web app, no documented API | BIPAD carries the same station data. |
| Google Flood Hub | 7-day river forecasts | — | API needs approval | Nepal coverage not confirmed. |
| GloFAS (Copernicus) | Global river forecasts, used by FloodShield for 2/5/20-year flood levels | Daily | Free account | Guidance only; must be labelled "forecast guidance, not an official warning". |

## Media reports with pictures (added 4 Dec 2026)

| Source | What it gives | Access | Notes |
|---|---|---|---|
| Outlets' own RSS feeds (list in `lib/outlets.js`) | Real article address, title, date, sometimes a picture | Public RSS, no key | World outlets are kept only if the story names Nepal. Kathmandu Post gives no date; it is read from the address |
| The article page's `og:image` / `twitter:image` | The story's preview picture | Public page `<head>`, first 250 KB only | Shown small, credited, linked to the article. Loaded from the outlet, not copied |
| The outlet's site icon (`apple-touch-icon` or favicon) | The logo on the card | Public page `<head>` | Saved once into `assets/logos/` by the hourly job; `index.json` maps site to file |
| Google News RSS | Headlines with no picture | Public RSS | Backfill only. Its links are redirects, so these cards show the outlet's logo instead of a picture |

Tried and not used: Google's undocumented link-resolver (it would give every Google story a picture, but it
is unofficial and can break without notice) and GDELT's article index (rate-limited to one request in five
seconds, and its Nepal results were mostly off-topic). See ADR-0009.

## Official notices (added 3 Dec 2026)

| Source | What it gives | Access | Notes |
|---|---|---|---|
| NDRRMA `/api/v1/pressnotenews/newsinfo/` | Press notes with date, Nepali title and summary | Public JSON, no key | Nepali only. Page for each note: `/np/news/<id>` |
| NDRRMA `/api/v1/bulletin/bulletins/` | The daily disaster bulletin: English and Nepali title, date, PDF | Public JSON, no key | One a day |
| NDRRMA `/api/v1/website/popup/` | The notice pinned on NDRRMA's homepage (title, PDF) | Public JSON, no key | **No date and no id**, and NDRRMA has changed both its file name and its title since 1 Dec. We identify it by a phrase from its title, remember when we first saw it, and take its date from `assets/updates_en.json` |

Used by `/api/news?feed=updates` and the "Latest official update" card on the home page. NDRRMA's browser pages call
the same endpoints. Reuse terms are not published, so this is covered by the data-reuse request already listed below.

## District action card (added 4 Dec 2026)

The card on the home page reads no new feed. It reuses `/api/monitor` (rivers and rain) and `/api/warnings`
(district alerts), and the district outlines in `assets/geo/nepal-map.json`. Its fixed text comes from:

| Source | What it gives | Checked | Notes |
|---|---|---|---|
| Ministry of Home Affairs, disaster hotline 1234 ([Ratopati](https://english.ratopati.com/story/69702/new-toll-free-number-1234-launched-for-disaster-related-complaints-and-information-calls-can-be-made-directly-to-the-district), [Republica](https://myrepublica.nagariknetwork.com/news/disaster-related-hotline-number-1234-comes-into-operation-in-all-districts-34-45.html), [NepaliTelecom](https://www.nepalitelecom.com/2026/07/home-ministry-brings-disaster-hotline-1234-into-operation.html)) | 24-hour line in all 77 districts since July 2026. A call goes to the caller's District Emergency Operation Centre; from Kathmandu, Lalitpur and Bhaktapur it goes to the National Emergency Operation Centre. Replaced 1149 | 4 Dec 2026 | Whether it is free on every network is not stated by the ministry; the card does not say "free" |
| Nepal Risk Reduction Consortium, [Common Messages for Disaster Risk Reduction in Nepal](https://www.dpnet.org.np/public/uploads/files/Common%20Messages%20for%20Disaster%20Risk%20Reduction%20in%20Nepal_English%20Version%202020-02-04%2006-37-37.pdf) (communications group chaired by the Ministry of Home Affairs) | Flood and landslide advice: stay out of flood water, listen to local radio, ask about the community early warning system, landslide warning signs, call for help when cut off | 4 Dec 2026 | English version. The card's wording follows it closely; the Nepali text is our translation and needs a native check |
| UNICEF, [How to stay safe during and after floods](https://www.unicef.org/laos/how-stay-safe-during-and-after-floods) | "Move to higher ground" | 4 Dec 2026 | Not Nepal-specific; the same step the site already gave |

No shelter or open-space list is shown: none is published per district in a form we can check. The card says so.
"Upstream" means stations in the same BIPAD river basin as the district's own stations, north of them and within
120 km. It is labelled as a rough guide, not a forecast.

## Places

| Source | What it gives | Licence | Use |
|---|---|---|---|
| HDX "Nepal – Subnational Administrative Boundaries" (COD-AB), from the Survey Department of Nepal and UN RCO | Boundaries for country, 7 provinces, 77 districts and 775 level-3 areas (the 753 local governments plus parks and reserves). Updated Aug 2026. **No ward level.** | CC BY-IGO: free to use with credit | Shapes for every local government page (F1) |
| BIPAD `/api/v1/municipality/` | 774 areas with English and Nepali names, type, code, bounding box, centre point | Not published; ask NDRRMA | Nepali names and ID matching with BIPAD alerts |
| BIPAD `/api/v1/ward/` | 6,803 wards with bounding box and centre point (no shapes) | Not published; ask NDRRMA | "Find my ward" and ward pages without needing ward shapes |

Decision for F1: launch on local-government shapes from HDX (licence clear). Add ward pages using
BIPAD ward centre points once NDRRMA confirms we may reuse them (included in the data request).

## Gaps to raise in the data request to NDRRMA, DHM and NSC

1. Permission to reuse BIPAD data (alerts, stations, incidents, municipality and ward lists) on a public site, with credit.
2. A feed for NSC earthquakes (CAP, JSON or RSS).
3. Whether DHM publishes, or plans to publish, warnings in CAP format.
4. Whether danger levels missing on some river stations can be filled in.
5. A contact for reporting data problems we notice.
