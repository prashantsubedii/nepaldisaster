// Run: node tools/check_functions.js — fails if api/ would build more than 12 functions.
// The Vercel Hobby plan stops the whole deployment (production included) past 12. To add an
// endpoint, put its handler in lib/ and route it through an existing function with a rewrite
// in vercel.json, as api/signup.js does for /api/subscribe, /api/telegram and /api/notify.
const fs = require('fs');
const path = require('path');
const LIMIT = 12;
const dir = path.join(__dirname, '..', 'api');
const fns = fs.readdirSync(dir).filter(f => /\.(js|mjs|cjs|ts)$/.test(f) && !f.startsWith('_'));
if (fns.length > LIMIT) {
  console.error(`api/ has ${fns.length} functions; the Hobby plan builds at most ${LIMIT}: ${fns.join(', ')}`);
  process.exit(1);
}
console.log(`functions: ${fns.length} of ${LIMIT}`);
