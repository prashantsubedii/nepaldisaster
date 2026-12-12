// Run: node tools/test_lang.js — checks which language the site opens in (12 Dec 2026): ?lang= in the address,
// then the choice saved with the नेपाली / English button, then the phone's own language list, then English.
// The same rule is written twice, in assets/app.js (pickLang) and in assets/now.js (the early home card);
// both are run here against the same cases so they cannot drift apart.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name); throw e; } };

const app = read('assets/app.js'), now = read('assets/now.js');

// pickLang() from app.js, on its own.
const src = /function pickLang\([\s\S]*?\n}\n/.exec(app);
assert.ok(src, 'pickLang() is in assets/app.js');
const pickLang = vm.runInNewContext('(' + src[0] + ')');

// now.js, run with a fake page, to see which language it would write the card in.
function nowLang(search, stored, langs) {
  let asked = false;
  const ctx = {
    location: { search },
    navigator: { languages: langs, language: langs[0] },
    localStorage: { getItem: () => stored },
    document: { getElementById: () => ({ querySelector: () => null }) },
    JSON,
    fetch: () => { asked = true; return { then: () => ({ then: () => ({ catch: () => {} }) }) }; },
  };
  ctx.window = ctx;
  // Read the decided language by running the rule part of the file and returning `lang`.
  const body = now.slice(now.indexOf('var lang'), now.indexOf("var DIG"));
  return vm.runInNewContext('(function(){' + body + 'return lang;})()', ctx);
}

const CASES = [
  // [address query, saved choice, phone languages, expected]
  ['', null, ['ne-NP', 'en-US'], 'ne'],
  ['', null, ['ne'], 'ne'],
  ['', null, ['en-US', 'ne-NP'], 'en'],
  ['', null, ['hi-IN', 'ne-NP', 'en'], 'ne'],
  ['', null, ['hi-IN', 'en-IN', 'ne'], 'en'],
  ['', null, ['ja-JP'], 'en'],
  ['', null, [], 'en'],
  ['', null, ['new-NP'], 'en'],            // Newari is not Nepali
  ['', 'en', ['ne-NP'], 'en'],             // the button's choice wins over the phone
  ['', 'ne', ['en-US'], 'ne'],
  ['', 'xx', ['ne-NP'], 'ne'],             // junk in storage is ignored
  ['?lang=ne', 'en', ['en-US'], 'ne'],     // the address wins over everything
  ['?d=kaski&lang=en', 'ne', ['ne-NP'], 'en'],
  ['?lang=fr', null, ['ne-NP'], 'ne'],
  ['?language=ne', null, ['en-US'], 'en'],
];

test('app.js pickLang: every case', () => {
  for (const [q, s, l, want] of CASES) assert.strictEqual(pickLang(q, s, l).lang, want, JSON.stringify([q, s, l]));
});
test('now.js: the early card picks the same language as app.js', () => {
  for (const [q, s, l, want] of CASES) assert.strictEqual(nowLang(q, s, l), want, JSON.stringify([q, s, l]));
});
test('only an address choice is saved, never the phone default', () => {
  assert.strictEqual(pickLang('?lang=ne', null, []).save, true);
  assert.strictEqual(pickLang('', null, ['ne-NP']).save, false);
  assert.strictEqual(pickLang('', 'ne', []).save, false);
});
test('setLang saves only when asked: the button asks, the first draw does not', () => {
  assert.ok(/function setLang\(lang,save\)\{[\s\S]{0,80}if\(save\)\{ try\{localStorage\.setItem\("nd_lang"/.test(app));
  assert.ok(/setLang\(LANG==="ne"\?"en":"ne",true\)/.test(app), 'button saves');
  assert.ok(/\n  setLang\(LANG\);\n/.test(app), 'first draw does not save');
  assert.strictEqual((app.match(/localStorage\.setItem\("nd_lang"/g) || []).length, 2, 'saved in two places only');
});

console.log('test_lang: ' + passed + ' passed');
