'use strict';
/* /api/subscribe, /api/telegram, /api/notify, /api/safe, /api/collect and the app's three files all run in this one function.

   Why: the Vercel Hobby plan builds at most 12 functions (files in api/), and the
   site already had 12. vercel.json rewrites each public address here with ?fn=,
   so the addresses, and everything that calls them, stay the same. The handlers
   live in lib/alerts/ (lib/ is never served as files). */

const handlers = {
  subscribe: require('../lib/alerts/subscribe'),
  telegram: require('../lib/alerts/telegram'),
  notify: require('../lib/alerts/notify'),
  safe: require('../lib/safe'),
  collect: require('../lib/status/serve').collect,
  feed: require('../lib/status/serve').feed
};

module.exports = (req, res) => {
  const fn = req.query && req.query.fn;
  const handler = Object.prototype.hasOwnProperty.call(handlers, fn) ? handlers[fn] : null;
  if (!handler) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).json({ error: 'not found' });
  }
  return handler(req, res);
};
