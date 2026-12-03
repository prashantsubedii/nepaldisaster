# Research paper outline

*A working outline for a paper on NepalDisaster.com, in the standard IMRaD form
(Introduction, Methods, Results, and Discussion). Each section points to the document
that holds its evidence. To be refined with the faculty advisor.*

## Working title

Relaying official hazard data during a disaster: design and early use of NepalDisaster.com in
the 2026 Nepal floods

## Candidate research questions

1. Can a small volunteer team stand up a usable, bilingual emergency information service within
   a day of a disaster, using only public official data?
2. How fresh and how complete are Nepal's public hazard data feeds during an emergency, and
   what does a relay have to do to present them honestly?
3. How did people use the site over the course of the 2026 floods?

## Structure

| Section | Content | Evidence |
|---|---|---|
| Abstract | Problem, what was built, reach, main lesson | Written last |
| 1. Introduction | 2026 floods; information scattered across agencies and languages; aim of the work | [project-overview.md](project-overview.md) |
| 2. Related work | Disaster information portals (BIPAD, GDACS, ReliefWeb); crisis informatics; data responsibility in humanitarian work | To be collected (see below) |
| 3. Methods | Sources, checks, presentation, privacy | [methods.md](methods.md), [../DATA_SOURCES.md](../DATA_SOURCES.md) |
| 4. System | Architecture, constraints, key decisions | [../architecture/architecture.md](../architecture/architecture.md), [ADRs](../architecture/decisions/) |
| 5. Results | Reach over time against event dates; data freshness found; latency improvements | [impact-and-evaluation.md](impact-and-evaluation.md), [timeline.md](timeline.md) |
| 6. Discussion | What worked; limits of analytics; dependence on unpublished data permissions; what governments could adopt | All of the above |
| 7. Conclusion and future work | Mobile app, official recognition, ward-level pages, CAP feeds | [project-overview.md](project-overview.md) |
| Author contributions | CRediT statement | [authorship-and-ip.md](authorship-and-ip.md) |
| Data and code availability | Repository link and citation | [../../CITATION.cff](../../CITATION.cff) |

## Related work to collect

Find and read before writing section 2. Add each item with a full citation once it is verified.

- Literature on crisis informatics and information needs during disasters.
- Evaluations of national disaster portals, BIPAD Nepal in particular.
- The OCHA Data Responsibility Guidelines (2025) and the IASC Operational Guidance on Data
  Responsibility in Humanitarian Action (2023).
- Kincey et al. (2023), source of the landslide layer.
- Studies of the 2015 Gorkha earthquake information response, for comparison.

## Open items before drafting

- [ ] Export analytics and confirm the reach figure with its date range.
- [ ] Confirm the author list and CRediT roles with each person (Ayush's roles confirmed 2 Dec 2026).
- [ ] Decide the licence (see [authorship-and-ip.md](authorship-and-ip.md)).
- [ ] Collect dated screenshots or archive copies from each event.
- [ ] Check whether any ethics approval is needed for using the analytics data (ask the advisor).
