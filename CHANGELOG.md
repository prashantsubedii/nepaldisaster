# Changelog

Notable changes to NepalDisaster.com, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Entries from merged pull requests wait in
[changes/](changes/) until `node tools/changelog.js` folds them in here.

## Unreleased

- The status card on the home page now shows a live map of every river station beside the headline, on a plain dark
  background instead of a photo. Grey text in dark mode is brighter.
- August 2026 style on the current layout: a scrolling LIVE strip of headlines, capitals with a red marker in the
  menu, large capital headings, coloured edges on the live readings and a "Just in" card.
  No section was moved or removed.
- The site now opens in dark mode unless you have chosen light; the sun and moon button still switches.
- Earthquakes show again. The Nepal earthquake centre's website is serving a security certificate for a different
  host, so it cannot be read safely. While that lasts, the figures come from the European-Mediterranean Seismological
  Centre (EMSC), limited to events inside Nepal, named by district and labelled as a backup source.
- The top strip no longer says "Recent event" twice.
- New page, Safety guides (/prepare), linked from More: what to do in an earthquake (drop, cover, hold on, with
  pictures, and what to do in bed, outdoors, in a vehicle or a wheelchair), the warning signs of a landslide, how to
  stay safe in a flood, a go-bag checklist that remembers ticks on the phone, and the national emergency numbers. In
  English and Nepali, printable, and kept for offline use with the rest of the site. Every step comes from IFRC key
  messages, NSET's go-bag list or WHO flood advice, listed on the page; the drawings are made for the site. The Nepali
  text needs a Nepali speaker's check before it is promoted.
- Home page tiles on phones: the rain and earthquake maps now fill the card's width instead of sitting small on
  the left with an empty right half. Past 184 px tall (wide phones, tablets) a map stops growing and sits centred.
  The earthquake ring near the western border is no longer clipped. All four tiles share one spacing rhythm (14 px
  above a picture, 12 px above the source line), and the detail line wraps between facts, never inside "24 Nov",
  "10 days ago" or "0 at alert level", and never starts a line with "·". The map page panels are unchanged.
- The Rescued persons page now opens in about a third of a second instead of waiting 6 seconds or more. The official
  NDRRMA list is 2 MB and takes around 8 seconds to arrive, and the page used to wait for it before showing the saved
  copy. It now shows the saved copy at once and swaps in the live list (and redraws) when it arrives.
- Map page, "Rivers, rain and earthquakes now": each panel now has pictures, not only lists. Rivers show every
  station on the outline of Nepal (round = below warning, triangle = above warning, diamond = above danger, hollow =
  no recent reading) and each station row has a stage meter: a bar of green, amber and red zones with a marker
  where the water is now, drawn in the gauge's own units so gauges that read height above sea level are not
  misread. Rain shows the wet stations as circles sized by the 24-hour total, and a bar under each row on a 0 to
  100 mm scale. Earthquakes show every recorded quake on the outline (size is magnitude, filled means the last 24
  hours), a time strip so the gaps between quakes can be seen, and magnitude chips shaded by strength. The pictures
  are decoration for screen readers; every figure is still stated in words under them. Same data as before.
- River and district-alert feeds no longer make the page wait. The government source (BIPAD) takes 2 to 5 seconds
  to answer, and the home card used to wait for it. Now the server answers at once with the last copy it holds, if
  that copy is under 15 minutes old, and the page then asks it to re-read the sources and updates when they answer.
  The home card now shows the true age of what it is showing: the older of the river reading and the district
  alerts ("6 min ago"), not the time of the request, so a copy from the server's store is never presented as
  "0 min ago". Measured locally with the server's store holding 5-minute-old copies: the status card appeared
  after 0.3 s instead of 4.4 s, then moved to "0 min ago" once the sources answered.
- Home page speed: the Top story card used to appear only after the slowest feed (the river stations, 5 to 14
  seconds on a cold server) had answered. News now shows from the saved hourly snapshot at once, the live news
  replaces it when it arrives, and the home page redraws as soon as news is in. With the river feed held back 6 s
  and the live news 4 s, the Top story appeared after 0.9 s instead of 11.5 s.
- Offline mode: after a first visit with signal, the site opens with no signal. The pages, styles, scripts, fonts,
  logos and the map outline are kept on the phone, and the map pictures you have viewed are kept too (a new version
  of the site always loads first when there is a signal). Live figures are never kept: without signal the home card
  says it cannot confirm the situation, and adds what this phone last confirmed and how long ago, so an old "calm"
  is never read as today's. The offline notice reads "Offline: live figures are not updating", and it now actually
  shows (it was sitting unstyled at the bottom of the page). Nepali wording for the notice and the "last confirmed"
  line needs a Nepali speaker's check. See ADR-0010.
- Source logos: every outlet shown on a story now has its logo. Google News headlines carry the publisher's site
  address, which the hourly refresh now reads, so the logo of each publisher is saved with the others in
  assets/logos/ (16 new ones today, so no source in the list shows a bare letter). The logo lookup also tries the
  site's touch icon and plain favicon when the page names no icon. A source whose icon cannot be fetched at all still
  shows its first letter.
- Stories with no picture of their own (headline-only items) now show a real file photo for their topic (flood,
  landslide, road, earthquake) instead of a drawing. Each is marked "File photo" on the picture, and the credits
  are printed under the list: ESA (flood, a satellite view of the August 2026 glacier flood), Gunjan Raj Giri
  (landslide), Anup Sadi (road) and Punya (earthquake), all openly licensed from Wikimedia Commons and saved on this
  site in assets/topic/. They are not pictures of the story, and the page says so. Headlines on no topic keep the
  drawing.
- Phone tap targets: "Read at original source", "Open full map", "Back to home", the bank-detail "Copy" buttons and the
  "Leaflet" map credit link are now at least 24 px tall (32 px for the first four where there is room), so they are
  easier to hit with a thumb. Nothing else about them changes.
- Story pictures: a story now always shows a picture. If the outlet's own picture is missing, blocked, or fails to
  load, a small drawing for the topic (flood, landslide, road, earthquake, or a news page) is shown with the outlet's
  logo in the corner, instead of a plain grey letter. The drawings are part of the page, so they cannot fail to load.
  A picture that stalls for six seconds is swapped the same way. No picture is invented: the drawing is plainly an
  illustration, and the headline and link are unchanged.
- Home page: a "Top story" card now sits under the status card, so the page opens on a photo. It shows the newest
  story from the last seven days that has a real picture, with the headline first and then the outlet's logo and
  name; it links to the outlet's own page. If no story has a picture, nothing is shown. Pictures that are an
  outlet's placeholder or logo are no longer used anywhere on the site. The short Recent event card also has a slot
  for one credited photo, shown only when the event record carries a picture and its credit (none does yet).
- Fixed a stylesheet error from merging several changes at once: four comment headers lost their opening line, so the
  first rule after each was ignored. News pictures on the home page showed at full size (a newspaper masthead filled
  the screen), and the statistics tiles heading, the history strip and the weather day tiles lost their first style.
  All four are restored.
- Highway page: a map of Nepal now draws every route in its status colour (closed thick red, one-way dashed
  amber, caution thin amber, open thin grey), follows the filter chips, and tapping a route shows its reason.
  The lines are schematic, placed from the named towns, and the page says so. When the route table is more than
  two days old, the big red "closed" figure goes grey and reads "closed on <date>" instead of looking like today.
- News stories now show a picture first, then the headline, then who reported it (the outlet's logo and
  name). Stories come straight from the outlets' own feeds (Kathmandu Post, Himalayan Times, Onlinekhabar,
  BBC, Al Jazeera, CNN and others), with the picture from the story's own page, so each has its real link.
  Stories with a picture lead the News page. A story with no picture, or a picture that fails to load,
  shows the outlet's logo. The home list has the same picture and citation row.
- "Nepal right now" is about half as tall when there are no warnings, with a small check-mark animation that
  plays once per visit (a still check mark if the reader prefers reduced motion). Warnings keep the full card.
- During a warning the news feed refreshes every minute instead of every 10, and the server keeps its copy for
  one minute instead of ten.
- Statistics page: six big numbers (confirmed dead, missing, rescued, injured, foreign nationals missing,
  personnel deployed) now come first, each linking to its section. The detailed sections are collapsible, and
  rankings (deaths by district, foreign nationals by country) show a bar for each row. Nothing was removed: every
  table, note and source is still there, inside its section. The section that is mostly a ranking (foreign nationals by country) starts open on wide screens;
  "Open all sections" and "Close all sections" buttons are above them. Printing opens every section.
- History page: a timeline strip now opens the page, with the nine disasters in time order, each showing its
  Wikipedia picture, year and toll. Tapping one opens it below, exactly as the list on the side does. If a picture
  is missing the tile shows its type and keeps the year and the toll. The list and the detail view are unchanged,
  except that two entries (Jure landslide, 2017 Terai floods) pointed at Wikipedia pages that do not exist, so their
  details never loaded; they now point at the right articles.
- Weather page: each district's five-day forecast is now five day tiles instead of a table. The icon is bigger and
  coloured by the weather (sun amber, rain blue, storm red), and a small bar under it shows the rain for the day
  (full bar is 100 mm, the point we call extreme). Same numbers as before: high and low, rain, and chance of rain,
  with a one-line key below the tiles and a full spoken description on each tile for screen readers.
- The Budhi Gandaki flood account no longer repeats in full on the weather and statistics pages. Once an event
  is no longer an active warning, those pages show a short card (title, date, age, two sentences) with a
  link to the full report. The full account, precautions and travel note stay on the flood details page,
  and while an event is an active warning the full version still shows everywhere.
- Home page restructured so each thing can be found at a glance. A "Find what you need" row of eight
  tiles leads to the live map, weather, roads, news, helplines and the rest. "Media reports" is now a
  collapsible section with topic chips, and stories that several outlets reported are shown once (with
  the outlets listed) instead of repeated. "Past events" is collapsible too, and the alerts strip is one
  line. Nothing was removed: the live tiles, helplines, map, recent-event strip and all reports are still
  there. No other page changed (checked by comparing computed styles on 13 pages before and after).
- Home page: the four live tiles carry a small picture of their data (a bar of river stations by status,
  a map of the stations that had rain, a map of the latest earthquake). The road tile now shows closure
  notices from the Department of Roads (via BIPAD) instead of a news headline. It says "None" only when
  the notice feed answered, says the source can't be reached otherwise, and reminds readers that a road
  can be blocked before a notice is published.
- Nepali text is no longer cut off: the logo tagline and a heading on the missing-persons page were being
  clipped because their line height was too tight for Devanagari.
- New header: one bar on desktop, and a slim top bar plus a bottom tab bar on phones. The five main
  sections are Now, Map, Weather, Roads and News, with everything else under More. The
  "Recent event" strip is kept under the header, as before. The Alerts count shows only what is live now (it used to show the 13
  September flood notices), and those notices sit under their own heading in the drawer.
  The tagline now reads "Independent disaster information for Nepal". The language button shows
  the other language.
- Highway updates: a notice above the road figures says when the table was last updated, and how many
  days ago, once it is more than two days old. It had been showing a 27 September table as "Live status",
  with "14 highways closed" and an update time that did not show the year. The notice has a one-tap call
  to the traffic police (103), and the update time now shows its year.
- About page rebuilt as "About the team": team with roles and what each person built, how the
  site works, data sources and citation; Ashish Gaire added, Codyza removed (#23).
- Home page: a "Latest official update" card under the status banner. It shows the newest official
  notice from NDRRMA (its homepage notice, press notes and daily bulletin), read automatically, with
  its source, date and stage, for example Recommended, then Declared, so a recommendation is never
  mistaken for a decision. English wording comes from a reviewed list; Nepali mode shows NDRRMA's own
  title. If NDRRMA stops answering, the card says when we last heard from it.
- Project documentation: research record, architecture (arc42), decision records, endpoint
  reference, how-to guides, this changelog and a citation file.
- Home page: the "Need help now?" box is now a neutral card with the numbers in the accent colour,
  instead of a tall red panel. It is only as tall as its content, so the empty red area under the numbers
  is gone. Same six numbers, same one-tap calling.

## 2026-12-02

- Stylesheet: 103 declarations that never applied are removed, and `!important` is cut from 448 to 300
  across two passes, with no visible change (#20, #21).

## 2026-12-01

- Every remaining raw colour in the stylesheet is a named token (#19).
- Dead CSS and script code removed; stylesheet documented in ordered parts (#18).

## 2026-11-30

- Design clean-up: calmer, consistent interface and binding design rules in `DESIGN_RULES.md` (#17).
- Map: satellite rain, fire hotspots and landslide risk zones; Light/Dark theme toggle (#16).
- Map fits all of Nepal on phones (#15); official Nepal map, calm gestures, readable text (#14).
- Status shapes and icons, so nothing relies on colour alone (#13).
- Red and white look and new fonts (#12); new homepage, "Nepal right now" (#11).
- River and rain charts for every station (#10).

## 2026-11-29

- Live monitoring of river stations, rain stations and earthquakes (#9).

## 2026-11-26

- Deploys use the owner's Vercel token instead of a deploy hook (#8).

## 2026-11-25

- Phase 0 data check: official sources, freshness and licences documented (#7).
- District warnings and flood alerts arrive in about a minute instead of up to ~35 minutes (#6).
- Events not re-confirmed for 7 days stop showing as "Active emergency" (#5).
- Menu: "Bhotekoshi Flood" renamed "Floods" (#4).

## 2026-11-17

- Security fixes: sign-in limits, visitor-counter cap, code files hidden, safe links, missing-person wording (#3).

## 2026-10-24

- Hourly refresh of news and highway snapshots, followed by a deploy (#2).

## 2026-10-23

- SEO: headline in the HTML, generated sitemap, admin path out of `robots.txt` (#1).

## 2026-08-27 to 2026-10-13

- Site launched on 27 Aug 2026, the day after the flood began, and updated daily through the
  emergency: casualty figures, rescue registry, relief fund, highway status, live news, Budhi
  Gandaki flood report (61 commits by the project owner).
