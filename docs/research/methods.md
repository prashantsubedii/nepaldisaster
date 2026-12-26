# Methods

*How the site gets, checks and presents its information. This is the basis for a
paper's Methods section. Details of each source are in [../DATA_SOURCES.md](../DATA_SOURCES.md).
Each endpoint is described in [../reference/api.md](../reference/api.md).*

## 1. Collecting data

- **Official sources first.** River levels, rain and district warnings come from DHM through
  the BIPAD portal's public API. Earthquakes come from the NSC website. Casualty and rescue
  figures come from NDRRMA and Nepal Police.
- **International sources as context.** GDACS events, NASA GPM IMERG satellite rain
  (through NASA GIBS), NASA FIRMS fire hotspots, and a landslide susceptibility layer
  built from Kincey et al. (2023), CC BY 4.0.
- **News for roads and events.** Hazard-related stories from the outlets' own public RSS feeds
  (Kathmandu Post, Himalayan Times, Onlinekhabar English, Ratopati English, Nepali Times, Rising Nepal,
  BBC, Al Jazeera, CNN, DW, CNA, The Hindu, UN News), kept only when the title or summary names a
  natural hazard (and Nepal, for world outlets). Google News RSS fills in headlines the outlets' feeds
  miss. Each story shows the picture its own page offers as a social-preview image, credited and linked.
- **Polite access.** Server functions read each source at most once a minute and cache the
  result in Redis (Upstash), so readers never hit a government server directly.
- **Scheduled snapshots.** A GitHub Actions workflow runs once a day. It refreshes the news and
  highway snapshots, rebuilds the crawler-facing HTML and sitemap, and deploys.

## 2. Checking data

- **Freshness is shown, not assumed.** Every reading carries its timestamp. A source that has
  stopped updating is shown as "last heard from" with its age, never as "all clear".
- **Stale events expire.** An event that no source has re-confirmed for 7 days stops showing
  as an active emergency (PR #5).
- **Ordering checks.** BIPAD's default ordering returns old readings, so every request asks
  for newest first (`ordering=-modified_on`). See the Phase 0 data check.
- **Stricter label wins.** For river stations, the more severe of DHM's own label and the level
  computed from the warning and danger thresholds is shown (`tools/test_monitor.js`).

## 3. Presenting data

- **Bilingual.** English and Nepali throughout, with Nepali digits in Nepali mode.
- **Accessible.** Status is shown with a word and a shape as well as colour (PR #13). Text
  meets 4.5:1 contrast in light and dark modes. Reduced-motion settings are respected.
- **Phones first.** Every page works at 375 px wide without sideways scrolling. Static HTML,
  one stylesheet and one script, no framework.
- **Design rules.** [../../DESIGN_RULES.md](../../DESIGN_RULES.md) is binding for every visual change.

## 4. Privacy and data responsibility

The approach follows the aims of the
[OCHA Data Responsibility Guidelines](https://centre.humdata.org/data-responsibility-guidelines-2025/):
collect the minimum, protect people, be open about sources and limits.

- No visitor accounts, cookies or personal data. Analytics are aggregate counters (see
  [impact-and-evaluation.md](impact-and-evaluation.md)).
- The missing-persons page relays official lists. It does not collect personal details
  from the public.
- The admin page is protected by a password hash, rate-limited sign-in, and a session cookie.
  It is excluded from search engines.

## 5. Quality checks during development

- Computed-style comparisons of all 14 pages in 15 states (widths, themes, language, menus,
  print, reduced motion) before and after each design or clean-up change. See PRs #17–#20 and
  [../../unslop-ui-design-report.md](../../unslop-ui-design-report.md).
- Parser tests for the live-monitoring code (`node tools/test_monitor.js`).
- Security review of sign-in limits, visitor-counter abuse and link safety (PR #3).
