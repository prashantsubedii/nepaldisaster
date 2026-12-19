# Nepal Disaster app (Android and iPhone)

A Capacitor wrapper around nepaldisaster.com. The pages are bundled inside the app, so the app opens with no signal. Live warnings, river levels, news and alerts come from the real site through `assets/native.js`.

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

- `native.js` is added as the first script on every page. It sends `/api/*`, `/lite` and `/now` to https://www.nepaldisaster.com and turns extensionless links into `.html` links.
- The Content-Security-Policy in the bundled pages also allows `https://www.nepaldisaster.com`.
- `adminprashant.html` is left out.

## Not done yet

- Push warnings (needs a Firebase project, `google-services.json` and an Apple APNs key).
- App icon and splash screen (the Capacitor defaults are still in place).
- Store listings, signing keys and privacy details for Google Play and the App Store.
