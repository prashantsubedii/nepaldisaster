# New ND logo

- The site now uses the ND logo with two signal lines, white on one fixed red, the site crimson (#C8102E), redrawn as clean shapes from Ashish's sketch.
- Home-screen and large icons (96px and up) show the signal lines. Browser-tab icons and the header and footer mark leave them out, because they blur at that size.
- The header and footer mark is the same drawing as the tab icon and stays red in light and dark mode.
- iPhones get a 180px home-screen icon with square corners (the phone rounds them itself). Android gets a "maskable" icon with the letters inside its safe area.
- Notification badges use a letters-only icon, since Android shows badges as a single-colour outline.
- The offline cache version moves to nd-v2 so phones fetch the new icons instead of keeping the old shield.
- favicon/logo.svg holds the full logo for anyone who needs it at large size.
- The app manifest's icon paths and start page were relative to /favicon/, so they pointed at /favicon/favicon/… and /favicon/. They now point at the right files and the home page.
