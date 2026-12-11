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

New icon. The red shield with an exclamation mark is replaced by "ND" in white on the site's red, the idea from
the logo sheet, drawn again as one simple shape with no font: the header and footer mark, the browser tab icon
and the home-screen and sharing icons. The big sizes (96px and up) add two short signal lines; the tab-size icons
leave them out so the letters stay sharp. The icon links carry ?v=20261211 so browsers fetch the new one. The
web app manifest's icon paths and start page were relative to /favicon/ and pointed at /favicon/favicon/...;
they now start with / so phones that add the site to the home screen find the icons and open the home page.
