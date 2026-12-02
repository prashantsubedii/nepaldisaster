# ADR-0006: Binding design rules in DESIGN_RULES.md

- **Status:** Accepted
- **Date:** 2026-11-30 (PR #17)

## Context

The look had grown through many quick changes: mixed type sizes, decorative motion, stripes, shadows
and capitals. This made the site look generated rather than designed, and made changes risky.

## Decision

`DESIGN_RULES.md` at the repository root lists what is never allowed and what is always required:
tokens, one type scale, motion limits, contrast. Every visual change follows it. To break a rule, change
the rule first and say why in the pull request.

## Consequences

- Clean-up PRs #17–#21 brought the site in line, each checked with computed-style comparisons.
- Reviewers have a written standard to check against.
