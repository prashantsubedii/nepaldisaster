# ADR-0009: News pictures come from the outlets' own feeds

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

News cards had no pictures, and showed the outlet name before the headline. The feed was Google News RSS,
whose links are redirects ("news.google.com/rss/articles/...") with no image, so a picture needs the real
article address first.

## Decision

- Read the outlets' own public RSS feeds (`lib/outlets.js`). They give the real address, the date and often a
  picture; for the rest, read the page's `og:image` from its `<head>`. Google News stays as a backfill and
  its stories show the outlet's logo in place of a picture.
- Cards read: picture, headline, then the outlet's logo and name as the citation. Stories with a picture lead
  the News page; each group is newest first.
- Logos are saved into `assets/logos/` by the hourly job, so readers never call a third party for them. A
  missing logo becomes a letter.
- Pictures load from the outlet with `referrerpolicy="no-referrer"` and `loading="lazy"`, are never copied
  to our server, and always link to the article. A picture that fails to load becomes the logo tile.
- In an emergency (a warning on the home card) the page asks for `/api/news?fast=1` (1 minute cache) and
  re-checks every minute instead of every 10.

## Rejected

- **Google's undocumented link-resolver.** It would give every Google story a picture, but it is unofficial
  and can break or be blocked without notice. A site that people rely on in an emergency should not hang on it.
- **GDELT.** Documented and carries images, but limited to one request in five seconds, and its Nepal
  results were mostly off-topic.
- **Copying pictures to our server or a proxy.** More copyright exposure, and Vercel's free plan allows 12
  functions (all used).

## Consequences

- Pictures show only for outlets we read directly (13 today). Adding an outlet is one line in `OUTLETS`.
- Hotlinking tells the outlet that a reader loaded the page. No referrer is sent. Whether to also seek
  permission from the outlets is an open question for the maintainers.
