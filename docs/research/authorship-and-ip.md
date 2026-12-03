# Authorship and intellectual property

*A factual record of who built what and what the project owns, to support the
research paper and any later decision on protection. This is not legal advice. Before
choosing a licence or filing anything, ask the university's technology transfer or
research office.*

## 1. Record of authorship

The git history of [prashantsubedii/nepaldisaster](https://github.com/prashantsubedii/nepaldisaster)
is a dated, public record of every change and its author. Keep it intact: no history rewrites
or force-pushes to `main`.

Contributions are recorded with the **CRediT** taxonomy (Contributor Roles Taxonomy, ANSI/NISO
Z39.104-2022), which many journals use for author contribution statements. Confirm each row with
the person before it goes into a paper.

| Person | CRediT roles | Evidence |
|---|---|---|
| Prashant Subedi | Conceptualization; Software; Data curation; Project administration | Repository owner; first commit 27 Aug 2026; 61 commits, 27 Aug – 13 Oct 2026 |
| Ashish Gaire | Software; Methodology; Validation; Visualization; Writing (documentation) | PRs #1–#20 (23 Oct – 2 Dec 2026) |
| Ayush Gaire | Investigation (research); Validation (testing, bug finding); Writing – review & editing (documentation) | Confirmed by the team, 2 Dec 2026; listed on the About page |

Other contributors and advisors are added here when they contribute.

## 2. What the project owns

- **Source code, page text, design and documentation** written by the team. Copyright arises
  automatically when the work is created; no registration is needed.
- **The name and domain** `nepaldisaster.com`.
- **Compiled presentation** of official data: the selection, checking rules and layout.
  The underlying data belongs to its publishers (see section 4).

## 3. Licence status (decision needed)

There is **no LICENSE file**, so GitHub shows the repository as unlicensed. But since
28 Aug 2026 the README has said: *"Public Domain / Creative Commons Zero (CC0): Free to use,
modify, and redistribute for civic disaster information services."*

This needs a clear decision before any IP protection is discussed:

- **CC0 gives up copyright as far as the law allows, for anyone and for any purpose.** The
  added words "for civic disaster information services" read like a limit, which CC0 does not
  allow. So the current statement is ambiguous.
- **CC0 cannot be withdrawn** for copies people already obtained under it. Changing the licence
  now would apply to new work from that date.
- **A licence decision belongs to the copyright holders**, which means everyone who wrote the
  code (section 1), not one person alone.

| Option | Effect |
|---|---|
| Confirm CC0 | Add a `LICENSE` file with the CC0 text and drop the purpose wording. Maximum reuse, no protection |
| Switch future work to an open licence with credit (MIT or Apache-2.0) | Others may reuse, but must credit the project. Apache-2.0 also covers patents |
| Switch future work to all rights reserved | Reuse needs permission. Keeps options open for protection or commercial use |
| Separate licences | For example, code under one licence and documentation under CC BY 4.0 |

Ask the university's technology transfer or research office before choosing. Record the
decision as an ADR in [../architecture/decisions/](../architecture/decisions/).

## 4. Third-party material and its terms

| Material | Owner | Terms | Where credited |
|---|---|---|---|
| Leaflet 1.9.4 (map library) | Leaflet contributors | BSD-2-Clause | Licence header in the library file (loaded from unpkg) |
| Base map terrain tiles | Esri | Esri terms of use | Map attribution |
| Landslide susceptibility layer | Kincey et al. (2023) | CC BY 4.0 | `assets/geo/LICENSE-landslide.txt`, map legend |
| Nepal border (Survey Department 2020 map) | nepal-geojson, Aashish Manandhar | MIT | `assets/geo/LICENSE-nepal-geojson.txt`, map attribution |
| River, rain and alert data | DHM / NDRRMA via BIPAD | Not published. Permission still to be confirmed (see DATA_SOURCES.md) | Source line on each panel |
| Earthquakes | National Seismological Centre | Not published | Source line |
| Satellite rain (GPM IMERG), fire hotspots (FIRMS) | NASA | NASA open data policy | Map attribution and layer note |
| Icons: navigation and buttons | Lucide contributors | ISC | Inline in each page |
| Icons: GitHub, LinkedIn, X | Simple Icons contributors | CC0 1.0 | Inline in `about-developer.html` |
| Fonts (Anek, IBM Plex) | Their foundries | SIL Open Font License 1.1 | Self-hosted in `assets/fonts` |

The open item that matters most for government adoption is written permission to reuse BIPAD data.
It is the first request in DATA_SOURCES.md.
