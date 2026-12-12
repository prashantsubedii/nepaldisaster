# How the site is set up for search, and what to do outside the code

Written 12 Dec 2026 with the pull request that added the topic pages. Keep it current when pages or tags change.

## What Google gets from the code

- **One address per page.** Every page's canonical is `https://www.nepaldisaster.com/<page>` with no `.html`.
  Links between pages are written `alerts.html` (by `tools/frame.js` and the pages), and `cleanUrls` in `vercel.json`
  answers them with a 308 redirect to `/alerts`. Google follows that and indexes the clean address, so this is
  fine. Switching the links themselves to `/alerts` would save crawlers one hop, but many tests check the
  `.html` names, so it is a change of its own.
- **Sitemap.** `sitemap.xml` is rebuilt hourly by `tools/build_seo.js` from the `*.html` files, so a new page is
  listed automatically. Give it a `META` entry there if it should not get the default weekly/0.5.
- **Titles and descriptions.** Each page has its own `<title>` (ending `| NepalDisaster.com`) and description. Say what
  the page does today. Casualty figures in them are kept in step by `tools/refresh_seo_figures.js`.
- **Structured data.** Each page carries a JSON-LD graph: the organisation, the website, the page and its
  breadcrumb. There is no `Event` node: Google's event results are for events people attend, and a disaster marked
  as a scheduled event can be flagged as invalid markup. Don't add one back.
- **Share card.** `assets/share-card.png` (1200 × 630) is the `og:image` and `twitter:image` on every page. The
  square favicon stays the organisation logo in JSON-LD.

## Topic pages

People search for the hazard, not the site name. These pages answer those searches with the guides already on
`/prepare` (same English and Nepali text) and link into the live pages:

| Page | Searches it is for | Live part |
|---|---|---|
| `/nepal-earthquake` | "Nepal earthquake today", "earthquake in Nepal now", "भूकम्प" | Latest quakes from `/api/monitor` (`assets/quakes.js`) |
| `/nepal-emergency-numbers` | "Nepal emergency number", "Nepal police number", "ambulance number Nepal" | None; the numbers are in the HTML |
| `/nepal-flood-warning` | "Nepal flood warning", "river level Nepal", "बाढी चेतावनी" | Links to the map and warning sign-up |
| `/nepal-landslide` | "landslide Nepal", "landslide warning signs", "पहिरो" | Links to the map's landslide layer, rain and roads |
| `/district/<name>` (77) | "Kaski flood", "Sindhupalchok landslide", "is my district OK" | Written by `tools/districts.js` |

They use no new server function (the 12-function cap is unchanged). `tools/frame.js` lists them in the menu and in
the footer's "Every page" list, so every page, the 77 district pages included, links to them. `sw.js` keeps them
for offline use. New Nepali sentences on them need a check by a Nepali speaker, like the rest of `/prepare`.

## Search Console (the owner's Google sign-in)

1. Open [Google Search Console](https://search.google.com/search-console) and add a **Domain** property for
   `nepaldisaster.com`. Verify it with the DNS TXT record Google gives, added where the domain's DNS is managed
   (Vercel → Domains, if it is managed there). A Domain property covers `www`, the bare domain, `http` and `https`.
2. **Sitemaps** → submit `https://www.nepaldisaster.com/sitemap.xml`.
3. **URL inspection** → inspect `/`, `/nepal-earthquake`, `/nepal-emergency-numbers`, `/nepal-flood-warning`,
   `/nepal-landslide`, `/prepare` and `/districts`, and press **Request indexing** on each (Google limits how many
   a day; the district pages are found through the sitemap). Check that "User-declared canonical"
   and "Google-selected canonical" match.
4. Check that `https://nepaldisaster.com/` (no `www`) redirects to `https://www.nepaldisaster.com/` with a 308 or
   301 (Vercel → Domains: the bare domain should redirect to `www`). If both answer, Google sees two copies.
5. After 1 to 2 weeks: **Pages** report. "Page with redirect" for `*.html` addresses is expected, because the
   links are written that way (see above); those addresses are not meant to be indexed. Fix anything under "Not indexed" that is a real page.
6. After 3 to 4 weeks: **Performance** → Queries. Look for queries with impressions but few clicks, and improve
   that page's title and description.
7. Optional: [Bing Webmaster Tools](https://www.bing.com/webmasters) → import the site from Search Console.

## Backlinks plan

Links from trusted sites matter most for a new domain. In order of value:

1. **Official and humanitarian sources.** The data request to NDRRMA, DHM and NSC (`docs/DATA_SOURCES.md`) can also
   ask to be listed as an independent relay of their data. Ask the same of the Nepal Red Cross, NSET and DPNet
   (Disaster Preparedness Network Nepal) for their resource pages. Link `/nepal-emergency-numbers` and `/prepare`.
2. **The research paper** (`docs/research/paper-outline.md`). A published paper or preprint linking the site is a
   strong, permanent link. Add the URL to `CITATION.cff` too.
3. **University pages.** Ask the authors' universities' news or computer science pages to write up the project.
4. **Nepali and travel media before the monsoon** (May to June): pitch Onlinekhabar English, The Kathmandu Post
   and Republica on the "I'm safe" board, the lite page and flood warnings by Telegram.
5. **Trekking and travel safety.** Offer `/nepal-emergency-numbers` and `/nepal-earthquake` to trekking agencies'
   safety pages and to travel forums (Reddit r/Nepal, travel communities) when people ask what to do in an emergency.
6. **Builders' own profiles.** Each contributor links `https://www.nepaldisaster.com` from their portfolio, GitHub
   profile and LinkedIn (project section), and the GitHub repository's "Website" field points to the site.
7. **Developer write-ups.** A write-up of how the site relays official data under a 12-function cap (dev.to, a
   "Show HN") brings links and contributors.

Don't add the site to Wikipedia articles yourself (conflict of interest), and don't buy links or join link
exchanges: Google treats those as spam.
