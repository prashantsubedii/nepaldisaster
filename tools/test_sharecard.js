// Run: node tools/test_sharecard.js — checks the share card layout (assets/sharecard.js): every card names the
// district, the level, the time and the address; nothing runs off the picture; long text is cut, not lost off the edge.
const assert = require('assert');
const C = require('../assets/sharecard.js');

// A stand-in for canvas measureText: width grows with the font size and the number of characters.
const measure = (s, font) => String(s).length * parseInt(/(\d+)px/.exec(font)[1], 10) * 0.55;

// wrap(): lines fit, and the last line ends in … when text is left over.
const m30 = s => measure(s, '400 30px x');
const long = 'Heavy rain upstream on the Sunkoshi and the Bhote Koshi may raise the river quickly tonight near every bridge';
const ls = C.wrap(long, 400, 2, m30);
assert.strictEqual(ls.length, 2);
assert.ok(ls.every(l => m30(l) <= 400), 'every line fits: ' + JSON.stringify(ls));
assert.ok(ls[1].endsWith('…'), 'cut text ends in …');
assert.deepStrictEqual(C.wrap('short', 400, 2, m30), ['short']);
assert.ok(C.wrap('x'.repeat(60), 300, 3, m30).every(l => m30(l) <= 300), 'one very long word is cut to fit');

const base = {
  levelWord: 'Warning', district: 'Sindhupalchok', head: 'Bhote Koshi at Barhabise is above its warning level.',
  facts: ['Sunkoshi at Pachuwarghat is rising.', 'Rain, 24 h: 82.4 mm at Jalbire', 'Official alerts: river 2, rain 1, road 0'],
  actionH: 'What to do now', action: 'Stay away from riverbanks and streams.',
  asOf: 'As of 13 Dec 14:05 Nepal time', source: 'Data: DHM and BIPAD (NDRRMA)', url: 'nepaldisaster.com/district/sindhupalchok'
};
const texts = ops => ops.filter(o => o.t === 'text').map(o => o.s);

for (const level of ['calm', 'warning', 'danger', 'unknown']) {
  const ops = C.layout(Object.assign({}, base, { level }), measure);
  const all = texts(ops).join(' | ');
  for (const must of [base.district, base.levelWord, base.asOf, base.url]) assert.ok(all.includes(must), level + ' card shows ' + must + ': ' + all);
  // Everything stays inside the square, with room at the edges.
  for (const o of ops.filter(o => o.t === 'text')) {
    const w = measure(o.s, o.font), x0 = o.align === 'center' ? o.x - w / 2 : o.x;
    assert.ok(x0 >= 60 && x0 + w <= C.SIZE - 60, `${level}: "${o.s}" runs off the side`);
    assert.ok(o.y > 0 && o.y <= C.SIZE - 40, `${level}: "${o.s}" runs off the bottom (${o.y})`);
  }
  // The level colour is on the card.
  assert.ok(ops.some(o => o.color === C.LEVEL[level]), level + ' uses its colour');
}

// Text never overlaps: lines go down the card in order, and the facts stay above the "what to do" box.
{
  const ops = C.layout(Object.assign({}, base, { level: 'danger', facts: base.facts.concat(base.facts), head: long + ' ' + long }), measure);
  const box = ops.find(o => o.t === 'rect' && o.color === '#1B2430');
  assert.ok(box, 'what-to-do box drawn');
  const body = ops.filter(o => o.t === 'text' && o.y > 300 && o.y < box.y);
  for (let i = 1; i < body.length; i++) assert.ok(body[i].y > body[i - 1].y, 'lines go down in order');
  assert.ok(body.every(o => o.y < box.y), 'facts stay above the box');
}

// A very long district name shrinks to fit one line.
{
  const name = 'Nawalparasi (Bardaghat Susta West)';
  const ops = C.layout(Object.assign({}, base, { level: 'calm', district: name }), measure);
  const d = ops.filter(o => o.t === 'text' && name.includes(o.s.replace('…', '')) && /800/.test(o.font) && o.y > 200);
  assert.ok(d.length >= 1 && d.length <= 2, 'long district name on one or two lines');
  assert.strictEqual(d.map(o => o.s).join(' '), name, 'nothing of the name is lost');
  assert.ok(d.every(o => measure(o.s, o.font) <= C.SIZE - 144), 'long district name fits');
}

// Nepali text goes through unchanged (digits are already Nepali in the words the page passes in).
{
  const ne = Object.assign({}, base, { level: 'warning', levelWord: 'चेतावनी', district: 'सिन्धुपाल्चोक', asOf: 'नेपाल समय डिसेम्बर १३, १४:०५ सम्मको' });
  const all = texts(C.layout(ne, measure)).join(' ');
  assert.ok(all.includes('सिन्धुपाल्चोक') && all.includes('चेतावनी') && all.includes('१४:०५'));
}

// No "what to do" line: no box.
assert.ok(!C.layout(Object.assign({}, base, { level: 'calm', action: '' }), measure).some(o => o.color === '#1B2430'));

console.log('test_sharecard: all checks passed');
