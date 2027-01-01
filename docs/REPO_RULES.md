# Repo Rules

> Owns how work physically lands in this repository: branch strategy, the
> commands that are safe to run, per-file precautions, build and test
> procedure, release mechanics, and the environment hazards specific to this
> sandbox.
>
> What the UI must look like lives in `UI_UX_DISCIPLINE.md`. Universal agent
> conduct lives in `STANDING_RULES.md`. Project history lives in `HANDOVER.md`.

---

## How to work in this repo

- **Branch:** every Arena chat session gets its **own** branch, `arena/<session-id>-crewassist` (ids look like `01a0a47b-…`). It is **different for every chat** and changes when the owner jumps between chats, so a branch name you read in this file, in an old commit message, or from a previous session is **already stale**. First action in any session: `BR=$(git branch --show-current)`, and use `$BR` everywhere below. Push only that branch. Merging `arena` → `main` in **GitHub Desktop** is the correct publish path. Do not rebase `arena` onto a stale `main`.
- **Sandbox drift and safe recovery:** a restored workspace may have an old
  HEAD while newer files survive as uncommitted changes. First inspect
  `git status`, `git reflog` and the session branch; fetch the explicit remote
  branch and compare its tip and relevant files with the working tree. Preserve
  uncommitted and local-only work before changing any branch pointer. A mixed
  reset can leave the files intact but may expose differences from the remote;
  use it only after verifying what will be preserved, then reconcile every
  difference. Never use a hard reset when work could be lost. A rejected push
  is not proof of sandbox drift: investigate before acting. Never force-push.
- **Clock & calendar:** the sandbox runs **UTC**; the owner lives in Singapore (**UTC+8**) — late in the owner's day, jsdom's `todayLocalYMD()` reads a day behind the owner's wall clock. Date-derived behavior can differ between UTC and Singapore; use controlled clocks or computed expectations as appropriate, and diagnose date-dependent failures rather than changing app behavior to match stale test seeds.
- **Patching `index.html`:** it is large and loads six immutable first-party helper scripts alongside its inline application; size and script count may change, so verify them before relying on them. Prefer **Python unique-string replace** (`count == 1`) over editor search/replace. Never `innerHTML +=` on complex trees. After a write, assert `function openMenuPrinter` and size. Syntax-check inline scripts with `node --check` using **real newlines** between script bodies (`'\n;\n'.join` — a checker `\\n;\\n` string is a SyntaxError).
- **Do not edit `HANDOVER.md` in parallel.** Two concurrent search/replaces race; the later write wins and drops the other. Update relevant documents before the commit; do not make concurrent writes to the same file.
- **Keep history entries readable by tooling.** Wrap new entries at sentence boundaries and keep any single line under ~1,500 characters; split longer rounds into sub-bullets. Entries of 3,000–6,000 characters on one line have already caused a chunked read to silently drop the v1.40.0 meal ruling (the 3,773-character transit-meals entry) and produce two wrong findings. Rendered markdown is identical either way.
- **SemVer + cache on every app change:** bump `APP_VERSION` in `index.html` (patch x.y.Z for polish, minor x.Y.0 for features) **and** `CACHE_NAME` in `sw.js` (`crewassist-vN`). The onboarding stamp is how the owner confirms the phone has the build. Docs-only README/HANDOVER tweaks have sometimes shipped without a bump; app/JS/CSS changes must bump both. **Owner ruling (2026-10-03, standing): the DEFAULT is bump both on every app change. When the owner says “do not bump version”, `APP_VERSION` freezes (the change ships inside the current version) but `CACHE_NAME` still bumps — the cache swap is delivery plumbing, not a version change.**
- Keep slices independently reviewable. Follow the owner’s current instructions on whether to pause for review or continue autonomously.
- **No secrets.** No GitHub tokens, no API keys in the tree or the PWA. The previously observed SQ menu JSON was unauthenticated; live behavior can change.
- **Do not call SQ / cifp from the browser.** JSON goes through `POST /api/sq` only.


---

## Git, patching and docs

- Unique-string Python replace on `index.html`; assert `function openMenuPrinter` and size > ~1,000k after every write.
- Before committing, update the relevant documentation, including **`LOGIC.md` if the change touches formulas or calculator rules**, to match the build. Edit those files **sequentially** (never two HANDOVER writes at once).
- Periodically scan for unused files in the repo and unused variables/functions in `index.html`; remove them when found (`crewAssist.modifiers` / `appModifiers` were removed in 1.5.1).
- Bump `APP_VERSION` + `sw.js` `CACHE_NAME` on every app change.
- Only push the session branch (`$BR`). Investigate sandbox drift and preserve work as described above; do not rebase onto old `main`.
- No tokens in files. Screenshots in chat are OK.

---

## How to ship a change

Resolve the session branch first and reuse it — never type a branch name from memory:

```bash
BR=$(git branch --show-current)   # this session's arena/<session-id>-crewassist
```

1. Implement on `$BR`. Keep each slice reviewable and follow the owner’s current review/continuation instructions.
2. Bump **both** stamps together: `APP_VERSION` (`index.html` — patch x.y.Z for polish, minor x.Y.0 for a feature) and `CACHE_NAME` (`sw.js`, `crewassist-vN`). Without the cache bump the owner's phone keeps serving the old build and the change never ships.
3. Verify before committing. Drive the real code:
    - `node --check` **every** inline script (join with **real** newlines). Catches a write that broke a script mid-block; it **cannot** see a whole missing block.
    - `node --check sw.js`. `python3 -m json.tool rates.json > /dev/null` and `python3 -m json.tool manifest.json > /dev/null` if either changed — a malformed `rates.json` parses to garbage and silently mis-computes allowances.
    - For DOM / CSS / JS behaviour, load `index.html` in jsdom and call the **shipping** function (`openCaDatePicker`, `maybeWhatsNewOverlay`, `executeCalculation`), then assert DOM order and `getComputedStyle`.
    - If `rates.json` or a formula changed, re-run the `LOGIC.md` §6 test cases through `executeCalculation`. All nine cases (IFA 1–4, LMA 5a/5b, 6, 6b×2) were executed green against 1.43.0 on 2026-10-11 (re-verified: 24 checks across the nine cases).
    - **The smoke rig (real Chromium, since 2026-10-07):** `node tests/smoke/build-app.js` (rebuilds `app.html`), then `node tests/smoke/run.js` against the real app with CDNs blocked (the check tally prints in the run itself and moves every release — never pinned here) (icons stay `<i>` stubs; correctness is proven by name-resolution, not rendered pixels). Any colour/CSS change additionally rides the **style-snapshot protocol**: snapshot the same DOM before and after, both themes, diff computed styles — explain approved changes and investigate unintended differences. Chromium libs auto-extract to `/tmp/chr-libs`; `/tmp` is ephemeral, re-extract after a sandbox rebuild.
    - Truncation / drift net: the `function openMenuPrinter` + size assertion (see **How to work in this repo → Patching `index.html`**) is the only check that catches a whole-block loss.
4. Update relevant docs before committing, including LOGIC for formula or rule changes. Never make concurrent writes to HANDOVER.
5. `git push origin "$BR"`.
6. Ask the owner to review on the **phone** — the onboarding stamp must read the new `APP_VERSION`. A mismatch means cache, not code.
7. Owner merges arena → main in GitHub Desktop when they want production. No agent pushes `main`.

To publish new **rates** to everyone: change `rates.json` (or paste an Export), commit, merge. Devices without a `crewAssist.rates` override pick it up on next network-first fetch. Devices with an override keep the override until Reset.


---

## Testing (jsdom battery + real-Chromium smoke)

`tests/` contains the behaviour suite introduced 2026-09-19 (owner-approved). Run: `cd tests && npm ci && npm test` (or `node tests/run-all.js`). Suites are named by feature — `dev-rates`, `dev-ui`, `earnings-archive`, `exports`, `trip-bar`, `roster-pdf`, `roster-real` (every `docs/_reference_rosters/` PDF through the real pipeline), `tour`, `logic-cases`, `roster-calendar`, `sw` — and assert OUTCOMES, not internals, so they survive refactors. `run-all.js` auto-globs `*.test.js` with a 300s cap per suite (the live suite count is in the run-all summary). `roster-pdf` generates synthetic rosters with the real generator's geometry (rotated table, echo rows, column splits) — real roster PDFs are committed as owner-approved reference fixtures; protect their personal data. Rules: every new feature ships with its test block; an intentional behaviour change updates the matching block in the same commit; never dispatch DOMContentLoaded manually in the harness (jsdom fires its own — double-firing double-binds every listener); dialog close fades take 200ms, wait >=400ms before asserting hidden. v1.46.2 rig traps: a needle quoting the changelog's escaped dashes must carry the DOUBLED backslash form — a single backslash before the u-code unescapes to the real character when the JS parses, so a python-written single backslash silently mismatches the literal sequence index.html carries (the v1.45.9 trap, struck again); jsdom serialises a bare `margin: 0` as `0px`, so shorthand-value pins accept both forms; and an extent pin over a capture must read the POSED state's geometry — the capture's content differs from the live page's by design (the pose re-renders, the exclusions strip rows), so live-page comparisons measure the wrong list. v1.46.3 rig traps: a rig that STUBS a rendering dependency is blind to defects in what that dependency renders — the smoke's lucide stub meant no rig ever saw icon+text geometry, and the icon-baseline defect survived three capture rounds (the reproduction stages the real library from the npm tarball); a FontMetrics replica must copy the vendor's construction verbatim (span before img — the order flips the anonymous-block layout and the number); and html2canvas 1.4.1 neither awaits onclone nor renders nodes ADDED inside it (style mutations on existing nodes render — how the flatten works — but injected marker nodes vanish; anchor capture measurements on the clone's own post-flatten rects instead). v1.46.4 rig traps: `ignoreElements` is html2canvas 1.4.1's ONLY pre-iframe hook (onclone runs after the vendor's fonts.ready await — anything that must keep the clone off the network happens at clone time); `document.fonts.load` matches by family+weight, not source, so any font-readiness wait must be bounded (the Google CSS and the vendored data-URL faces declare the same family and an unraced wait inherits the network); a navigator.share call must be AWAITED before any fallback decision (marking it done at call time converts every late rejection into a silent no-op); a jsdom fake painter sees the app's idle prewarm too — production throwaway renders need a marker so test doubles can tell them from real captures; and a sandbox's software-GL canvas readback at DPR 2 stalls tens of seconds (a real GPU does ~100ms) — perf probes run with --disable-gpu for honest numbers. v1.46.5 rig traps: an anchor-counting probe must count real <a> CLICKS (a createElement stub), never object-URL mints, once any other flow also mints URLs (the capture preview's own image arm made URL-counting lie); a pin quoting the changelog's escaped em dash carries the DOUBLED backslash in test source (struck in v1.45.9 and v1.46.4 — and a python ladder-shift must compose its strings, never leave `B + B` placeholders in the file); and a suite block that boots a FRESH jsdom window needs its own blob-URL stub — a stub installed on an earlier block's window never reaches the new one. v1.46.6 rig traps: a jsdom probe must install its window stubs AND call the code under test inside ONE self-contained eval — splitting setup and call across adjacent `w.eval` boundaries proved flaky under the app's live timers (the deliver probe saw its canShare/share stubs armed in one eval yet untouched by the very next; folding setup+call into a single eval is deterministic); and the compiled stylesheet is rebuilt AND grep-verified every round the markup's classes change — v1.46.5 shipped a preview whose classes were never compiled, and the phone read the unstyled image as a broken background (the standing rebuild rule existed; the violation is on record here). v1.47.0 rig traps: a fixed src-window pin (a slice of N chars from the function start) can truncate BEFORE the call it pins — the paintIcons call sat at +1555 inside a 1600-char window and the pin read false while the code was right; widen the window, never loosen the pin. And the escaped-dash needle trap struck a THIRD time (a needle quoting an app-source \u2026 escape must carry the DOUBLED backslash in test source) — repr-dump the file's bytes before guessing backslash counts. v1.47.1 rig traps: a fast flow's intermediate state (the capture pose) can complete inside ONE rAF poll — a waitForFunction polled after the click can never see it; pin the state from inside a synchronous wrapper at the moment it matters (the builder wrapper records the posed geometry live). A deletion span cut from a COMMENT anchor ate five keep-list functions (the comment belonged to caCapThemeBg, not caCapTrim) — cut deletions from function anchors, and assert the keep-list after the cut. And the sandbox's .git can wipe to the ancient base between turns (the recorded drift class) — fetch + mixed reset to the remote tip, audit the dirty tree as the round's changeset, then continue. v1.47.2 rig traps: leaked ink can COINCIDE with legitimate ink row-for-row (the folded row's glyphs landed exactly on the footer line's rows), so a raster pin must discriminate by geometry (the width wings: a leaked row is a full-width band, the footer is short and centered) or pin the walk's own paint set instead of the pixels; a before/after rig proof compares the shipped and modified builds without discarding or disturbing existing work; record both results; and jsdom has no layout (clientWidth/Height read 0), so a functional pin of geometry code stubs rects per element and Object.defineProperty's the client sizes it needs, with the styles INLINE (inline styles resolve in jsdom's getComputedStyle, stylesheet classes do not). v1.48.0 rig traps: a render that no longer rolls must still SETTLE its figures — the entrance roll moved to a sheet-up timer, and a pending roll-restore timer (saved markup from a previous figure) outlived a reopen and clobbered the fresh render (the milestone line read a stale '$300.00' forty minutes of rig-time later); caRollSettle clears pending restores and folds wrappers on every summary render, and the lesson generalises: ANY deferred animation state must be invalidated by the render that rewrites its subject. The escaped-backslash needle trap struck a FOURTH time (an anchor quoting `\u00e9`/`\u2014` literals needs the DOUBLED form in python, the single form at runtime) — and its cousin: a multi-edit script that asserts LATE loses every earlier edit when one anchor misses (write per batch, or splice by line numbers); when an anchor misses, repr-dump the file's bytes before re-guessing. A test-harness debug patch (the ALLFAIL print) must be reverted by name, not by git checkout of an untracked file. `tests/package.json` pins jsdom (committed via a `.gitignore` negation; the root package files stay ignored by repo convention) — `node_modules` is ignored; the two test lockfiles are committed. v1.48.1 rig traps: the jsdom harness stubs `Element.prototype.scrollTo` with the `__scrollSpy` — a pin on “scrolls home” reads the spy (the chat's own autoscrolls hit the same stub; filter by the `left` property), while the REAL proof of a smooth re-home needs Chromium with the rail forced to overflow (an inline width, restored after the probe); the last child inside a `pc-block` is the SERVICE rule, never a course group — a “nothing follows the last course” pin must not assert nextElementSibling-null; and one test file can carry BOTH real em-dashes and literal `\u2014` escapes in neighbouring pins (this round's own insertions mixed the two styles) — repr-dump the bytes before anchoring, even for text written moments earlier. v1.48.2 rig traps: `sw.test.js` assembles its cache-name pin from a `CACHE` constant, not a literal — a version sweep that greps version strings misses it and the suite CRASHES on `store.get(CACHE)` → undefined → `.addAllCalls` instead of failing a pin (sweep the cache NAME literal, `crewassist-vNNN`, too); the E6 twelve-word pointer cap splits on whitespace, so a SEPARATED em-dash counts as a word — a 13-word pointer failed on the dash alone; a behaviour change is swept by CONCEPT name, not gate name — the smoke's earnings section carried a second live-ico pin beyond the 7b probe, found only by grepping the animation name `caArchLive`; and the changelog's fix/imp split must match the pinned category counts before the battery runs (the first sweep pinned 2+3 against a 1+4 entry). v1.48.3 rig traps: a new sibling element joining a render family must be carried by EVERY branch that hides that family — the Exp line rode the salary branch but the COP lens and the basic-less branches hid gross+after BY NAME and left the new line standing; the lens pin extends to the new element in the SAME round, before the battery, not after a field report (the render-family rule: a family hides and shows whole). A spy on a GLOBAL engine (caNumRoll) records every surface's calls — the passport's own hero roll fires through the same global ~360ms after openRcPod, so the spy goes in only after that window passes or the stats-page targeting pin fails on the hero's hval calls. And a jsdom "post-reload" verification cannot call location.reload() (Not-implemented — the in-memory window stays pre-restore): dump `JSON.stringify(Object.assign({}, localStorage))`, boot a FRESH window seeded from the dump, and pass a backup JSON to `backupRestoreRead` double-encoded (`' + JSON.stringify(backupJson) + '`) — raw object concat String()s to "[object Object]". v1.48.4 rig traps: a handler-signature change invalidates every src needle quoting the OLD call shape — the renderRcPod(stagger, rollHero) → (stagger, rollHero, rollStats) change broke FOUR needles in one block (both pill handlers, the signature pin, the roll-moments pin); when a function’s signature changes, grep the suite for every literal quoting it BEFORE the battery, not from the failure list. And a dev-ui count can DROP on a green run — the ladder’s per-pointer LOOP pins iterate by the HEAD entry’s pointer count, so a 3-pointer head becoming a 1-pointer head loses loop passes (876→872 while the static pin count ROSE; the v1.45.47 loop-reconcile rule, struck again). v1.48.5 rig trap: a BASH-written edit to an app file can be silently reverted mid-turn — the round’s changelog entry was inserted by a python heredoc and verified by sed in the SAME bash call, yet had vanished from disk minutes later while every edit_file change around it survived (the E6 pin caught it: the parsed head still read 1.48.4). App-file changes go through edit_file only, and any bash-written file edit is re-verified from a LATER tool call before anything builds on it. The real-Chromium smoke rig and the style-snapshot protocol live in **How to ship a change → step 3**.

---

## Release notes and housekeeping

`APP_CHANGELOG` (since v1.35.0) is the app's **full version history**, newest first, v1.0.0 → current. Each release **appends one new entry at the top** (never rewrite, reorder or re-summarise the entries below it), gives it `d` (the release date) and categorises every pointer as `{ c, t }` — **one pointer = one sentence**, several pointers per release encouraged (`c` is `new` / `fix` / `imp` / `fun`; FUN is for lighthearted entries like the menu-extraction rulings). Past features never re-show because the What's New delta stops at `crewAssist.wnSeen` — the v1.34.3 no-accumulate intent lives on inside the entry you append. dev-ui's E6 block machine-checks the structure (≥60 entries, strictly descending versions, newest === `APP_VERSION`, the current release's pointers one sentence and ≤12 words each, every pointer categorised, and a release date on every version — the inception dates are owner-supplied, the v1.5.9 → current run is approximate from the development log). Run a dead-code sweep each release (unused `let`/`const`/`function`/files) and remove findings; the sweep is a simple identifier-count over `index.html`.

**v1.25.1 sweep (2026-09-26, repo-wide):** removed `ARCH_MU` (dead month array), `.chat-anim-out` + its keyframes (all bubbles animate with `chat-anim-in`), the `.print-edit-block` selector arm (class never assigned), and the dead `id="calcui-pill-default"` / `id="dev-save-label"` attributes; deleted superseded scratch `_inbox/menu/compact-preview.html`. Kept: `btn-dev-import` id (test hook in dev-ui), `_inbox/menu/extraction-digest.md` (ground-truth reference — since retired with `_inbox/` itself; `tests/menu-extraction.fixture.json` is the ground truth now). **Sweep traps learned:** named IIFEs (`(function bindArchUi(){…})()`) self-execute — not dead; and classes/ids constructed at runtime (`'print-paper print-' + paper`, `'menu-' + type + '-menu'`, `'ca-arch-yoy-' + dir`) are invisible to plain string searches — grep the PREFIX (`'print-'`, `'-menu'`, `'-' +`) before declaring anything dead. 1,470 declarations scanned, 2 JS candidates, only 1 real.

---

## File map

| Path | Role |
|---|---|
| `index.html` | Main UI and calculator coordinator, with inline scripts and versioned local scripts; see `SEPARATION_PLAN.md`. |
| `weather-v2.js` | Singapore weather sheet, buffered observed radar playback and refresh lifecycle. Retain `weather-v1.js` for older cached pages. |
| `ifa-rank-v1.js` | Immutable, precached rank and first-solo decision helper. |
| `roster-matching-v1.js` | Immutable, precached pure roster grouping and archive identity helpers. Duty boundaries, date handling, signatures and incomplete-trip flags must retain their existing semantics. |
| `allowance-brackets-v1.js` | Immutable, precached bracket lookup. It sorts a copy and preserves inclusive boundaries, fallback and custom-rate behaviour. Never pair its extraction with a rule change. |
| `input-parsing-v1.js` | Immutable, precached duration, clock and flight-number parsers. Their distinct acceptance rules are intentional; test them and real typed-command workflows before any replacement. |
| `display-format-v1.js` | Unchanged money, block-duration and work-hours display helpers. The versioned URL is immutable and is precached; load it before the app, update the jsdom harness and browser server for any new file, and test real offline reloads. |
| `lma-date-format-v1.js` | Pure LMA date-display formatter, loaded before the inline app scripts and precached by `sw.js`. Its versioned URL is immutable: make a new filename for a behaviour change, update the script tag and precache together, and verify offline loading and browser workflows. The jsdom harness inlines the actual file in script order; the browser rig serves it as a separate file. |
| `tw.css` | The compiled Tailwind stylesheet (~39 kB), first-party and precached by `sw.js`; linked from `index.html` AFTER the inline `<style>` block (hotfix 19 — do not reorder). Committed and served as-is; rebuild with `tests/smoke/node_modules/.bin/tailwindcss -c tw.config.cjs -o tw.css --minify` from the repo root when class names change. The smoke rig builds its OWN copy next to `app.html` — that copy is the "generated, not persisted" one. |
| `tw.config.cjs` | Tailwind config that rebuilds `tw.css`; sets `future: { hoverOnlyWhenSupported: true }` so every hover utility compiles behind `@media (hover:hover)`. The CLI rides `tests/smoke/node_modules` — the repo root stays package-free. |
| `sw.js` | Cache `crewassist-vN` (live N = the stamp at the top of this file; bump on every app change). Precaches the first-party shell (`./`, `index.html`, `manifest.json`, `tw.css`, `rates.json`, `ops.json` + all six `icons/` + the four `vendor/fonts/*.woff2` — the hand-paint cameras embed the house font as data URLs) and then the four CDN runtime deps (**pdf.js, pdf.worker, lucide, Google Fonts CSS** — v1.36.0) with retries. No painter is precached (v1.47.1: the cameras hand-paint, so captures are offline by construction; the print sheet's html2canvas loads from the allowlisted CDN). **Tailwind is NOT a CDN dep** — it is the precached first-party `./tw.css`; no CSS compiler runs in the browser; runtime-backfills first-party + allowlisted CDN responses (incl. opaque). Network-first for navigate/document/`index.html`/`sw.js`/`rates.json`/`ops.json` (the ops lane since v1.55.0). |
| `vendor/` | **Vendored runtime dependencies:** `fonts/` (v1.46.1: Plus Jakarta Sans at 400/500/600/700 + the OFL license — the capture clone's data-URL font source, so captures keep true metrics offline; precached by `sw.js`, served by the smoke rig). The vendored `html2canvas.min.js` left at v1.47.0 when the cameras went hand-paint; its orphaned MIT `LICENSE` file was deleted at v1.57.1 (the owner's delete-what-we-no-longer-ship order — the license for a file the repo does not carry was pure dead weight). Rule: **a load-bearing runtime library ships vendored, never from a CDN** — the CDN allowlist is for deps the shell can re-fetch, not for features that must work offline. |
| `rates.json` | The rates timeline (v2 since v1.57.0): `{ version: 2, periods: [...] }` — period snapshots, each `validFrom` its date, carrying `ifa.*` + `lma.regions` (a flat v1 blob still parses as one always-current override). See LOGIC.md §0.1. |
| `ops.json` | The remote ops switch (v1.55.0, B1): `{ sq: { enabled, path }, notice }`, network-first like rates.json, silent fallback to the shipped defaults. |
| `api/sq.js` | Vercel POST proxy; only `getcabin` \| `menu`; 12s abort; Origin/Referer spoof official site. Since v1.56.0 (B5) a KV cache sits in front of the upstream (env-configured; without the pair the proxy is straight-through) — the contract lives in `tests/api-sq.test.js`. |
| `manifest.json` | PWA; `start_url` `./index.html`; theme `#0B1A3A`. |
| `docs/LOGIC.md` | Formulas/rules. Behaviour is specified here; compare implementation and tests, and report disagreements. Live rates and device overrides determine numbers. |
| `docs/API_REFERENCE.md` | SQ API, image fields, CORS. User-uploaded (`81c1e1e`). Do not skip its “missing image = 200 HTML” gotcha. |
| `icons/` | `logo-192/512` in-app dart; `app-icon-180/192/512` PWA; `favicon.png`. |
| `tests/` | jsdom behaviour suite (`run-all.js` auto-globs `*.test.js`); contracts in `tests/README.md`. `npm ci` inside `tests/` first; ignored dependencies may be absent after a workspace restore. |
| `app.html` | **Generated build artifact**, not source. `node tests/smoke/build-app.js` produces it (with a local `tw.css`) for the real-Chromium smoke rig. Gitignored (`tests/smoke/.gitignore`), not persisted across workspace restores — run the builder FIRST or the smoke server 404s 'nope'. Its byte size is recorded every round in these entries. |
| `docs/FEATURE_TOUR.md` | The spotlight feature tour's contract: engine rules, firing doors, the eight walks' copy verbatim. Sync + commit after every tour change — reorders and additions go through it (replaced `docs/TOUR-BREAKDOWN.md`, deleted v1.49.0). |
| `docs/CA_058_of_2025_Singapore_Airlines_Staff_Members_Agreement.pdf` | The full Staff Collective Agreement 2025–2027, uploaded by the owner (2026-10-07). Clauses 34–36 cover IFA, turnaround and meals; salary and taxi references also use clauses 26, 37 and 38. See `docs/LOGIC.md`. |
| `docs/_reference_rosters/` | The owner's real monthly roster + menu PDFs (2024–2026) and the menu corpus pair — `menu/sq_main_courses.json` (the v1.60.5 adopted snapshot) with `menu/sq_main_courses_archive_2024-2026.json` (the 2024–2026 corpus, kept building on) and `menu/extraction-digest.md` (the rulings digest) — committed fixtures `roster-real`/`roster-calendar` read directly (renamed from `_inbox/`, owner order 2026-10-07). |
| `README.md` | Human overview. |
| `docs/STANDING_RULES.md` | Universal agent conduct: scope, safety, quality bars, verification, reporting. |
| `docs/UI_UX_DISCIPLINE.md` | Binding UI rules: typography rungs, colour tokens, spacing, shapes, motion, regression discipline. |
| `docs/REPO_RULES.md` | This file. |
| `docs/HANDOVER.md` | Project memory: history, decisions, known gaps, dead ends. |

The shipping frontend has **no runtime bundler or build step**; behaviour tests live in `tests/` (jsdom — see **Testing** near the end).


---

## localStorage keys

| Key | Purpose |
|---|---|
| `crewAssist.profile` | Onboarding profile (name, rank, gender, …). |
| `crewAssist.theme` | `'light'` or dark. |
| `crewAssist.prefs` | `{ autoScroll }` (autoscroll toggle UI was removed). |
| `crewAssist.devMode` | `'true'` / `'false'`. |
| `crewAssist.rates` | Device override of `rates.json` (including meal windows). Absent → use shipped file. |
| `crewAssist.hideWhatsNew` | `APP_VERSION` if the user ticked “Do not show again” for that stamp. |
| `crewAssist.wnSeen` | Version stamp last marked seen via the What’s New checkbox; the WN delta = every `APP_CHANGELOG` entry newer than it (v1.35.0). |
| `crewAssist.calcUi` | Calculator interface mode: `default` (absent/unknown) \| `manual` \| `advanced` (developer mode only). |
| `crewAssist.motion` | Motion preference (v1.45.0): `reduced` \| `full`; absent → follow the OS Reduce Motion switch (`prefers-reduced-motion`). |
| `crewAssist.recentFlights` | Last 5 successful menu lookups `{ flight, date }`. |
| `crewAssist.ratesCheckedAt` | Timestamp of the last successful network rates check (shown in the status popover; v1.26.0). |
| `SQ<flight>:<date>:CABINS`, `SQ<flight>:<date>:<cabin>` | Saved SQ payloads: cabin schedule + per-cabin menus, `{timestamp, data}`. Menus cache with a 6 h freshness TTL but serve stale forever offline; pruned to the 5 recent flights (v1.26.0 formalised the CABINS key + prune). |
| `crewAssist.spotMainDone` | `'1'` when the main spotlight tour was carried to its Done (v1.49.2 key; v1.50.0: the LEGACY MIRROR — the earnings-archive pin and the welcome-restore door read it; `caSpotMarkDone('main')` writes it alongside the store). Skip and Escape leave it unstamped. The v1.49.0/1.49.1 key `spotMainSeen` (stamped on ANY end in v1.49.0) is retired and wiped on load. |
| `crewAssist.spotDone` | v1.50.0 per-walk completion store — JSON `{ <tourId>: <cv> }`, one entry per walk carried to its Done, stamped at the walk's content version (`cv` on its `CA_SPOT_TOURS` entry). A walk reads done when the stored cv matches the current one; bumping a cv retires the check and re-invites for main. The legacy `spotMainDone` materializes into the store at main's current cv on first read. |
| `crewAssist.spotMainDeclined` | `'1'` when the crew declines the tour INVITATION (v1.50.0) — permanent, separate from completion, surviving cv bumps. The prompt never renders again; the tour stays one tap away in Settings; the main row honestly reads not-done. |
| `crewAssist.lastBackupAt` | Timestamp of the last **full backup** export (v1.41.0: the earnings JSON extract no longer stamps it — only Settings → Data Management → Export backup does); read by the backup nudge. |
| `crewAssist.backupNudgeSnoozedAt` | Timestamp of the last nudge snooze (2-week quiet period). |
| `crewAssist.upcoming` | Roster-remembered upcoming flights `{ '<monthKey>': [{ fn, dep, arr, ymd, std }] }`, positioning excluded (v1.28.0). |
| `crewAssist.archive` | The earnings archive: saved calculation snapshots `{ id, savedAt, monthKey, sectorDate, flightType, stationDisplay, amount, snapshot }`. |
| `crewAssist.dutyDays` | Roster-remembered duty days (month-replaced like `upcoming`); drives the calendar's duty pills and timeline (v1.39.0 B6). |
| `crewAssist.allFlights` | Never-pruned roster flight store (leg times, aircraft, report times) — the calendar's live-pricing fallback across months. |
| `crewAssist.manualEdits` | Counter of hand-edits to fetched sectors; at 2 it arms the one-time Manual-mode nudge. |
| `crewAssist.nudgedCalcUi` | `'1'` once the Manual-mode nudge has been offered. |
| `crewAssist.manualCards` | Counter of fully hand-typed calculator cards; at 2 it arms the one-time roster-import nudge. |
| `crewAssist.nudgedRoster` | `'1'` once the roster-import nudge has been offered. |
| `crewAssist.installHintDone` | `'1'` once the install-as-PWA hint has been shown. |
| `crewAssist.ratesUpdatedAt` | Timestamp of the last rates *edit* on this device (honest staleness display, v1.33.0). |
| `crewAssist.nudgeDismissed` | Map of `fn\|ymd` → 1 for menu-nudge dismissals (v1.28.0). |


---

## Known environment hazards

This sandbox has specific, repeatable failure modes. Each of these has bitten
at least once.

- **Mid-turn file corruption (2026-09-25, once):** during a run of `edit_file` calls, `index.html` grew spliced lines (`document.getElementById('chat-input').vaER PDF IMPORT`), a garbled comment, a mangled airports entry and 22 duplicated lines past `</html>` — byte-level tearing, not a bad text match, and `node --check`-style parsing caught it (`Unexpected identifier 'PDF'`). Recovery: `git checkout HEAD -- <file>`, re-apply the edits with **python count-asserted replaces**, then verify — parse every inline script (`new vm.Script(code)`), `git diff | grep ^@@` to audit hunk locations, and grep the corruption signatures. After any bulk edit session, run the parse + hunk audit before committing.
- Rebasing `arena` onto a stale `main`.
- Parallel `HANDOVER.md` search/replaces.
- `must(old, new, 2)` treating `2` as a label.
- `node --check` with `'\\n;\\n'.join` (checker SyntaxError).
- Calling cifp from the browser / this sandbox (CORS / TLS EOF).

---
