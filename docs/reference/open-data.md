# Open data: reading the site's live feeds

For researchers, journalists, relief groups and other apps that want the same live readings the site shows.
This page describes the feeds as they are today. They are the site's own working endpoints, not a versioned
public API: field names can change in a reviewed pull request, and that pull request updates this page.

Every engineering detail (inputs, limits, the functions behind each address) is in [api.md](api.md).
Where each reading comes from, and how fresh it is, is in [../DATA_SOURCES.md](../DATA_SOURCES.md).

## Before you use them

- **This is not an official warning service.** Every reading is republished from a government or international
  source. Anyone in danger should call 1234 (disaster hotline) or 100 (Police), and act on official warnings.
- **Credit the original source, not only this site.** Each response names it in `source`: river and rain
  stations are the Department of Hydrology and Meteorology's (DHM), republished by NDRRMA's BIPAD Portal;
  earthquakes are the National Earthquake Monitoring and Research Centre's (EMSC when it can't be reached).
- **Reuse terms are the source's, not ours.** The site's code and text are CC0 (see the README), but that does
  not cover the readings. BIPAD does not publish reuse terms; the project has asked NDRRMA (see
  `DATA_SOURCES.md`). Until it answers, check with NDRRMA before you republish its data at scale.
- **Server to server only, for now.** The feeds don't send CORS headers, so a script on another website can't
  read them from a visitor's browser. Fetching them from your own server works. Opening them to other websites
  is a separate change that needs the owners' agreement.
- **Be gentle.** The CDN keeps each answer for 15 to 60 seconds, so asking more than once a minute gets you the
  same copy. Never add `?refresh=1`: it skips the cache and waits on the government server, and only the site's
  own pages use it.

## Conventions

- Times are milliseconds since 1970 in UTC (`t`, `at`, `ts`). Nepal time is UTC+5:45.
- `status` is one of `danger`, `warning`, `normal` or `unknown`. A river's status is the stricter of DHM's own
  label and its level against the station's warning and danger marks.
- `old: true` marks a station whose last reading is more than 3 hours old. Don't show it as current.
- `/api/warnings` answers at once with its last good copy, however old, and renews it in the background. Always
  compare `at` with the time now: the site's own pages stop showing it after 2 hours.
- When a source fails, the last good copy is served with its original `at` and `stale: true`. With no copy at
  all you get empty lists and `error: "unavailable"`. An empty answer is never an all-clear.

## The feeds

### `GET /now`: the one-line answer

A few hundred bytes: the national level and the home page's headline, in English and Nepali.

| Field | Meaning |
|---|---|
| `level` | The national level the home page shows |
| `en.h`, `en.p`, `ne.h`, `ne.p` | Headline and one line under it, in each language |
| `rivers_at`, `warn_at` | When the river readings and the district alerts were fetched (0 if unavailable) |

### `GET /api/warnings`: district alerts from the last 24 hours

BIPAD's alert feed (DHM river and rain stations, Department of Roads closures), grouped by district.

| Field | Meaning |
|---|---|
| `at`, `window_hours` | When it was fetched, and how many hours of alerts it covers |
| `count`, `critical`, `alerts` | Districts with an alert, districts with a river above danger, live alert records |
| `districts[]` | `name`, `ne`, `province`, `lat`, `lng`, counts of `river`, `rain` and `road` alerts, `sev` (`danger` when any river alert, otherwise `watch`), `crit` (river alerts above the danger mark), `ts` (newest alert), `from` and `exp` (alert start and expiry), `pop` and `hh` (people and households the alert lists as affected) |
| `rivers[]`, `rain[]` (40 at most), `roads[]` (20) | One row per station or place: `station`, `place`, `district`, `basin`, `level`, `warning`, `danger`, `status` (BIPAD's own words), `steady`, `reason`, `sev`, `crit`, `ts`, `lat`, `lng` |
| `source`, `url` | The original source and its address |

### `GET /api/monitor`: every river and rain station, and recent earthquakes

Three blocks, `rivers`, `rain` and `quakes`, each with its own `at`, `source`, `items` and, when it failed,
`stale` or `error`. One failing source never blanks the others.

| Block | Each item |
|---|---|
| `rivers.items[]` | `id`, `name`, `basin`, `lat`, `lng`, `level` (metres), `warning`, `danger`, `status`, `trend` (`rising`, `falling`, `steady` or empty), `t`, `old` |
| `rain.items[]` | `id`, `name`, `lat`, `lng`, `h1`, `h3`, `h24` (mm in the last 1, 3 and 24 hours), `status`, `t`, `old` |
| `quakes.items[]` | `t`, `date`, `bs` (Nepali date), `local` (Nepal time), `lat`, `lng`, `mag`, `place`, `feel` |

### `GET /api/history?kind=river|rain&station=<id>&hours=24|72|168`: one station over time

`station` is the `id` from `/api/monitor`. Only these hour choices are accepted; anything else returns 400.

| Field | Meaning |
|---|---|
| `name`, `kind`, `station`, `hours`, `at`, `source` | What was asked for and when it was fetched |
| `points[]` | `{ t, v }`, oldest first: water level in metres every ~10 minutes, or rain in mm per hour |
| `warning`, `danger` | The station's marks (rivers only) |

### `GET /lite`: the whole situation as plain HTML

For people, not programs: a 3 to 4 KB page for weak signal. `?lang=ne` for Nepali, `?d=<district>` (for example
`?d=kaski`) for one district. Its layout can change without notice, so don't parse it.

## Example

```sh
curl -s https://www.nepaldisaster.com/api/monitor | jq '.rivers.items[] | select(.status=="danger" and (.old|not)) | {name, level, danger}'
```

## Not done yet

These need the owners' agreement first, because they change how the feeds answer or what others may do with them:

- CORS headers on the read-only feeds above, so other websites can read them from the browser
- A version in the address (for example `/api/v1/...`) and a promise not to change fields without notice
- A written answer from NDRRMA on reuse terms for BIPAD data
