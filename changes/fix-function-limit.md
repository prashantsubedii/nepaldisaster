- The site deploys again. Alert sign-up took it to 15 server functions, and the free Vercel plan allows 12, so
  every deploy failed. The three alert paths (`/api/subscribe`, `/api/telegram`, `/api/notify`) now share one
  function, and `/api/logout` is answered by the login function. Addresses are unchanged. A test now fails if
  `api/` grows past 12 functions.
