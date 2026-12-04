// Run: node tools/changelog.js          folds changes/*.md into CHANGELOG.md under "Unreleased", then deletes them
//      node tools/changelog.js --check  only checks that every fragment is a list item; changes nothing
//
// Why: every pull request used to add its line at the top of "Unreleased" in CHANGELOG.md, so as soon as one
// was merged every other open pull request conflicted on that same spot. Now each pull request adds its own
// file, changes/<branch-name>.md, which no other pull request touches. Run this on main from time to time
// (or before dating a release) to move the waiting entries into CHANGELOG.md, newest first.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'changes');
const log = path.join(root, 'CHANGELOG.md');
const check = process.argv.includes('--check');

const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.md') && f !== 'README.md') : [];
const bad = [];
const entries = files.map(f => {
  const text = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\s+$/, '');
  if (!/^- \S/.test(text)) bad.push(f);
  let added = 0;   // when the fragment reached the repository, for newest-first order
  try { added = Number(execFileSync('git', ['log', '-1', '--diff-filter=A', '--format=%ct', '--', 'changes/' + f], { cwd: root }).toString().trim()) || 0; } catch (e) {}
  return { f, text, added };
});
if (bad.length) { console.error('changes/: these do not start with "- ": ' + bad.join(', ')); process.exit(1); }
if (check) { console.log('changes/: ' + entries.length + ' entries waiting, all fine'); process.exit(0); }
if (!entries.length) { console.log('changes/: nothing to fold in'); process.exit(0); }

entries.sort((a, b) => b.added - a.added || a.f.localeCompare(b.f));
const md = fs.readFileSync(log, 'utf8');
const head = '## Unreleased\n\n';
if (!md.includes(head)) { console.error('CHANGELOG.md has no "## Unreleased" heading'); process.exit(1); }
const out = md.replace(head, head + entries.map(e => e.text).join('\n') + '\n');
fs.writeFileSync(log, out);
for (const e of entries) fs.unlinkSync(path.join(dir, e.f));
console.log('CHANGELOG.md: folded in ' + entries.length + ' entries: ' + entries.map(e => e.f).join(', '));
