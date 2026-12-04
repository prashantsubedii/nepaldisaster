- New "I'm safe" page (`/safe`): after a disaster, a person leaves a short message (safe, safe somewhere else, or
  needs help, with an optional district and note) under their own phone number, and family anywhere look it up
  with that number. Modelled on Japan's 171 disaster message board. Only a keyed hash of the number is stored,
  messages expire after 30 days, nothing is listed or searchable, and an optional PIN limits who can read, add or
  delete. A "Write a text message" button prefills the same words in the phone's SMS app for when there is no
  data. Served by `api/signup.js` through a `/api/safe` rewrite, so the function count stays at 12. Tests in
  `tools/test_safe.js`. Linked from the home page.
