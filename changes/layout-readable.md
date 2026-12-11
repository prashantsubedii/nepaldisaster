- Easier to read, for older readers and anyone with weak eyes, in both light and dark. The site no longer forces
  dark on everyone: it now follows the phone or computer's own light or dark setting, and a choice made with the
  sun and moon button is still saved and always wins. The colours are set before the page is drawn, so it never
  flashes the wrong way. On phones, where the header has no room for that button, the menu now has a large
  "Switch to light colours" / "Switch to dark colours" button ("उज्यालो रङमा बदल्नुहोस्" / "अँध्यारो रङमा
  बदल्नुहोस्" in Nepali). No text is smaller than 14px any more (much of it was 12px, some 9 to 11px), apart from
  the names drawn on the map, the map's credit line and the "File photo" mark on small thumbnails, which are
  12px. Grey text is darker in light mode and brighter in dark mode, and card edges now show in dark mode. The
  coloured figures in the home page's live readings (green, blue, red, amber) are brighter in dark mode and the
  amber is darker in light mode, so each is easy to read on its card. Small labels and buttons such as "Nepal
  right now" and "Open live map" are in the normal text face and in sentence case instead of spaced-out
  typewriter capitals; page titles keep their bold capitals. The "Live" headline strip at the top no longer
  scrolls by itself: it is one still row the reader can swipe sideways, and every headline is still a link. In
  light mode the home page's status card is light too; it stays dark, with its amber or red edge, only while it
  shows a warning or a danger notice. tools/test_readable.js checks the text sizes, the contrast of the grey
  text and card edges in both themes, the device-following default, the still strip and the phone switch.

The web app manifest's icon paths and start page were relative to /favicon/ and so pointed at /favicon/favicon/...;
they now start with / so phones that add the site to the home screen find the icons and open the home page.

Review fixes: a few small texts the first pass missed are now 14px too (the note shown when the relief QR picture
cannot load, the source line under a news overview, the status badge on the text-only page, and the owner's stats
page; chart labels there are 12px). Red status words on dark cards use the brighter red, and red text in light
mode is a shade darker so it also reads on the grey page. The theme switch works even where the browser will not
save the choice (some private modes); it then lasts for the visit. On the home and alerts pages the colour setting
no longer waits for the map's stylesheet from another site. In light mode the status card's map outline and its
button edges are darker, and in dark mode the map outline is brighter. The footer's small print is brighter
(#9AA1AA, about 7.2:1). The headline strip's "Live" tag reads "ताजा" in Nepali. The not-found page says why it
follows the device's setting through the stylesheet only. tools/test_readable.js now also checks sizes written in
pages and scripts, capitals in every stylesheet (only the agreed headings keep them), and the contrast of every
coloured status word.

Phone-test fixes: cards built as page sections (the I'm safe forms and the Missing persons report form) no longer
show an empty band above their heading. On phones the menu now stops at the bottom of the header, which is taller
with larger text and the headline strip, so it no longer slides over the header.
