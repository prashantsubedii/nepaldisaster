# How to run the site locally

## Pages only (no live data)

Any static file server works. From the repository root:

```bash
python3 -m http.server 8000
```

Open http://localhost:8000/index.html. Calls to `/api/*` fail, so live panels show their
loading or "last heard" states. That is enough for layout, text and translation work.

## Pages and server functions

1. Install the Vercel CLI: `npm i -g vercel`.
2. Create `.env.local` (never commit it) with:

   | Variable | Used by | Purpose |
   |---|---|---|
   | `KV_REST_API_URL`, `KV_REST_API_TOKEN` | `lib/kv.js` | Upstash Redis cache and analytics |
   | `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` | `api/login.js` | Admin sign-in. Make the hash with `node scripts/hash-password.mjs` |
   | `SESSION_SECRET` | `lib/auth.js` | Signs the admin session cookie |

3. Run `vercel dev` and open the address it prints.

## Checks before a pull request

- `node tools/test_monitor.js`: parser tests for rivers, rain and earthquakes.
- `node tools/test_bs.js`: Nepali (Bikram Sambat) dates. Checks the month table against known New Year days and checked dates in 2083, and that no BS date shows outside the table.
- `node tools/test_alerts.js`: alert sign-up tests. Every outside service is faked, so nothing is sent.
- `node tools/test_once.js`: many pages asking at once. Checks that BIPAD is asked once, also while it is failing.
- `node tools/test_alerts_doc.js`: the how-alerts-work page. Checks every number it gives (hours, limits, caps) against the code.
- `node tools/test_privacy.js`: the privacy page. Checks its days and limits match what the code keeps, and that every page links to it.
- `node tools/test_open_data.js`: the open data doc. Checks every field it lists still exists in the code that builds each feed.
- `node tools/test_relay.js`: relay kit texts. Checks every SMS fits (one in English, two in Nepali) and names the level, district, time and 1234.
- `node tools/test_sharecard.js`: district share picture. Checks every level shows the district, level, reading time and address, and that long names and Nepali text stay inside the picture.
- `node tools/test_dcwarn.js`: district warnings sign-up. Checks each of the 77 districts gets the key the server uses, and that adding a district keeps the places already followed and never goes past 5.
- `node tools/test_safe.js`: "I'm safe" message board tests (phone numbers, PINs, limits), with the KV store faked.
- `node tools/test_status.js`: the data status page. Checks its limits match the rest of the site, and draws it against faked answers so a failed source never reads as working.
- `node tools/test_sources.js`: the "Official" and "News report" words in front of sources, and that the highway table (official notices mixed with news) gets neither.
- `node tools/test_travel.js`: Travel tonight. Checks every road's districts, night hours in Nepal time, and that a feed that did not answer never reads as "no warnings".
- `node tools/test_lang.js`: which language the site opens in (address, saved choice, phone's language, English), for both the full script and the early home card.
- Look at every page you changed in light and dark at 1280 px, and in light at 375 px, in English
  and Nepali (see `DESIGN_RULES.md`, "How to check a change").
