- Lite page at /lite (Nepali at /lite?lang=ne) for weak signal and old phones. The whole situation on one plain page:
  the same status as the home card, rivers above warning, district alerts, road notices, heavy rain, earthquakes of
  the last 3 days, the newest NDRRMA notices and the helplines as tap-to-call links. It is built on the server, so it
  needs no scripts, fonts, pictures or map: about 4 to 5 KB, 2 KB compressed, against about 240 KB compressed for
  the home page's own HTML, script and styles, before the map library, fonts and map pictures. Same rules as the full site: every figure shows its age, a source that
  cannot be reached says so and is never read as "all clear", and the offline copy kept by the service worker never
  includes it. Linked from the home page footer, and shown to phones that cannot run the full site's scripts.
  `node tools/test_lite.js` checks it. Nepali wording needs a Nepali speaker's check.
