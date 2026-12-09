- Search: four topic pages for what people search in an emergency: `/nepal-earthquake` (latest quakes from the
  Nepal centre, what to do, past quakes), `/nepal-emergency-numbers`, `/nepal-flood-warning` and `/nepal-landslide`,
  built from the `/prepare` guides and linked from a new "By disaster" footer column and the sitemap. Links between
  pages now use the clean address Google indexes (`/alerts`, not `alerts.html`, which redirected). The home headline
  ships a real description before the live feeds load, every page has a 1200 × 630 share card, and the 2026 flood
  `Event` markup (not a valid event for Google) is gone. `tools/serve.py` serves clean URLs locally.
  `docs/how-to/search-and-seo.md` has the Search Console steps and a backlinks plan.
