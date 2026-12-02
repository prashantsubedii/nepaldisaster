# ADR-0002: Static pages plus serverless functions on Vercel

- **Status:** Accepted
- **Date:** 2026-08-27 (launch)

## Context

The site had to go live within a day of the flood, run at no cost, and load fast on phones over
weak mobile connections.

## Decision

Pages are plain HTML with one stylesheet (`assets/style.css`) and one main script
(`assets/app.js`), with no front-end framework or build step. Anything that needs a server is a small
Vercel serverless function in `api/`.

## Consequences

- First paint needs no server code and no framework download.
- `app.js` and `style.css` are large single files. The stylesheet is documented in ordered parts
  with a table of contents (PR #18).
- On Vercel's Hobby plan, deploys run from GitHub Actions with the owner's token (`scripts/deploy.sh`, PR #8).
