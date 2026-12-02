# Project overview

*Status: living document. Last reviewed 2 Dec 2026.*

## The problem

On 26 August 2026 a glacial surge on the Rasuwa–Trishuli river system started the
2026 Nepal floods. In the first days, the official information people needed was
real but scattered across separate places:

- casualty figures from NDRRMA and Nepal Police
- river and rain readings from the Department of Hydrology and Meteorology (DHM), through the BIPAD portal
- earthquake reports from the National Seismological Centre (NSC)
- road closures in news reports
- relief fund details from the Office of the Prime Minister

Most of these were in English or Nepali only, and few were readable on a phone during an emergency.

## What NepalDisaster.com is

An independent, bilingual (English and Nepali) emergency information site that
gathers official data into one place, shows how fresh each figure is, and never
claims "all clear" when a source goes quiet. The first commit was made on
**27 August 2026**, one day after the flood began.

It does not collect reports from the public, and it does not issue warnings of its own. It only
relays official sources and labels them.

## Who it is for

- People in or near affected districts, mostly on phones and often on slow connections.
- Families abroad looking for missing or rescued relatives.
- Travellers checking whether a highway is open.
- People who want to donate safely to the official relief fund.

## What it does today

| Page | Purpose | Main sources |
|---|---|---|
| Home (`index.html`) | "Nepal right now": warnings, river levels, rain, latest earthquake, latest road notice, helplines | BIPAD (DHM), NSC, news feeds |
| Live alert map (`alerts.html`) | District warnings, river and rain stations, earthquakes, satellite rain, fire hotspots, landslide risk zones | BIPAD, NSC, GDACS, NASA GPM IMERG, NASA FIRMS, Kincey et al. 2023 |
| Weather (`weather.html`) | DHM heavy-rainfall warning and a 5-day forecast | DHM, Open-Meteo |
| Live news (`news.html`) | Hazard-related headlines, refreshed hourly | Google News RSS (national and international outlets) |
| Highway updates (`highway-updates.html`) | Which roads are closed, one-way or open | News reports, official notices |
| Floods 2026, figures, flood details (`nepal-floods.html`, `stats.html`, `flood-details.html`) | Casualty figures, timeline, affected areas, safety guidance | NDRRMA, Nepal Police |
| Rescued and missing (`rescue.html`, `missing.html`) | Searchable rescued-persons registry; missing-persons list and guidance | NDRRMA public API |
| Relief (`relief.html`) | Official PM Disaster Relief Fund bank details and QR codes | Office of the Prime Minister |
| History (`history.html`) | Past disasters for context | Wikipedia summaries |

The data sources, their freshness and their licences are listed in
[../DATA_SOURCES.md](../DATA_SOURCES.md).

## Design principles

1. **Official data only.** Every figure links to or names its source.
2. **Show age, never invent calm.** If a source stops updating, the page says when it last
   updated. It never falls back to "all clear".
3. **Meaning never by colour alone.** Every status has a word and a shape as well as a colour,
   for colour-blind readers and for printing.
4. **Bilingual.** Every interface label has an English and a Nepali version.
5. **Light and fast.** Static pages and small serverless functions, with no framework to download
   before the page works.
6. **Privacy first.** No cookies for visitors, no personal data, no IP addresses stored.
   Analytics are aggregate counters only (see [impact-and-evaluation.md](impact-and-evaluation.md)).

## Team

See [authorship-and-ip.md](authorship-and-ip.md) for who built what, recorded by
contribution role.
