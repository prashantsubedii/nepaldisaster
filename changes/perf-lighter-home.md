- Lighter home page for slow phones. The live map is off the home page (it stays on the Map page, alerts.html), so
  the home page no longer loads the map library (about 46 KB compressed) or map pictures, and the helplines card
  takes its place. On the Map page, satellite rain, fire hotspots and landslide risk zones now start switched off;
  each loads only when switched on. The site now uses the phone's own fonts instead of seven self-hosted font files
  (about 180 KB on an English page, 500 KB on a Nepali one); `DESIGN_RULES.md` says why. The status card's answer
  now shows before the big script arrives: `assets/now.js` (1 KB) asks `/now`, a few hundred bytes from the CDN,
  worked out by the same rule as the text-only page, and the full script redraws the card from its own readings.
  Together the Nepali home page goes from about 1 MB to about 310 KB before live data.
