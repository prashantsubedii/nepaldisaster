# Nepal Disaster app (Android and iPhone)

A Capacitor app for nepaldisaster.com with its own dark emergency design (`src/`): one big status word for your district over a live Nepal map, a red hotline button that is always there, and Now, Alerts, Help and More tabs. The site's pages are bundled too, so detail pages (I'm safe, missing people, floods) open with no signal. Live warnings come from the real site through `native.js`.

This is **not** an official government app. Do not publish it under NDRRMA's name or logo without their written permission.

## Build

```bash
cd app
npm install
npm run sync          # copies the site into www/ and updates android/ and ios/
npx cap open android  # needs Android Studio
npx cap open ios      # needs Xcode (macOS)
```

`npm run build:www` only rebuilds `www/`. The website itself is not changed by the app build.

## What the bundle changes

- The app's own screens are in `src/` and become `index.html`; the site's home page is kept as `home.html`.
- `native.js` is added as the first script on every site page. It sends `/api/*`, `/lite` and `/now` to https://www.nepaldisaster.com and turns extensionless links into `.html` links.
- The Content-Security-Policy in the bundled pages also allows `https://www.nepaldisaster.com`.
- `adminprashant.html` is left out.

## Not done yet

- Push warnings (needs a Firebase project, `google-services.json` and an Apple APNs key).
- App icon and splash screen (the Capacitor defaults are still in place).
- Store listings, signing keys and privacy details for Google Play and the App Store.
