# Design clean-up report (1 Dec 2026)

**Scope:** all 14 public pages: index, alerts, weather, news, nepal-floods, flood-details, history, highway-updates, missing, relief, rescue, stats, nepal-disaster and about-developer. `adminprashant.html` is the owner's private admin page and was left out.

**Rules:** [DESIGN_RULES.md](DESIGN_RULES.md).

**Screenshots:** [docs/unslop-ui-design/](docs/unslop-ui-design/) has before and after shots of 7 pages, plus dark, phone and Nepali views of the home page.

## How it was checked

Every page was loaded in headless Chrome in light and dark mode, at 1280 px and 375 px. A script read the styles the browser actually applied to every visible element and listed each rule breach by element class. A second pass checked `::before` and `::after` pseudo-elements, which is where three of the stripes and the gradient strip were hiding.

| Tell | Before | After |
|---|---|---|
| Uppercase text (element types) | 70 | 4, all the agreed heading exception plus the wordmark |
| Weight above 500 | 137 | 5, the same headings and wordmark |
| Positive letter-spacing | 54 | 0 |
| Shadows on non-floating elements | 48 | 0 |
| Coloured edge stripes | 27 + 6 drawn with `::before` | 0 |
| Gradients | 2 + 1 in `::before` | 0 |
| Looping animations | 4 + 1 in `::after` | 0 |
| Motion of 300 ms or longer | 10 | 0 |
| Font sizes in use | 29 | 9 scale steps, plus fluid headings |
| Pages that scroll sideways at 375 px | 0 | 0 |

The 13 remaining "card inside card" hits are buttons, form fields, photos, progress bars and the map's loading message. None of them are cards.

## Phase 1–3: what was found and fixed

### Motion
- **Removed** the animated backgrounds behind the menu, page heads and footer (contour drift, radar sweep, falling rain, scan line), both the script that added them and their CSS.
- **Removed** the staggered scroll reveal (600 ms, 70 ms per card). It also made cards below the screen invisible to full-page screenshots and to anyone who hadn't scrolled yet.
- **Removed** count-up numbers (1.1 s). Figures now appear at their real value.
- **Removed** the pulsing dots on critical tiles and the warning badge.
- **Capped** every transition at 200 ms and replaced the overshoot "spring" easing with the standard curve.
- **Added** a button press: `scale(.97)` in 100 ms. Focus rings now appear instantly.

### Type
- All 280 weights of 600–900 in the stylesheet, plus the inline ones in the pages and script, are now 500. Headings and `<b>` no longer fall back to browser bold.
- Removed 119 `text-transform: uppercase` rules and 157 positive letter-spacing values. The agreed exception is re-applied in one place: page titles and section titles stay bold capitals in English.
- Labels such as "River levels", "Latest earthquake", footer columns and badges were uppercase monospace. They now use the text face in sentence case.
- Snapped 491 font sizes to one scale (12–48 px). About 1,200 elements that were 8–11 px are now 12 px.
- Source names were uppercased and cut at 18 characters mid-word ("RADIONEPALONLINE.C"). They are now shown as written and end in an ellipsis when too long.

### Surfaces
- Card and tile shadows are gone. The shadow tokens `--sh-1`, `--sh-2` and `--sh-accent` are now `none`.
- **Edge stripes removed** from: news cards, briefs, highway rows and cards, alert summary tiles, weather risk cards, missing and relief panels, notes, flood-details source links, national figure tiles and phone menu alert items.
- **Cards inside cards flattened:**
  - Home-page briefs and highway rows are now divided rows.
  - Near-black panel heading bands on the missing and relief pages are now plain headings.
  - The alert card's three figure boxes and advice box now sit flat on the card.
  - The map switches sit flat on the map card.
- Highway cards for closed, caution and one-way roads were tinted pink or orange. They are neutral now; the badge carries the status.
- The helpline icons' tinted boxes and the highway "all clear" check-in-a-circle are gone.

### Colour
- Every colour the new layer adds is a token: helpline box, menu text, page-head label, road status, map layers and text on accent. Option B's raw hex values for those parts are now overridden by tokens.
- **Accessibility fixes found on the way** (these were there before the pass):
  - "Caution" badge: 1.53:1 → 8.32:1.
  - "One-way" badge: 2.53:1 → 5.43:1.
  - "Closed" badge in dark mode: 2.79:1 → 6.57:1.
  - "Open" badge in dark mode: 2.03:1 → 5.69:1.

### Copy (wording kept, only casing, duplicates and decoration changed)
- About 60 interface labels moved from Title Case to sentence case, in the pages and the English translations. Proper nouns kept their capitals.
- 23 status labels that were typed in capitals ("CLOSED", "CRITICAL", "LIVE", "ABOVE DANGER") are now sentence case.
- Removed emoji from six headings on the nepal-disaster page, and a ⚠ from one.
- Removed the "SRC ·" prefix before source names.
- Live news cards showed "Live", the source and the date twice and had a doubled ↗. They now have one line (source · date), the headline and one link.
- Footer: "NEPALDISASTER.COM" is now "NepalDisaster.com".

## Phase 5: cut
- The dark cover block on live news cards (duplicate of the body).
- The repeated "Live" tag on every live news card. The whole list is live, and the page says so.
- The animated backgrounds, pulses, count-ups and scroll reveal (see Motion).
- The tinted boxes behind helpline icons, notes and panel headings.

## Found but not fixed
- ~~Raw hex colours in the older style parts.~~ **Done:** every colour in `style.css` is now a named token. The 137 that still rendered got tokens with the same value in both themes (`--stat-death`, `--eq`, `--hero-btn-ink`...), defined in the design rules part, so nothing changed on screen. Choosing better dark-mode values for them is a separate design decision.
- **The stylesheet is still ordered parts that override each other.** The file has a table of contents and accurate part banners. **`!important` cut from 448 to 300 declarations** in two passes (#20 and #21). A script checked each one against every other rule that could reach the same element: the rest of `style.css`, Leaflet's CSS, the about page's own styles, inline styles (including those the script sets) and animations. It removed the `!important` only where the rule still wins without it.

  The second pass also deleted 103 declarations that never apply. In each case an `!important` rule with the same or a wider property matches every element the deleted rule matches, in the same or a wider screen-size range, and always wins. Examples are Nepali font rules that a shared label rule already covers, and stripes and tints that the design-rules layer switches off. The empty rules and `@media` blocks this left behind were removed.

  A computed-style comparison of all 14 pages in 15 states, sizes and spacing included, with the map loaded, showed no change. The 300 that remain are load-bearing:
  - 142 would lose to a more specific rule.
  - 98 beat another `!important`.
  - 53 override inline styles.
  - 7 hold an animated property.

  Most of the rest can't be proven safe without knowing where the script inserts elements on the page. Removing them means rewriting the competing rules part by part and checking each page by eye.

- **36 hex colours in `assets/app.js`.** These are map marker and chart colours that Leaflet and the chart code write into SVG attributes, where CSS variables can't reach.
- **Fluid headings** (`clamp()`) land between scale steps, for example 25, 30 or 42 px. Allowed by the rules.
- **`adminprashant.html`** still has uppercase labels, gradients and shadows in its own inline styles. It's the private admin page and is outside this pass.

- **The embedded Windy map** logs its own errors ("DI error: Module layers not defined") on the alerts and weather pages, before and after this pass. They are third-party and harmless to the page.
