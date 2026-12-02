# ADR-0004: Aggregate, cookie-free analytics

- **Status:** Accepted
- **Date:** 2026-08-28

## Context

The team needs to know how many people use the site and from where, but visitors in a disaster
should not be tracked, and third-party analytics scripts slow pages and share data.

## Decision

A first-party beacon (`/api/track`) sends a random browser id. The server stores only aggregate
counters: page views, a HyperLogLog of unique ids, country and Nepali city counts from Vercel's
geo headers, daily and hourly totals. No cookies, IP addresses or personal data are stored. The beacon
is limited to 20 requests a minute per IP.

## Consequences

- "Unique visitors" counts browsers, not people (see `docs/research/impact-and-evaluation.md`).
- Figures can be shared openly because they hold no personal data.
- Only the admin can read them (`/api/stats`, signed session).
