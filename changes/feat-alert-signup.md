- Flood alert sign-up (`/get-alerts`), switched off until the owner adds its keys
  (`docs/how-to/set-up-alerts.md`). Visitors follow up to five districts or DHM river stations and get a
  browser notification, or follow them through a Telegram bot. A message goes out only when an official
  DHM warning or danger level is passed (BIPAD), only when the level rises, never as an "all clear", at
  most once per run and 10 times a day per subscriber. Only the push endpoint or Telegram chat id, the
  topics and the language are stored; turning alerts off deletes them.
