# ADR-0005: Status is shown by a word and a shape, never colour alone

- **Status:** Accepted
- **Date:** 2026-11-30 (PR #13)

## Context

About 1 in 12 men has some form of colour blindness, and printed or low-quality screens lose colour.
Map markers and badges used colour as the only signal.

## Decision

Every status has a word ("Closed", "Warning") and a distinct shape on the map as well as a colour.
Text meets 4.5:1 contrast in light and dark modes.

## Consequences

- New statuses need a word, a shape and a colour, in English and Nepali.
- Enforced by `DESIGN_RULES.md`.
