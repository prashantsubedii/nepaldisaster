- I'm safe messages now show whether they are verified. Messages left on the website say "not verified", because
  the site can't tell who owns a number. A message sent through the Telegram bot (`/safe`, then "Share my phone
  number") is verified, because Telegram shares only the sender's own number. Proving the number also removes a
  PIN someone else set from the website, so nobody can lock a family out by posting first. The owner can set or
  remove a PIN (`/safe_pin`), add a note (`/note`) and delete everything (`/safe_clear`) from Telegram. Needs the
  Telegram bot keys that alerts already use; until they are set, the page simply doesn't offer Telegram.
