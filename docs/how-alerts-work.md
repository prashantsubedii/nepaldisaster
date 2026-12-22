# How alerts work on NepalDisaster.com

For anyone checking the site's warnings: government offices, relief partners and technical reviewers.
Every rule below is in the code, and the file is named so it can be checked. `tools/test_alerts_doc.js`
fails if a number on this page stops matching the code.

## In short

The site does not decide when there is danger. It republishes the warning and danger levels that the
Department of Hydrology and Meteorology (DHM) sets for its own stations, as NDRRMA's BIPAD Portal
publishes them. People see those levels on the site, and can sign up to be told by browser notification
or Telegram when a district or river station they follow rises to warning or danger. It never sends an
"all clear", and when a source is down it says so instead of guessing.

This is not an official warning service. Every message and page tells people to call 1234 (disaster
hotline) or Police on 100.

## Where a warning level comes from

There are three levels: nothing, **warning** and **danger**. Only official thresholds raise them
(ADR-0001, ADR-0011, `lib/alertrules.js`).

| What people follow | It is at warning or danger when | Read from |
|---|---|---|
| A river station | DHM's latest reading for that gauge is at or above the station's own warning or danger mark, or DHM's own label says so (whichever is stricter) | BIPAD river stations, `lib/monitor.js` |
| A district | BIPAD has published a river or rain alert from a DHM station in that district in the last 3 hours. A river reading at or above its danger mark, or a status of "above danger", makes it danger | BIPAD alert feed, `lib/alertrules.js` |

Road closures from the Department of Roads are shown on the site but never raise a flood level. A station
reading older than 3 hours counts as unknown, never as normal.

## How people see it

1. **On the site.** The home page, the 77 district pages and the alert map read `/api/warnings` and
   `/api/monitor`. While a page is open it checks again every minute, and at once when the reader comes
   back to the tab. The server keeps each source for 30 to 60 seconds, and when many readers ask at once
   only one request goes to BIPAD while the others wait for its answer (`lib/once.js`).
2. **By sign-up.** On `/get-alerts`, or through the Telegram bot, a person follows up to 5 districts or
   river stations. `/api/notify` checks every followed topic against the same official data and sends a
   message when one rises (`lib/alerts/notify.js`).

## How fast

The delay is a chain. Each link is listed with what the site controls and what it doesn't.

| Step | Typical time | Who controls it |
|---|---|---|
| DHM gauge reading reaches BIPAD | Readings every ~10 min; the newest is usually ~15 min old (checked 26 Nov 2026, `DATA_SOURCES.md`) | DHM and NDRRMA |
| BIPAD to this site | Asked again at most every 30 seconds (alerts) or every minute (stations); river readings for sign-up alerts are reused only if under 6 minutes old | This site |
| Site to an open page | Within a minute while the page is in view | This site |
| Site to a signed-up phone | The next run of `/api/notify`, which is meant to run every 5 minutes | This site, once a scheduler is set |
| Push or Telegram to the phone | Usually seconds. Danger is sent as high-priority push | Google, Apple, Mozilla or Telegram |

So a signed-up phone should hear of a new warning within about 5 minutes of BIPAD publishing it, plus
the time DHM's reading took to reach BIPAD. That is a design figure, not a measured one.

**Check before relying on it:** the 5-minute schedule is not in this repository. It is set in Vercel Cron,
Upstash QStash or GitHub Actions (`docs/how-to/set-up-alerts.md`), and the GitHub workflow ships switched
off. The owners should confirm which scheduler is running before quoting a delivery time.

## When a message is sent, and when it isn't

- **Only when the level rises:** nothing to warning, or warning to danger. Falling back is silent.
- **No repeats from a bobbing gauge:** a topic has to stay below a level for 3 hours before that level can be
  announced again.
- **One message per person per run.** Several topics rising together are combined, danger first.
- **At most 10 messages a day per person.**
- **No double sends:** a 55-second lock stops two runs from sending the same warning twice.
- **Nobody is skipped.** Everyone who follows a risen topic goes on a waiting list before anything is sent,
  and comes off when the push service or Telegram accepts their message. If a send fails or a run is out of
  time (45 seconds), the next run tries the rest again, for up to 3 hours and only while the level is still up.
  Danger goes out before warning. A push service accepting a message doesn't prove the phone showed it.
- **A failed source is skipped.** If BIPAD doesn't answer or sends nothing, its topics keep their last
  state and nobody is told anything, least of all that things are fine.

## What a message says

The first line is the one thing to do, so it shows on a locked phone. Then the station, the reading
against its mark, the source and the Nepal time, then 1234 and 100. In English or Nepali, as the person
chose. A river danger message reads like:

> **Flood danger: Sindhuli**
> Move to higher ground now, away from rivers. [Station] is above its danger level: 5.6 m (danger mark 5.4 m).
> DHM via BIPAD, 14:20 NPT. Disaster hotline 1234, Police 100.

(The figures and time in that example are made up. The wording is from `lib/alertrules.js`.) A tap opens that district's card on the home page, or the map at that station.

## When a source is down

- The site keeps the last good copy of each source for a week and shows it with its age, never as current.
- Past each feed's limit (rivers 3 hours, rain 6 hours, earthquakes 24 hours, district alerts 2 hours)
  the page stops showing the readings and says it can't confirm.
- One source failing never blanks the others. If the Nepal earthquake centre can't be read, the list
  comes from EMSC instead, and says so.
- The Data status page (`/status`, added in #105) shows when each source last answered.

## What it does not do

- It doesn't forecast, and it doesn't set thresholds of its own.
- It doesn't send earthquake, landslide or road alerts. Sign-up covers river and rain warnings only.
- It doesn't send SMS. When a district card shows a warning, its "Pass it on" part gives a text message,
  a radio script and a notice for people to send or put up themselves.
- It doesn't replace DHM, NDRRMA or local authorities' own warnings.

## How to check it

- **Tests:** `node tools/test_alerts.js` runs the rules on saved BIPAD samples with every outside service
  faked, and checks the push encryption against the reference library's output.
- **A dry run on the live site:** `/api/notify?dry=1` with the owner's secret reads the real sources and
  lists the messages it would send, without sending anything or changing any state.
- **The rules:** ADR-0011 (`docs/architecture/decisions/0011-alert-sign-up.md`) explains each choice.

## Where it lives

| File | What it does |
|---|---|
| `lib/alertrules.js` | Levels, when to send, and the message text |
| `lib/alerts/notify.js` | One run of the sender: lock, read sources, decide, send, tidy up |
| `lib/alerts/subscribe.js`, `lib/subs.js` | Sign-up and what is stored (see the privacy page) |
| `lib/webpush.js`, `lib/telegram.js` | Delivery |
| `lib/once.js` | One request at a time to each source |
| `assets/warn-normalize.js` | Reads BIPAD's alert feed, shared by the server and the browser |
| `lib/monitor.js` | Reads DHM river and rain stations |
