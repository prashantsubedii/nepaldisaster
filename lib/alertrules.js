'use strict';
/* =========================================================================
   When a subscriber gets a message, and what it says. Pure functions only
   (no network, no KV), so tools/test_alerts.js can run them on saved samples.

   Topics a visitor can follow
     d:<district key>   e.g. d:sindhuli — any DHM river or rain alert that
                        BIPAD files under that district
     r:<station id>     e.g. r:123 — one DHM river station's own reading
                        against its published warning and danger marks

   Levels: 0 nothing, 1 warning, 2 danger.

   The rules (see docs/architecture/decisions/0011-alert-sign-up.md)
   - Only official thresholds raise a level: an alert BIPAD published from a
     DHM station, or a DHM station reading at/above its own warning or danger
     mark. Nothing on this site invents a threshold.
   - A message goes out only when a topic's level RISES above what its
     subscribers were last told (nothing → warning, warning → danger).
   - Hysteresis: the level we last told people is lowered only after the
     topic has stayed below it for RESET_MS, so a gauge bobbing around its
     mark does not send a message every five minutes.
   - Never an "all clear". When a source is down or its readings are old, its
     topics are skipped and their state is left exactly as it was.
   ========================================================================= */

const W = require('../assets/warn-normalize.js');
const P = require('./places');

const FRESH_MS = 3 * 3600 * 1000;     // a BIPAD alert older than this does not start a message
const RESET_MS = 3 * 3600 * 1000;     // time below a level before it can be announced again
const FUTURE_SLACK_MS = 10 * 60 * 1000;

const STATION_ID = /^[1-9][0-9]{0,6}$/;

function topicOk(t) {
  const m = /^(d|r):([a-z0-9]{1,40})$/.exec(String(t || ''));
  if (!m) return false;
  return m[1] === 'd' ? P.BY_KEY.has(m[2]) : STATION_ID.test(m[2]);
}

function num(v) { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? n : null; }

/* Raw BIPAD alert rows → { 'd:<key>': { level, events: [...] } }.
   Only river and rain alerts count (road closures are not flood warnings). */
function districtLevels(rows, now) {
  const out = {};
  (rows || []).forEach(a => {
    const kind = a && a.referenceType;
    if (kind !== 'river' && kind !== 'rain') return;
    const ts = Date.parse(a.createdOn || a.startedOn || '');
    if (!ts || now - ts > FRESH_MS || ts - now > FUTURE_SLACK_MS) return;
    const sp = W.splitPlace(a.title);
    const d = P.findDistrict(sp.district);
    if (!d) return;
    const f = W.fields(a);
    const level = num(f.water_level), danger = num(f.danger_level), warning = num(f.warning_level);
    const crit = W.isCrit(f.status) || (kind === 'river' && level != null && danger != null && level >= danger);
    const ev = {
      id: String(a.id == null ? '' : a.id), kind, level: crit ? 2 : 1, ts,
      station: W.clean(f.title || sp.place).slice(0, 80), place: W.clean(sp.place).slice(0, 80),
      reading: level, warning, danger
    };
    const t = 'd:' + d.key;
    const o = out[t] || (out[t] = { level: 0, district: d, events: [] });
    o.level = Math.max(o.level, ev.level);
    o.events.push(ev);
  });
  Object.keys(out).forEach(t => out[t].events.sort((a, b) => b.level - a.level || b.ts - a.ts));
  return out;
}

/* lib/monitor.js parseRivers() output → { 'r:<id>': { level, station } }.
   An old reading is left out entirely (unknown), never read as "normal". */
function stationLevels(stations) {
  const out = {};
  (stations || []).forEach(s => {
    if (!s || s.id == null || s.old) return;
    const id = String(s.id);
    if (!STATION_ID.test(id)) return;
    const level = s.status === 'danger' ? 2 : s.status === 'warning' ? 1 : s.status === 'normal' ? 0 : null;
    if (level == null) return;
    out['r:' + id] = { level, station: s };
  });
  return out;
}

/* prev: { sent, below } or null. Returns { send, state }. */
function decide(prev, cur, now) {
  const p = prev && typeof prev.sent === 'number' ? prev : { sent: 0, below: null };
  if (cur > p.sent) return { send: true, state: { sent: cur, at: now, below: null } };
  if (cur === p.sent) return { send: false, state: p.below == null ? p : Object.assign({}, p, { below: null }) };
  const below = p.below || now;
  if (now - below >= RESET_MS) return { send: false, state: { sent: cur, at: p.at, below: null } };
  return { send: false, state: Object.assign({}, p, { below }) };
}

/* ---- message text ---- */
const NE_DIG = '०१२३४५६७८९';
const neDigits = s => String(s).replace(/[0-9]/g, d => NE_DIG[+d]);
function nptClock(ts) {
  const d = new Date(ts + (5 * 60 + 45) * 60000);
  return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
}
const m = v => (Math.round(v * 100) / 100).toString();

/* The one thing to do, first in the body so it shows on a lock screen. Danger and warning ask for
   different things; heavy rain adds slopes, since rain brings landslides as well as floods.
   "Higher ground", never "uphill": 18 districts are flat, and it is true in the hills too.
   Wording follows the district card on the home page (NRRC common messages). */
const ACT = {
  en: { river: { 2: 'Move to higher ground now, away from rivers.', 1: 'Stay away from riverbanks and plan your way to higher ground.' },
        rain:  { 2: 'Move away from rivers and steep slopes now.', 1: 'Stay away from rivers and steep slopes.' } },
  ne: { river: { 2: 'अहिले नै नदीबाट टाढा अग्लो ठाउँमा जानुहोस्।', 1: 'नदी किनारबाट टाढा रहनुहोस्, अग्लो ठाउँमा जाने बाटो तय गर्नुहोस्।' },
        rain:  { 2: 'अहिले नै नदी र भिरालो जमिनबाट टाढा जानुहोस्।', 1: 'नदी र भिरालो जमिनबाट टाढा रहनुहोस्।' } }
};
const CALL = { en: 'Disaster hotline 1234, Police 100.', ne: 'विपद् हटलाइन १२३४, प्रहरी १००।' };
function act(lang, kind, level) { return ACT[lang === 'ne' ? 'ne' : 'en'][kind === 'rain' ? 'rain' : 'river'][level === 2 ? 2 : 1]; }

function districtText(info, lang) {
  const d = info.district, top = info.events[0], more = info.events.length - 1;
  const danger = info.level === 2, rain = top.kind === 'rain';
  if (lang === 'ne') {
    const head = (rain ? 'भारी वर्षा ' : 'बाढी ') + (danger ? 'खतरा' : 'चेतावनी') + ': ' + d.ne;
    let body = top.station + (danger ? ' खतराको तहभन्दा माथि' : ' चेतावनीको तहभन्दा माथि');
    if (!rain && top.reading != null && (danger ? top.danger : top.warning) != null)
      body += ': ' + neDigits(m(top.reading)) + ' मि (' + (danger ? 'खतराको' : 'चेतावनीको') + ' तह ' + neDigits(m(danger ? top.danger : top.warning)) + ' मि)';
    body += '।';
    if (more > 0) body += ' ' + d.ne + 'मा अरू ' + neDigits(more) + ' केन्द्र पनि।';
    body += ' स्रोत: जल तथा मौसम विज्ञान विभाग (बिपद पोर्टल), ' + neDigits(nptClock(top.ts)) + '।';
    return { title: head, body: act('ne', top.kind, info.level) + ' ' + body + ' ' + CALL.ne };
  }
  const head = (rain ? 'Heavy rain ' : 'Flood ') + (danger ? 'danger' : 'warning') + ': ' + d.en;
  let body = top.station + ' is above its ' + (danger ? 'danger' : 'warning') + ' level';
  if (!rain && top.reading != null && (danger ? top.danger : top.warning) != null)
    body += ': ' + m(top.reading) + ' m (' + (danger ? 'danger' : 'warning') + ' mark ' + m(danger ? top.danger : top.warning) + ' m)';
  body += '.';
  if (more > 0) body += ' ' + more + ' more station' + (more > 1 ? 's' : '') + ' in ' + d.en + '.';
  body += ' DHM via BIPAD, ' + nptClock(top.ts) + ' NPT.';
  return { title: head, body: act('en', top.kind, info.level) + ' ' + body + ' ' + CALL.en };
}

function stationText(info, lang) {
  const s = info.station, danger = info.level === 2;
  const mark = danger ? s.danger : s.warning;
  const trend = s.trend === 'rising' ? (lang === 'ne' ? ' र बढ्दैछ' : ' and rising') : '';
  const when = s.t ? nptClock(s.t) : '';
  if (lang === 'ne') {
    let body = s.name + ' ' + (danger ? 'खतराको' : 'चेतावनीको') + ' तहभन्दा माथि' + trend;
    if (s.level != null && mark != null) body += ': ' + neDigits(m(s.level)) + ' मि (तह ' + neDigits(m(mark)) + ' मि)';
    body += '। स्रोत: जल तथा मौसम विज्ञान विभाग' + (when ? ', ' + neDigits(when) : '') + '।';
    return { title: 'नदी ' + (danger ? 'खतरा' : 'चेतावनी') + ': ' + s.name, body: act('ne', 'river', info.level) + ' ' + body + ' ' + CALL.ne };
  }
  let body = s.name + ' is above its ' + (danger ? 'danger' : 'warning') + ' level' + trend;
  if (s.level != null && mark != null) body += ': ' + m(s.level) + ' m (' + (danger ? 'danger' : 'warning') + ' mark ' + m(mark) + ' m)';
  body += '. DHM' + (when ? ', ' + when + ' NPT' : '') + '.';
  return { title: 'River ' + (danger ? 'danger' : 'warning') + ': ' + s.name, body: act('en', 'river', info.level) + ' ' + body + ' ' + CALL.en };
}

/* One topic's current info → a message in `lang`, with where a tap should go. */
function message(topic, info, lang) {
  const txt = topic[0] === 'd' ? districtText(info, lang) : stationText(info, lang);
  return Object.assign(txt, {
    topic, level: info.level,
    // A district message opens that district's card on the home page: what to do, who to call, and how to
    // pass it on. A station message opens the map at the station.
    url: topic[0] === 'd' ? '/?district=' + encodeURIComponent(info.district.en) + '#district' : '/alerts?station=' + encodeURIComponent(topic.slice(2))
  });
}

module.exports = { FRESH_MS, RESET_MS, topicOk, districtLevels, stationLevels, decide, message, nptClock };
