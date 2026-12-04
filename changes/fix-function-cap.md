- The site deploys again. Alert sign-up added three server functions, which took the site to 15 where Vercel's free
  plan builds at most 12, so every deployment after it failed and the live site stayed on the version before it.
  `/api/subscribe`, `/api/telegram` and `/api/notify` now run in one function and `/api/logout` in the sign-in one,
  at the same addresses. `node tools/check_functions.js` stops a pull request from going over 12 again.
