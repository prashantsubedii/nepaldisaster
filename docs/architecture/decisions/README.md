# Architecture decision records

Each file records one significant decision: its context, the decision, and its
consequences. Records are numbered and never rewritten. To change a decision, add a new
record and mark the old one *Superseded by ADR-NNNN*.

Records 0001–0006 were written on 2 Dec 2026 to document decisions already visible in
the code and history. Their dates are when each decision took effect.

| ADR | Decision | Status |
|---|---|---|
| [0001](0001-relay-official-data-only.md) | Relay official data only, always labelled with its age | Accepted |
| [0002](0002-static-site-with-serverless-functions.md) | Static pages plus serverless functions on Vercel | Accepted |
| [0003](0003-relay-through-cached-serverless-functions.md) | Fetch sources server-side and cache them in Redis | Accepted |
| [0004](0004-privacy-first-analytics.md) | Aggregate, cookie-free analytics | Accepted |
| [0005](0005-meaning-never-by-colour-alone.md) | Status is shown by a word and a shape, never colour alone | Accepted |
| [0006](0006-written-design-rules.md) | Binding design rules in DESIGN_RULES.md | Accepted |
| [0007](0007-one-bar-navigation-and-phone-tab-bar.md) | One navigation bar, and a bottom tab bar on phones | Accepted |
| [0008](0008-official-notices-and-reviewed-english.md) | Official notices read automatically; reviewed English, never machine translation | Accepted |
| [0009](0009-news-pictures-from-outlet-feeds.md) | News pictures come from the outlets' own feeds | Accepted |

New records use [template.md](template.md).
