'use strict';
/* The two NDRRMA lists, cut down for the app's name search. Children, unreadable ages and phone numbers
   never leave this file. A list that does not answer keeps its last copy and that copy's time. */
const core = require('../../assets/people.js');   // the website's own rules: who is a child, what reads as a phone number

const BASE = 'https://ndrrma.gov.np/api/v1/rescues';
const EVERY = 6 * 3600000;

const text = v => core.noPhones(String(v == null ? '' : v).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 200);
const person = p => ({ name: text(p.name), name_ne: text(p.name_ne), age: String(p.age == null ? '' : p.age).slice(0, 20) });
const day = v => String(v || '').slice(0, 10);
const LISTS = {
  m: ['missing-persons', p => Object.assign(person(p), { remarks: text(p.remarks), last_contact: day(p.last_contact) })],
  r: ['rescued-persons', p => Object.assign(person(p), { location: text(p.rescued_location && p.rescued_location.title), location_ne: text(p.rescued_location && p.rescued_location.title_ne), date: day(p.rescued_date) })]
};

const due = (saved, now) => Object.keys(LISTS).some(k => !saved || !saved.lists[k] || now - saved.lists[k].at > EVERY);

async function people(saved, clock = Date.now, wait = 90000) {
  const lists = {};
  await Promise.all(Object.entries(LISTS).map(async ([k, [path, shape]]) => {
    try {
      const r = await fetch(`${BASE}/${path}/?limit=-1`, { headers: { 'User-Agent': 'nepaldisaster.com/1.0', Accept: 'application/json' }, signal: AbortSignal.timeout(wait) });
      const j = r.ok ? await r.json() : null, rows = j && (j.results || j);
      if (!Array.isArray(rows) || !rows.length) throw new Error('no list');   // an empty answer is a fault, not an empty list
      lists[k] = { at: clock(), items: rows.map(shape).filter(p => !core.isMinor(p)) };
    } catch (_) { lists[k] = (saved && saved.lists[k]) || null; }
  }));
  return { v: 1, lists };
}

module.exports = { people, due };
