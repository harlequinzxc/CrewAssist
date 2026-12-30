# Maintainer quick start

This is a current orientation, not a replacement for the owner's rules or
historical decisions. Read [`STANDING_RULES.md`](STANDING_RULES.md),
[`REPO_RULES.md`](REPO_RULES.md) and the relevant section of
[`UI_UX_DISCIPLINE.md`](UI_UX_DISCIPLINE.md) before changing the app. The
longer [`HANDOVER.md`](HANDOVER.md) records history and known issues; older
entries describe the release they mention, not necessarily today's setup.

## What the app is

CrewAssist is a mobile-first PWA for roster, allowance and earnings workflows.
Most UI, state and calculation coordination remain in `index.html`; six small,
versioned local scripts contain selected helpers. `rates.json` contains the
agreement timeline, `sw.js` caches the offline shell, and `api/` contains menu
proxy functions. `LOGIC.md` and the owner rulings document calculation
behavior. Do not combine extraction with a rule or rate change.

The versioned helper URLs are immutable: older cached pages may still need
them. When adding a new helper, update the page, service worker, test harness
and explicit browser fixture routes in their correct order; see
[`SEPARATION_PLAN.md`](SEPARATION_PLAN.md).

## Set up and verify

Node 22 and npm 10 were used for the locked dependency trees. From the repo
root:

```sh
(cd tests && npm ci --no-audit --no-fund)
(cd tests/smoke && npm ci --no-audit --no-fund)
node tests/run-all.js                 # full jsdom/regression suite
node tests/smoke/run.js             # Chromium workflow smoke
npm run test:offline --prefix tests/smoke  # actual worker + synthetic upgrade
```

A full run can take many minutes. `tests/README.md` lists focused checks and
platform setup; the smoke runner extracts its bundled Chromium libraries when
needed. Lockfiles pin npm's dependency tree, not the host OS, Node or browser
behavior. Do not commit `node_modules` or generated `tests/smoke/app.html`.

For an app change, follow repository release rules: focused tests, full
regression and appropriate real-browser workflows, offline and upgrade checks
when relevant, version and cache stamps, documentation, and a fetch/compare
before commit and push. Test-only or documentation-only work does not need an
app or cache version bump. Report actual failures and reruns; do not treat a
passing rerun as proof of a root cause.

## Data safety and known gaps

- Data lives primarily in browser storage. Never clear or migrate real user
  data as a test. Use isolated fixtures and keep backup/recovery paths intact.
- The three roster stores can be partially updated on failure; warnings and
  retries exist, but the writes are **not atomic**. See
  [`ROSTER_STORAGE_SAFETY.md`](ROSTER_STORAGE_SAFETY.md) before proposing any
  persistence change. No marker, rollback or migration is approved there.
- Long browser smoke runs have shown intermittent invitation, motion, chart,
  milestone and photo-gesture failures. Focused diagnostics are documented in
  `HANDOVER.md`; their passes do not establish a fix or rule out app issues.
- Synthetic offline upgrades, Chromium fixtures and automated accessibility
  tests do not verify every historical install, physical phone, file delivery,
  live SQ service or screen reader.
- Reference roster PDFs are real fixtures. Do not print or copy personal data
  into logs, new fixtures or external services; use synthetic data where
  practical.

## Working approach

Keep changes small and independently revertible. Preserve formulas, existing
saved data, user-visible behavior and browser workflows unless the owner has
approved a change. Start with focused checks and the existing baseline before
moving coupled code; avoid splitting solely to reduce file size. Check the
current branch, working tree and remote before committing, without discarding
any existing work.
