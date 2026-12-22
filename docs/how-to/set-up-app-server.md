# Set up the phone app's server

The phone app reads `/status.json`, `/map.json` and `/people.json`. They stay empty, and answer "not ready", until a
timer calls `/api/collect`.

## Add the timer

`/api/collect` uses the same `CRON_SECRET` and Upstash store as the alert messages
([set-up-alerts.md](set-up-alerts.md)).

In Upstash, under QStash, create a schedule:

- Address: `https://www.nepaldisaster.com/api/collect`
- Every 5 minutes: `*/5 * * * *`
- Header: `Authorization: Bearer` followed by your `CRON_SECRET`

## Check it

Open `https://www.nepaldisaster.com/status.json`. It should show a list of districts, with `at` within the last
few minutes. If the timer stops, the app says "Can't check" after 30 minutes.

## Cost

Measured on 22 December 2026 against an in-memory stand-in for the store: one run uses about 11 Redis commands and
60 KB of traffic, and about 22 commands when the name lists are refreshed, every 6 hours. That is about 95,000
commands a month at one run every 5 minutes. A free plan that reaches its limit can stop the service, website
included.
