// Run: node tools/test_css_braces.js — every stylesheet in assets/ has balanced braces. A stray "}" or a leftover
// line of declarations with no selector makes the browser drop the next rule without any error: on 12 Dec 2026 two
// such leftovers in style.css silently dropped .homelite (so "Weak signal?" always showed) and .pv.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'assets');
let passed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { console.error('FAIL ' + name); throw e; } };

function check(css){
  const s = css.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  let depth = 0, line = 1, prelude = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\n') line++;
    if (c === '"' || c === "'") { const q = c; i++; while (i < s.length && s[i] !== q) { if (s[i] === '\\') i++; i++; } continue; }
    if (c === '{') {
      if (depth === 0 && /:\s*[^:{]*;/.test(prelude) && !/^\s*@/.test(prelude)) return 'declarations with no selector before line ' + line;
      depth++; prelude = '';
    } else if (c === '}') {
      if (depth === 0) return 'stray } at line ' + line;
      depth--; prelude = '';
    } else if (c === ';' && depth === 0 && /^\s*@(import|charset|layer|namespace)\b/.test(prelude)) prelude = '';
    else prelude += c;
  }
  return depth === 0 ? '' : 'unclosed { at end of file';
}

for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.css'))) {
  test(f + ': braces balance, no rule without a selector', () => assert.strictEqual(check(fs.readFileSync(path.join(dir, f), 'utf8')), ''));
}
test('the check itself catches both kinds of leftover', () => {
  assert.ok(check('.a{ color: red; }\n}\n.b{ x: 1; }'));
  assert.ok(check('.a{ color: red; }\n  border: 0; }\n.b{ x: 1; }'));
  assert.strictEqual(check('@media (min-width: 1px){ .a{ color: red; } }\n.b:not([x]){ y: 1; }'), '');
});
console.log(passed + ' passed');
