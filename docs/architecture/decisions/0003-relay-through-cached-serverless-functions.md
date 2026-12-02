# ADR-0003: Fetch sources server-side and cache them in Redis

- **Status:** Accepted
- **Date:** 2026-08-28; extended in PRs #6 and #9 (Nov 2026)

## Context

Several sources send no CORS headers, so browsers cannot read them. Government servers are slow and
must not be overloaded by every visitor. A slow source must not block the others.

## Decision

Each source is fetched by a serverless function, normalised, and cached in Upstash Redis. Cache times
run from 30 seconds for warnings to 30 minutes for fire hotspots (see `docs/reference/api.md`).
Each source is cached separately. A failing source falls back to its last good copy with its original time.

## Consequences

- Readers' browsers never call BIPAD or NSC directly; load on them is about one request a minute per source. The browser still calls three sources itself: NDRRMA's rescue registry API, Open-Meteo (forecasts) and Wikipedia (history summaries).
- District warnings now arrive in about a minute instead of up to ~35 minutes (PR #6).
- The site depends on Upstash Redis for caching, analytics and sign-in limits.
