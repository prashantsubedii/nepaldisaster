# Design rules

Binding for every change to how nepaldisaster.com looks. Read this before touching
HTML, CSS or the markup that `assets/app.js` renders. If a change breaks a rule,
change the rule here first and say why in the pull request.

The look is **Option B, red and white** (approved 1 Dec 2026): white header,
one white bar for navigation, crimson for the brand. Tokens live at the top of the
Option B part of `assets/style.css`. The **design rules** part at the end of
that file enforces this document over the earlier parts. The table of contents
at the top of the stylesheet lists every part; order matters, so add a change
to the last part that already styles that component.

## August style (approved 8 Dec 2026)

Readers said the 1 December look was too much like any other website and remembered the late-August one. The
August style sits on top of the current layout (`assets/august.css`, `assets/august.js`). Where it and the rules
below disagree, these exceptions win; everything else below still applies.

- **Light or dark follows the device** (from 11 Dec 2026; dark was forced from 8 Dec). A choice saved with the sun and moon button, or with the switch in the phone menu, always wins. `assets/theme.js` sets it in `<head>` before the first paint.
- **Capitals** on page titles and the status card headline only, in English only. Menu items, labels, eyebrows and buttons are sentence case in the text face with normal spacing (easier to read, 11 Dec 2026).
- **Coloured top or left edge** on the status card and the four live readings. The words still state the status.
- **No moving headline strip** (hidden from 25 Dec 2026). It showed other outlets' death tolls beside our official figures. The headlines stay under Media reports.
- **Current section on desktop is a filled red pill** (`assets/august.css`, kept on purpose in the 14 Dec review). It replaces the 2 px underline in Navigation below. On phones the menu marks the current page in red.
- **The alert map opens with the earthquake layer on** (kept on purpose in the 14 Dec review). Recent quakes are the one hazard a reader cannot see coming, so the map shows them without a tap.
- **A "Just in" card**, once per visit until closed, never shown during a danger warning.
- **No photo behind words.** The status card shows a live river map beside the text.
- **Dark mode is charcoal, not near-black** (12 Dec 2026): page `#14171C`, cards and header `#1C2027`, dark bands `#101318`, so cards stand clear of the page. The status card and page heads use the card colour in dark mode.
- Grey text in dark mode uses the brighter values (`--muted` #BDC4CE, `--faint` #A3ACB8), now kept in `style.css` with the other dark tokens.
- **The status card follows the theme**: light in light mode, except while it shows a warning or a danger notice, which keeps the dark card with its amber or red top edge.

## Never

- **Raw hex colours outside a token definition.** Add a `--token` and use it. Leaflet marker colours in `app.js` are the only exception, because the map draws them as SVG attributes.
- **Gradients.** This covers backgrounds, text and borders, and swatches too. A legend swatch is one flat colour.
- **Glows, and shadows on things that sit on the page.** Cards, tiles, buttons, badges, photos and the logo mark get no shadow.
- **Cards inside cards.** Lists inside a card are rows divided by 1px rules, not boxes. Panel headings are text, not dark bands.
- **Coloured stripes down the edge of a card, row or menu item.** This covers `border-left` ≥ 2px, `inset` box-shadow bars and `::before` bars. Status is shown by a badge with a word, never by a stripe alone.
- **All-capitals text and tracked "eyebrow" labels.** The only exception is listed under Always.
- **Title Case in interface text.** Use sentence case. Proper nouns keep their capitals: place names, Nepal Police, NDRRMA, PM Relief Fund, event names such as "2015 Gorkha Earthquake".
- **`.toUpperCase()` on anything a reader sees.**
- **Font weights other than 400 and 500**, except the heading exception below. Do not leave `<b>`, `<strong>` or headings at the browser's default bold. They are set to 500.
- **Font sizes off the scale.**
- **Positive letter-spacing.** Tight negative tracking on large headings is allowed.
- **Icons inside tinted rounded boxes or circles.** This includes a check mark inside a filled circle.
- **Emoji or decorative symbols (⚠ 📰 📍) in headings, labels or buttons.**
- **Looping or decorative animation.** This means animated backgrounds, radar sweeps, rain, pulsing dots, count-up numbers and staggered scroll reveals.
- **Motion of 300 ms or longer, and overshoot ("spring", bounce) easing.**
- **Monospace for sentences.** Mono is for times, dates, sources and figures only.
- **The same fact shown twice on one card**, such as the source, the date or "Live" in both a cover and the body, or "SRC ·" before a source name.
- **Status colours on surfaces.** A closed road is a neutral card with a red "Closed" badge, not a pink card.
- **Text below 4.5:1 contrast** against its background, in either theme. Check badges in dark mode too.

## Always

### Colour tokens

Use these names. Light values are listed, and dark values are defined beside them in `assets/style.css`.

| Role | Token | Light |
|---|---|---|
| Page background | `--paper` | `#F4F5F7` |
| Card / surface | `--paper-2` | `#FFFFFF` |
| Sunken surface | `--paper-3` | `#EDEFF3` |
| Text | `--ink` | `#0E1218` |
| Secondary text | `--ink-2` | `#39414D` |
| Muted text | `--muted` / `--faint` | `#535C68` / `#5E6671` (faint is at least 5:1 on `--paper` and `--paper-2` in both themes) |
| Border | `--rule` / `--rule-2` | `#E3E6EB` / `#CBD1DA` (dark `#3F4550` / `#58606D`, so card edges show) |
| Brand accent | `--crimson` (fills), `--accent` (text on dark) | `#C8102E` |
| Text on accent | `--on-accent` | `#FFFFFF` |
| Dark bands (page heads, footer) | `--navy` | `#0E1218` |
| Helpline card | `--help-bg`, `--help-ink`, `--help-row`, `--help-tel` | a neutral card (`--paper-2`); only the numbers use `--accent` |
| Road status | `--st-closed-bg`, `--st-oneway-bg`, `--st-caution-bg`/`--st-caution-ink`, `--st-open-bg`, `--st-on` | AA in both themes |
| Severity | `--sev-crit`, `--sev-warn`, `--sev-adv`, `--sev-safe` (fills); `--sev-*-t` when the colour is text | meaning only; the `-t` tokens are at least 4.5:1 on cards in both themes |
| Map layers | `--layer-sat`, `--layer-fire`, `--layer-ls`, `--layer-ls-2` | legend swatches |

- Component colours that predate this file (stat stripes, earthquake purple, map backgrounds, popup text) are tokens too, in the design rules part's token block, with the same value in both themes. Reuse one before adding a new one.
- Surfaces stay neutral. The crimson accent appears only on the brand mark, primary buttons, the current menu item, links and the helpline numbers.
- Severity colours mark meaning (danger, warning, advisory, calm) and always come with a word or a shape, never colour alone.

### Type

- **Faces:** the phone's own fonts, nothing downloaded (from 11 Dec 2026): `--b-text` and `--b-head` are the system sans (Roboto and Noto Sans Devanagari on Android, San Francisco and Kohinoor Devanagari on iPhone, Segoe UI and Nirmala UI on Windows), `--b-mono` the system monospace for times, sources and figures. Why: the self-hosted Anek and IBM Plex faces were about 180 KB on an English page and 500 KB on a Nepali one, more than the rest of the page on a slow phone. Headings stay apart by size and weight, not by face. Don't add a web font back without measuring its cost on a slow connection.
- **Scale:** 12, 14, 16, 18, 20, 24, 32, 40 and 48 px. Write them as rem (0.75, 0.875, 1, 1.125, 1.25, 1.5, 2, 2.5, 3). Readable text is never below 14 px (11 Dec 2026). The only exceptions are marked `readable-allow` in `style.css`: names drawn on the map, the map's credit line and the "File photo" mark on small thumbnails, all at 12 px. `tools/test_readable.js` checks this.
- **Fluid sizes:** large headings may use `clamp()` between two steps of the scale.
- **Weights:** 400 for text, 500 for headings, labels, buttons, `<b>` and `<strong>`.
- **Heading exception (agreed with the owner):** Option B page titles and section titles are bold capitals: `.pagehead h1`, `.sec-head h2`, `.hsec__head h2`, `.hcard h2`, `.histview__t`, and the home page's fold-out section titles `.acc__t`. The status card headline `.now__h` is the home page's title. They use weight 700, `text-transform: uppercase` and letter-spacing .01em, in English only. In Nepali they are not transformed. Everything below them (card titles, footer columns, drawer titles) is sentence case at 500.
- **Wordmark:** "NEPALDISASTER.com" is the logo. It keeps its capitals and weight 700.

### Navigation

- **Main sections:** Now, Map, Weather, Roads, News, then More. Five at most on phones. Everything else lives in the More panel.
- **Desktop:** one bar with the brand, the sections, the Nepal time, the language button, the theme button and Alerts.
- **Phones:** a top bar (brand, Call, menu, district, language, warnings) and no bottom bar (removed 25 Dec 2026 at the owner's request). The menu starts with Now, Map, Roads, People and Learn.
- **Current section:** crimson in the phone menu. On desktop the August style uses a filled red pill (see the August exceptions above); outside it, a 2 px crimson underline.
- **Alerts count:** what is live now (GDACS events plus today's district warnings). Hidden at zero. Old notices are listed in the drawer under their own heading and are not counted.
- **Language button:** shows the other language ("नेपाली" or "English"), not both.
- **More panel:** opens on click or tap, never on hover. Esc, a click outside, a link, or moving focus out closes it. Opened from the keyboard, it takes focus.
- **Icons:** Lucide (ISC), 1.8 px stroke, 18 px in the bar and 22 px in the menu. Brand icons are the exception (see Copy).
- **Fixed things on phones** (toasts, corner cards) sit at the bottom edge; `--tabbar-h` is 0.

### Shape

- **Home sections start the same way** (12 Dec 2026): From the government, This season and Your district each open with a `.hsec__head h2` title above their card, so the eye can find where one part ends and the next begins. Inside a card, a list of links is rows with no underline: a small muted line (date, source) above the title, or an icon, the title and →. The title is underlined on hover.
- **One way to call, not two (12 Dec 2026).** The red Call button in the header is on every page, so a calm status card has no "Emergency numbers" button, only "Open live map". During a warning, a danger notice or when the feeds can't be confirmed, the card keeps its red "Emergency numbers" button. Red is for that button only, never for the map.
- **Your district comes first (12 Dec 2026).** On a calm day the home page goes status card, then Your district, then the government notices, This season and the rest. News sites cannot tell a reader what is happening in their own district, so that is the first thing under the status card. Before a district is chosen, the picker is a bordered panel with a large question, not a line of text. On wide screens the This season lines sit side by side in one row.
- **Radii:** 5, 8, 10, 12, 16 and 18 px (`--r-xs`, `--r-sm`, `--r`, `--r-lg`, `--r-xl`; 18 px on home cards), plus 999 px for pills (`--r-pill`).
- **Borders:** 1 px, `--rule` or `--rule-2`.
- **Shadows:** only on things that float: dropdown menus, the alerts drawer, toasts, map tooltips, map controls and the full-screen map button.

- **Side by side means the same height (25 Dec 2026).** Boxes next to each other start and end on the same line. When their content differs too much for that, stack them full width, so no column is left short.
- **Lists of figures are one column (25 Dec 2026),** with every number in the same slot, so the titles line up.
- **Nothing sits under a danger headline but what to do (25 Dec 2026).** The headline names the district, because most people know their district and not the station.
- **A row is never three and one (25 Dec 2026).** Four boxes make two rows of two or one row of four. An odd last box takes the full width.
- **Late parts keep their space (25 Dec 2026).** A part filled by a script holds its height until it arrives, so nothing moves under a reader's thumb.

### Motion

- Interface transitions take 100–200 ms. Exits are faster than entries. Easing is `--ease` (`cubic-bezier(.22,.61,.36,1)`), never overshoot.
- Buttons press down to `scale(.97)` in 100 ms.
- Focus rings and keyboard highlights appear instantly (`transition: none`). Only the mouse gets a glide.
- A one-shot sequence (the calm check mark: circle, tick, sparkle) is allowed if every step is 200 ms or less and it plays once per visit. It is a still image under reduced motion.
- No animation loops. A live state is shown by text ("Live", "updated 2 min ago"), not by a pulse.
- `prefers-reduced-motion: reduce` turns all transitions off. That rule is in the base layer, so keep it there.

### Copy

- Sentence case, short and specific. Say what the thing is and where it comes from.
- Status words are words: Closed, One-way, Caution, Open, Critical, Warning, Advisory.
- Links to other sites end in a single ↗. Links within the site end in a single →.
- Profile links (GitHub, LinkedIn, X) are the brand icon alone, 18 px in a 32 px target, with the service name as `aria-label`. A personal site is its plain domain. Neither gets an arrow. Icons are from Simple Icons (CC0).

## How to check a change

1. Screenshot each page you touched in light and dark at 1280 px, and in light at 375 px.
2. Look for anything on the **Never** list, especially stripes, boxes inside boxes, capitals and shadows.
3. Make sure nothing scrolls sideways at 375 px.
4. Check the page in Nepali (नेपाली) for clipped Devanagari.

The scan scripts used for the clean-up are described in `unslop-ui-design-report.md`.
