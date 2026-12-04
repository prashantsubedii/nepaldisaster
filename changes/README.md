# Changelog entries waiting to be folded in

Each pull request adds **one file here** instead of editing `CHANGELOG.md`:

```
changes/<branch-name>.md      e.g. changes/feat-lite-page.md
```

The file holds the entry exactly as it will read under *Unreleased*: a list item starting with `- `,
plain sentences, wrapped at about 115 characters with a two-space indent.

Why: when every pull request wrote its line at the top of *Unreleased*, merging one made every other
open pull request conflict on that same spot. A file per pull request never clashes.

On `main`, `node tools/changelog.js` moves the waiting entries into `CHANGELOG.md`, newest first, and
deletes the files. Run it from time to time, and always before dating a release.
`node tools/changelog.js --check` only checks the files.
