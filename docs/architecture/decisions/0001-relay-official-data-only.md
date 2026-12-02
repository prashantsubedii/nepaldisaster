# ADR-0001: Relay official data only, always labelled with its age

- **Status:** Accepted
- **Date:** 2026-11-25 (written down in the Phase 0 data check, PR #7; practised since launch)

## Context

During a disaster, wrong or out-of-date information can send people toward danger. A volunteer
site has no authority to issue warnings. Official sources sometimes stop updating without notice.

## Decision

The site shows only data published by official bodies (DHM, NDRRMA, NSC, Nepal Police, the Office
of the Prime Minister) and recognised international services (GDACS, NASA). Every figure names its
source and shows its age. When a source stops answering, the site keeps its last good data, labelled
"last heard from … ago". It never falls back to "all clear".

## Consequences

- The site cannot fill gaps with its own estimates or public reports.
- Events no source has re-confirmed for 7 days stop showing as active (PR #5).
- Written permission to reuse BIPAD data is needed (see `docs/DATA_SOURCES.md`).
