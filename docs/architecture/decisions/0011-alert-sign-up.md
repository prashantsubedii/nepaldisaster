# ADR-0011: Flood alert sign-up by web push and Telegram

- **Status:** Proposed
- **Date:** 2026-12-04
- **Pull request:** #54

## Context

People only learn of a flood warning on this site if they open it. Many readers follow one district or
one river gauge. DHM's own warning and danger marks are already on the site through BIPAD
(`/api/warnings`, `/api/monitor`), so an alert can be raised from official thresholds alone.

## Decision

Visitors can follow up to five districts or river stations on `/get-alerts` and receive a browser push
notification, or follow the same topics through a Telegram bot. `/api/notify`, called every few minutes
by a scheduler, compares each followed topic with the official data and sends a message only when the
level rises.

- **Only official thresholds.** A district topic rises when BIPAD lists a river or rain station in that
  district above its warning or danger level in the last 3 hours. A station topic rises when that DHM
  gauge's latest reading passes its warning or danger mark. Nothing is inferred or forecast.
- **Escalation only, never "all clear".** A topic is announced when it goes from nothing to warning or
  from warning to danger. Falling back is silent. A topic must stay quiet for 3 hours before the same
  level is announced again, so a gauge bobbing around its mark does not send a stream of messages.
  A source that fails or returns nothing is skipped: its topics keep their last state and nobody is told
  anything.
- **Limits.** One message per subscriber per run (several topics are combined), at most 10 a day, and a
  55-second lock so two runs never send the same warning.
- **A waiting list, not one attempt** (added 21 December 2026). A rise is recorded as announced only after its
  followers are on a list of who still has to be told. Before, it was recorded even when sending failed or ran
  out of time, and those people were never told. The list holds subscriber ids, lasts 3 hours, and turning
  alerts off removes the id from it.
- **Least data.** A push subscription stores the browser's push endpoint, its two public keys, the topics
  and the language. A Telegram subscription stores the chat id, topics and language, never the name,
  username or phone number Telegram also sends. Nothing else, no IP. Records expire after 400 days
  without a change. Turning alerts off on the page, or `/stop` in Telegram, deletes the record.
- **No new dependencies.** Web push encryption (RFC 8291) and VAPID signing (RFC 8292) use `node:crypto`
  and are checked against the reference library's output in `tools/test_alerts.js`.

## Consequences

- The owner has to create the VAPID keys, the Telegram bot and a scheduler, and set their environment
  variables (`docs/how-to/set-up-alerts.md`). Until then the page says alerts are not switched on and the
  API stores nothing.
- Vercel Hobby runs crons only once a day, so the 5-minute schedule needs Vercel Pro, an Upstash QStash
  schedule, or the GitHub workflow (which costs Actions minutes on a private repository).
- A message is only as timely as BIPAD and the scheduler: a gauge that rises between runs is announced
  on the next run.
- iPhones get push only after the site is added to the home screen (iOS 16.4 or later). Telegram covers
  phones without that.
