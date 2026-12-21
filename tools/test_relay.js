// Run: node tools/test_relay.js — checks the relay kit texts (assets/relay.js): SMS fits, every text names
// the level, the district, the time and 1234, and Nepali stays in Nepali digits.
const assert = require('assert');
const R = require('../assets/relay.js');
const at = Date.parse('2026-08-26T08:20:00Z');   // 14:05 Nepal time

// SMS length counting.
assert.deepStrictEqual(R.segments('a'.repeat(160)), { chars: 160, unicode: false, parts: 1 });
assert.strictEqual(R.segments('a'.repeat(161)).parts, 2);
assert.strictEqual(R.segments('क'.repeat(70)).parts, 1);
assert.strictEqual(R.segments('क'.repeat(71)).parts, 2);
assert.strictEqual(R.segments('a€').parts, 1);   // € counts twice but stays GSM-7

// Times are Nepal time whatever the machine's zone.
assert.strictEqual(R.when(at, 'en'), '26 Aug 14:05');
assert.strictEqual(R.when(at, 'ne'), 'अगस्ट २६, १४:०५');

const kinds = ['own', 'up', 'near', 'alert', 'rain'];
const districts = { en: ['Kailali', 'Kavrepalanchok', 'Sindhupalchok', 'Nawalparasi (Bardaghat Susta West)'],
                    ne: ['कैलाली', 'काभ्रेपलाञ्चोक', 'सिन्धुपाल्चोक', 'नवलपरासी (बर्दघाट सुस्ता पश्चिम)'] };
for (const lang of ['en', 'ne']) for (const level of ['danger', 'warning']) for (const kind of kinds) for (const district of districts[lang]) {
  const s = R.sms({ lang, level, kind, district, station: 'Karnali at Chisapani', at });
  const seg = R.segments(s);
  assert.ok(seg.parts <= R.MAX_PARTS[lang], `${lang} ${level} ${kind} ${district}: ${seg.parts} parts: ${s}`);
  assert.ok(s.includes(district), 'names the district: ' + s);
  assert.ok(s.includes(lang === 'ne' ? '१२३४' : '1234'), 'gives 1234: ' + s);
  assert.ok(s.includes(lang === 'ne' ? '१४:०५' : '14:05'), 'gives the time: ' + s);
  assert.ok(s.startsWith(lang === 'ne' ? (level === 'danger' ? 'खतरा' : 'चेतावनी') : (level === 'danger' ? 'Danger' : 'Warning')), 'starts with the level: ' + s);
  if (lang === 'ne') assert.ok(!/[0-9]/.test(s), 'Nepali uses Nepali digits: ' + s);
  assert.ok(!/uphill|उकालो/i.test(s), 'true on flat land too: ' + s);
}
// The fullest wording is used when it fits.
const full = R.sms({ lang: 'en', level: 'danger', kind: 'own', district: 'Kailali', station: 'Karnali at Chisapani', at });
assert.strictEqual(full, 'Danger, Kailali: Karnali at Chisapani above danger level. Move to higher ground now, away from rivers. Help: 1234. BIPAD/DHM 26 Aug 14:05. nepaldisaster.com');
assert.ok(R.segments(full).parts === 1);
const shortD = R.sms({ lang: 'en', level: 'warning', kind: 'rain', district: 'Jumla', at });
assert.ok(shortD.endsWith('nepaldisaster.com'), 'keeps the site name when there is room: ' + shortD);

// Read-aloud script.
const sc = R.script({ lang: 'en', level: 'danger', kind: 'up', district: 'Kailali', at,
  reasons: ['A station upstream is above danger level: Karnali at Chisapani'], actions: ['Move to higher ground now.', 'Stay out of flood water'] });
assert.strictEqual(sc[0], 'Attention, everyone in Kailali.');
assert.ok(sc[1].includes('danger message') && sc[1].includes('14:05 Nepal time on 26 Aug'), sc[1]);
assert.strictEqual(sc.filter(x => x.includes('If water cuts you off')).length, 0, 'the closing lines do not repeat an action');
assert.ok(sc[2].endsWith('Chisapani.'));
assert.ok(sc[3].startsWith('What to do:') && sc[3].endsWith('flood water.'));
assert.ok(sc.join(' ').includes('1234'));
const scN = R.script({ lang: 'ne', level: 'warning', kind: 'rain', district: 'कैलाली', at, reasons: ['कैलालीको एउटा केन्द्रमा वर्षा चेतावनी तहमा छ'], actions: [] });
assert.ok(scN[1].includes('चेतावनी') && scN[2].endsWith('छ।'));
assert.ok(!/[0-9]/.test(scN.join(' ')), 'Nepali script uses Nepali digits');

// Notice.
const n = R.notice({ lang: 'en', level: 'warning', kind: 'own', district: 'Kailali', at, reasons: ['x'], actions: ['a', 'b', 'c', 'd'] });
assert.strictEqual(n.level, 'Warning');
assert.strictEqual(n.actions.length, 3);
assert.ok(n.time.includes('26 Aug 14:05'));

console.log('relay kit: ok');
