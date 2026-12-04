'use strict';
/* One serverless function for the three alert endpoints, because the Vercel
   Hobby plan allows 12 functions per deployment. To fit, /api/logout now shares
   api/login.js, so the site still has 12.
   vercel.json rewrites the public paths here:
     /api/subscribe → lib/alert-subscribe.js  (browser push sign-up)
     /api/telegram  → lib/alert-telegram.js   (Telegram bot webhook)
     /api/notify    → lib/alert-notify.js     (the sender, called by a scheduler)
   Each handler does its own checks (same-site, webhook secret, CRON_SECRET). */

const ROUTES = {
  subscribe: require('../lib/alert-subscribe'),
  telegram: require('../lib/alert-telegram'),
  notify: require('../lib/alert-notify')
};

module.exports = (req, res) => {
  const fn = req.query && req.query.fn;
  const handler = Object.prototype.hasOwnProperty.call(ROUTES, fn) ? ROUTES[fn] : null;
  if (!handler) { res.status(404).json({ error: 'not found' }); return; }
  return handler(req, res);
};
