# ADR-0008: Official notices are read automatically; English is reviewed, never machine-translated

- **Status:** Accepted
- **Date:** 2026-12-03

## Context

A social media post said the government "has declared" 3,915 missing people dead. NDRRMA's own site
showed something narrower: on 26 November it announced a recommendation to declare 3,915 dead, and on
1 December it published a list of Nepali nationals declared dead. Wrong or early wording about the dead
harms families and affects compensation.

The home page's news tiles were fed from media headlines. One showed a feature story as a "road notice".

Reading the leading national and international disaster sites showed one pattern: one plain headline, an
exact date, the source named on every item, and an explicit state when there is nothing to report.

## Decision

- The home page shows one "Latest official update" card, read automatically from NDRRMA's public feeds
  (`/api/updates`). Media reports stay on the News page and are labelled as media.
- Titles are NDRRMA's own. The server never rewrites or translates them.
- Nepali mode shows the official Nepali title. English mode shows English from `assets/updates_en.json`,
  written by us and reviewed in a pull request. A notice with no English line is shown in Nepali with a
  "Nepali only" label. The card says the English is our translation.
- A matter with stages lists them with dates (Recommended, then Declared), from the same file.
- Each source is cached separately. If one stops answering, the card says when we last heard from it. If
  all fail with nothing cached, it says so and links to NDRRMA.

## Consequences

- Someone has to add an English line when a new notice matters. Until then it shows in Nepali, which is
  honest but less useful. The line is a one-minute pull request.
- `reviewed_by_nepali_speaker` in the file is `false`: a Nepali speaker should read the English before it is
  relied on.
- NDRRMA's homepage notice has no date or id, so its English entry is found by a phrase from its title (`match`) and its date is set by hand in the same file. It was re-uploaded under a new file name on 3 Dec, which is why entries do not use the file name.
- The feed shapes are NDRRMA's and undocumented. A change on their side shows up as an empty card with the
  "could not be loaded" message, not a wrong one.
