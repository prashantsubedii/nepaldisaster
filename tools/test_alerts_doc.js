// Run: node tools/test_alerts_doc.js
// docs/how-alerts-work.md is written for people checking the site's warnings. These checks tie each number it
// gives to the constant in the code, so the page fails here instead of quietly going wrong when one changes.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; } catch (e) { console.error('FAIL ' + name + '\n  ' + e.message); process.exitCode = 1; }
};

const doc = read('docs/how-alerts-work.md').replace(/\s+/g, ' ');
const val = (src, re) => { const m = src.match(re); assert.ok(m, 'constant not found: ' + re); return eval(m[1]); };
const H = 3600 * 1000;

test('district alerts count for 3 hours, and a level must stay down 3 hours before it is announced again', () => {
  const rules = read('lib/alertrules.js');
  assert.strictEqual(val(rules, /const FRESH_MS = ([\d* ]+);/) / H, 3);
  assert.strictEqual(val(rules, /const RESET_MS = ([\d* ]+);/) / H, 3);
  assert.ok(doc.includes('in that district in the last 3 hours'));
  assert.ok(doc.includes('stay below a level for 3 hours'));
});

test('the sender\'s limits: 10 a day, a 55-second lock, river readings reused under 6 minutes', () => {
  const n = read('lib/alerts/notify.js');
  assert.strictEqual(val(n, /const DAILY_CAP = (\d+);/), 10);
  assert.ok(/'SET', LOCK, String\(now\), 'NX', 'EX', '55'/.test(n), 'lock seconds changed');
  assert.strictEqual(val(n, /const RIVER_FRESH = ([\d* ]+);/) / 60000, 6);
  assert.ok(doc.includes('At most 10 messages a day per person'));
  assert.ok(doc.includes('a 55-second lock'));
  assert.strictEqual(val(n, /const BUDGET_MS = ([\d* ]+);/) / 1000, 45);
  assert.strictEqual(val(n, /const DUE_TTL = ([\d* ]+);/) / 3600, 3);
  assert.ok(doc.includes('out of time (45 seconds)') && doc.includes('for up to 3 hours and only while the level is still up'));
  assert.ok(doc.includes('reused only if under 6 minutes old'));
  assert.ok(/urgency: msgs\.some\(x => x\.level === 2\) \? 'high'/.test(n), 'danger is no longer high-priority push');
});

test('a person follows up to 5 topics, districts or river stations only', () => {
  assert.strictEqual(val(read('lib/subs.js'), /const MAX_TOPICS = (\d+);/), 5);
  assert.ok(doc.includes('follows up to 5 districts or river stations'));
  assert.ok(/\^\(d\|r\):/.test(read('lib/alertrules.js')), 'topic kinds changed');
});

test('station readings older than 3 hours are unknown, and the page limits match the site\'s', () => {
  assert.strictEqual(val(read('lib/monitor.js'), /const OLD_MS = ([\d* ]+);/) / H, 3);
  const app = read('assets/app.js');
  const f = app.match(/const FEED_MAX=\{rivers:([^,]+), rain:([^,]+), quakes:([^,]+), warn:([^}]+)\}/);
  assert.ok(f, 'FEED_MAX not found');
  const hrs = f.slice(1).map(x => eval(x) / H);
  assert.ok(doc.includes('rivers ' + hrs[0] + ' hours, rain ' + hrs[1] + ' hours, earthquakes ' + hrs[2] +
    ' hours, district alerts ' + hrs[3] + ' hours'), 'limits ' + hrs.join('/'));
  assert.ok(/whileVisible\(refreshWarnings, 60000\)/.test(app) && /whileVisible\(fetchMonitor, 60000\)/.test(app), 'page re-check changed');
});

test('the example message uses the real wording', () => {
  const rules = read('lib/alertrules.js');
  assert.ok(rules.includes("'Move to higher ground now, away from rivers.'"));
  assert.ok(rules.includes("' DHM via BIPAD, ' + nptClock(top.ts) + ' NPT.'"));
  assert.ok(rules.includes("'Disaster hotline 1234, Police 100.'"));
  assert.ok(doc.includes('Move to higher ground now, away from rivers.') && doc.includes('Disaster hotline 1234, Police 100.'));
});

test('the sender is still off by default in the repository, as the page warns', () => {
  const wf = read('.github/workflows/alerts.yml');
  const on = /^\s*schedule:/m.test(wf) && !/^\s*#\s*schedule:/m.test(wf);
  const cron = /"crons"/.test(read('vercel.json'));
  assert.strictEqual(doc.includes('the GitHub workflow ships switched off'), !(on || cron), 'the schedule changed: update the page');
});

console.log(passed + ' passed');
