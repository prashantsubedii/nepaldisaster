# NepalDisaster.com documentation

This folder is the project's single written record: what the site is, how it works,
why it was built this way, where its data comes from, and what it has achieved. It
is kept next to the code so that every change to the site and every change to this
record go through the same reviewed, dated pull request.

## How it is organised

The layout follows three conventions that established projects use:

- **[Diátaxis](https://diataxis.fr/)** (used by Canonical/Ubuntu, Cloudflare and Gatsby)
  separates documentation by what the reader needs: *reference* to look things up,
  *how-to guides* to do a task, and *explanation* to understand why.
- **[arc42](https://arc42.org/overview)**, the most widely used open template for software
  architecture, structures the architecture description.
- **Architecture decision records (ADRs)**, short numbered notes in the style of
  Michael Nygard, record each significant decision with its context and consequences.
  They are never rewritten. A changed decision gets a new record that supersedes the old one.

| Folder / file | Type | What it holds |
|---|---|---|
| [research/](research/) | Explanation | The record for the research paper: overview, timeline, methods, impact, authorship and IP, paper outline |
| [architecture/architecture.md](architecture/architecture.md) | Explanation | The system, described with the arc42 sections |
| [architecture/decisions/](architecture/decisions/) | Explanation | Architecture decision records (ADRs) |
| [how-alerts-work.md](how-alerts-work.md) | Explanation | For reviewers: where warning levels come from, how fast alerts go out, what happens when a source is down |
| [reference/api.md](reference/api.md) | Reference | Every server endpoint: input, output, sources, limits |
| [reference/open-data.md](reference/open-data.md) | Reference | The live feeds for outside readers: fields, fair use, credit and reuse terms |
| [DATA_SOURCES.md](DATA_SOURCES.md) | Reference | Official data sources, freshness and licences |
| [how-to/](how-to/) | How-to | Running the site locally, releasing, search and Search Console, keeping these docs current |
| [../DESIGN_RULES.md](../DESIGN_RULES.md) | Reference | Binding visual design rules |
| [../CHANGELOG.md](../CHANGELOG.md) | Reference | Every release, newest first |
| [../CITATION.cff](../CITATION.cff) | Reference | How to cite the project (GitHub shows a "Cite this repository" button) |

## Rule for every change

A pull request that changes what the site does also updates, in the same pull request:

1. A changelog entry: a new file `changes/<branch-name>.md` holding one plain line (see [../changes/README.md](../changes/README.md)). Don't edit `CHANGELOG.md` in the pull request.
2. The reference page it affects (`reference/api.md`, `DATA_SOURCES.md`, `DESIGN_RULES.md`).
3. A new ADR in `architecture/decisions/` if it makes or reverses a significant decision.
4. `research/timeline.md` if it is a milestone worth citing in the paper.

See [how-to/keep-docs-current.md](how-to/keep-docs-current.md).
