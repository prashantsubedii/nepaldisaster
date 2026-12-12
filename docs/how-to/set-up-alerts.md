# Set up flood alerts

Alert sign-up (`/get-alerts`, ADR-0011) is built but switched off until these keys exist. Each step is
for the project owner. Never commit a key; put each one in Vercel → Project → Settings → Environment
Variables (Production and Preview), then redeploy.

How the alerts behave once they're on (levels, timing, limits) is in [../how-alerts-work.md](../how-alerts-work.md).

## 1. Storage

Alerts use the Upstash Redis store the site already has (`KV_REST_API_URL`, `KV_REST_API_TOKEN`).
Nothing new to create.

## 2. Browser push (VAPID keys)

```
node scripts/make-vapid-keys.mjs
```

It prints two lines. Add them, plus a contact address push services can reach:

| Variable | Value |
|---|---|
| `VAPID_PUBLIC_KEY` | First printed line |
| `VAPID_PRIVATE_KEY` | Second printed line. Secret |
| `VAPID_SUBJECT` | `mailto:` and an address you read, or `https://www.nepaldisaster.com` |

Keep the same pair for good: changing it drops every browser that already signed up.

## 3. Telegram bot

1. In Telegram, open @BotFather, send `/newbot`, and pick a name and a username ending in `bot`.
   BotFather replies with a token.
2. Optional: `/setcommands` with
   `safe - Leave a verified I'm safe message`, `district - Follow a district`, `river - Follow a river station`, `list - What you follow`,
   `remove - Stop one`, `stop - Stop all and delete`, `nepali - नेपाली`, `english - English`.
3. Add the variables:

   | Variable | Value |
   |---|---|
   | `TELEGRAM_BOT_TOKEN` | The token from BotFather. Secret |
   | `TELEGRAM_BOT_USERNAME` | The bot's username, without `@` |
   | `TELEGRAM_WEBHOOK_SECRET` | Any long random string (letters, digits, `_`, `-`). Secret |

4. After the deploy, point the bot at the site once (fill in your token and secret):

   ```
   curl -s "https://api.telegram.org/bot<TOKEN>/setWebhook" \
     --data-urlencode "url=https://www.nepaldisaster.com/api/telegram" \
     --data-urlencode "secret_token=<TELEGRAM_WEBHOOK_SECRET>" \
     --data-urlencode 'allowed_updates=["message"]'
   ```

## 4. The sender, every 5 minutes

Add `CRON_SECRET`: any long random string. `/api/notify` refuses any call without
`Authorization: Bearer <CRON_SECRET>`. Then pick one scheduler:

- **Vercel Cron (Pro plan).** Add to `vercel.json`:
  `"crons": [{ "path": "/api/notify", "schedule": "*/5 * * * *" }]`. Vercel sends the secret itself.
- **Upstash QStash (free tier).** Create a schedule for `https://www.nepaldisaster.com/api/notify`,
  cron `*/5 * * * *`, with the header `Authorization: Bearer <CRON_SECRET>`.
- **GitHub Actions.** Add repository secrets `CRON_SECRET` and, if needed, `SITE_URL`, then uncomment
  the `schedule` in `.github/workflows/alerts.yml`. Every 5 minutes is about 8,600 minutes a month,
  which goes past the free private-repository allowance.

## 5. Check it without sending anything

```
curl -s -H "Authorization: Bearer <CRON_SECRET>" "https://www.nepaldisaster.com/api/notify?dry=1"
```

`dry=1` reads the sources and lists the messages it would send (`would`), without sending or changing
any state. The GitHub workflow can also be run by hand with "dry" ticked.

## Turning it off

Remove the scheduler. To also hide sign-up, remove `VAPID_PUBLIC_KEY` and `TELEGRAM_BOT_USERNAME`; the
page then says alerts are not switched on.
