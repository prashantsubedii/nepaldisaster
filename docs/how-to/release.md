# How a change reaches the live site

1. Open a pull request against `main`. One change per pull request. Don't stack pull requests on each other.
2. Update the documentation in the same pull request (see [keep-docs-current.md](keep-docs-current.md)).
3. Vercel builds a preview for the pull request. Check it.
4. Merge. `.github/workflows/deploy.yml` runs `scripts/deploy.sh`, which deploys to production
   with the owner's Vercel token (repository secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`).
5. The hourly `refresh.yml` workflow also deploys after refreshing data, so the site is never more
   than an hour behind `main`.
6. When you date a release, first run `node tools/changelog.js` to fold the waiting `changes/` files into
   *Unreleased*, then move the *Unreleased* lines in `CHANGELOG.md` under a dated heading.
