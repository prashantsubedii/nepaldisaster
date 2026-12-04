# How to keep the documentation current

Documentation is part of the change, not a follow-up. A pull request is not ready until the
documents it affects are updated in the same pull request.

| If the pull request… | Update |
|---|---|
| Changes anything a reader or maintainer would notice | A new file `changes/<branch-name>.md`: one plain sentence (not `CHANGELOG.md` itself, see `changes/README.md`) |
| Adds, removes or changes an `api/` endpoint | `docs/reference/api.md` |
| Adds a data source, or finds a source stale or changed | `docs/DATA_SOURCES.md` |
| Changes how the site looks | `DESIGN_RULES.md` if a rule changes |
| Makes or reverses a significant technical or product decision | New ADR in `docs/architecture/decisions/` |
| Changes the system's structure (new building block, new external system) | `docs/architecture/architecture.md` |
| Is a milestone worth citing (new capability, measured improvement, real-world use) | `docs/research/timeline.md` |
| Adds a contributor | `docs/research/authorship-and-ip.md` and `CITATION.cff` |

## Writing style

- Plain, short sentences. Say what it is and where it comes from.
- Dates as `2 Dec 2026` in prose and `2026-12-02` in metadata.
- Make every claim about the site checkable: link the pull request, file or source.
- Never put personal data, secrets or private analytics in the docs. The repository is public.

## Monthly

- Export analytics (see `docs/research/impact-and-evaluation.md`) and add a row to its table.
- Re-check source freshness in `docs/DATA_SOURCES.md` (and always before each monsoon).
