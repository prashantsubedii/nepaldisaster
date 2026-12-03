# ADR-0007: One navigation bar, and a bottom tab bar on phones

- **Status:** Accepted
- **Date:** 2026-12-02

## Context

The header was two stacked bars (white brand row, dark menu bar) with the dark "Recent event" strip
below them, dropdown menus and, on phones, a hamburger menu. On a phone most of the first screen was chrome. The
bell showed "13", the count of hard-coded September 2026 notices, while the homepage said "No active
disaster warnings".

Research:

- GOV.UK keeps a service's own navigation in one dedicated bar and keeps other site-wide notices apart.
- Nielsen Norman Group found hidden (hamburger) navigation is used less and slows tasks. Smashing
  Magazine and Adobe recommend a bottom tab bar for the main sections, at most five, with a menu for
  the overflow.
- The NSW Hazards Near Me emergency app moved from a drawer menu to bottom tabs.
- About 56% of people in Nepal are online and 4G is patchy, so less chrome means less to download and read.

## Decision

- One white bar on desktop with five sections (Now, Map, Weather, Roads, News) and a More button.
- On phones, a slim top bar and a bottom tab bar (Now, Map, Roads, News, More). Weather moves into More.
- Floods, History and About the team live in a More panel opened on click or tap.
- The "Recent event" strip is not part of this decision and is kept under the header as before. A live warning uses the existing alert bar.
- The Alerts count is what is live now. Old notices are listed separately in the drawer.

## Consequences

- Every page carries the same header markup. `tools` has no generator for it yet, so a change to the
  header is a find-and-replace across the 14 pages.
- The More panel and the phone tab bar share one panel (`#hxMore`) and one script function (`wireMore`).
- Fixed elements on phones (toasts, corner cards) are offset by the tab bar height (`--tabbar-h`).
- The September flood notices are still in the drawer. They belong in History and should move there.
