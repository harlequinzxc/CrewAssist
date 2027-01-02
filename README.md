# CrewAssist

An **unofficial** Progressive Web App for Singapore Airlines (SIA) cabin crew: a mobile-first, chatbot-style assistant for inflight and layover allowance calculations, roster reading, and live digital inflight menus. Calculation rules draw on the Staff Members' Agreements and owner rulings — the 2025 agreement (Clauses 34–36) today, the 2022 agreement for older duties; both PDFs live in `docs/`, and every duty prices with the agreement of its day.

## Docs

- [`docs/GETTING_STARTED.md`](docs/GETTING_STARTED.md) — concise current maintainer orientation, setup and known limitations
- [`docs/HANDOVER.md`](docs/HANDOVER.md) — detailed handover and project history
- [`docs/STANDING_RULES.md`](docs/STANDING_RULES.md) — universal agent conduct: scope, safety, quality bars, verification, reporting
- [`docs/UI_UX_DISCIPLINE.md`](docs/UI_UX_DISCIPLINE.md) — the binding UI rules: typography rungs, colour tokens, spacing, motion
- [`docs/REPO_RULES.md`](docs/REPO_RULES.md) — how work lands: branch strategy, safe commands, build/test/release mechanics
- [`docs/LOGIC.md`](docs/LOGIC.md) — the COP/IFA/LMA formulas, coefficients and rules
- [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md) — the SQ inflight-menu API map
- [`docs/LMA_RATE_SHEETS.md`](docs/LMA_RATE_SHEETS.md) — the owner-supplied yearly meal-allowance sheets (wef 01 Jan 2024 / 2025) behind the period pricing
- [`docs/FEATURE_TOUR.md`](docs/FEATURE_TOUR.md) — the spotlight feature tour's contract: engine rules, firing doors, every walk's copy verbatim
- [`tests/README.md`](tests/README.md) — the test-suite contracts and conventions

Saved flights show qualifying Singapore reports and arrivals for after-hours transport. For arrivals, end duty is treated as landing plus 30 minutes; landing at 2230H–0530H inclusive therefore corresponds to end duty at 2300H–0600H inclusive.

## Features

The **Check Singapore weather** chat chip opens a Singapore-only forecast,
station observations and observed rain-radar history. The radar has playback,
forecast groups can be expanded, and station readings can be searched. The
map adapts to the selected theme. No location permission is needed. Data refreshes while the sheet is open and resumes after reconnecting;
unavailable, expired and untimestamped information is labelled. Radar imagery
comes from NEA's data.gov.sg API; forecast and observations use Check Weather
SG's service. Map tiles come from OpenStreetMap. These online services can fail
or change independently; station observation timestamps are not supplied by
the Check Weather SG endpoint. The radar overlay is approximate.

The monthly salary graph’s Net view marks net after recorded expenses; the
bar itself remains estimated net before expenses. Its compact legend uses
Salary, Allowances and Net− (net after expenses).

The app restricts page zoom from touch gestures; this limits users who rely on zoom to read. Browser and accessibility settings can override viewport restrictions. The menu-photo viewer retains its own pinch-to-zoom and the printer retains its zoom controls. Backup restore uses keyboard-operable picker buttons; calendar month and earnings filters expose their actions and selection states. Roster review disclosures and saved-entry inspection are keyboard accessible; automated checks do not replace phone or screen-reader testing.

Important profile, rates and earnings changes report storage failures rather than claiming success. Menu lookup remains usable if offline caching fails and warns that the menu was not saved; preference and tour-choice failures are also reported. Backup export reports storage-read or delivery failures; expired-menu cleanup retries when storage refuses removal. Failed undo actions remain retryable while the undo is available.

- **Next-flight card** — a rostered flight remains visible until its scheduled arrival in the destination’s time zone. A leg mistakenly removed by an older version can be recovered from a complete stored roster while it is in the air; already-deleted menu data cannot be recovered automatically.

- **Chat assistant** — natural commands (`cop sq802 6 oct sq807 8 oct`) and quick keywords (`menu`, `print`, `IFA`, `LMA`, `COP` / `total`), typing dots before every bot line, animated cards; inputs lock while the bot works. Typed calculator commands use roster-printed flight durations or UTC schedule timestamps; missing durations must be checked rather than inferred from local clocks. Dates can include an explicit year and invalid dates are rejected; single-flight menu commands confirm the interpreted date. Same-day typed LMA and COP commands include matching overseas transits, with meal eligibility still determined by the existing arrival-to-report rule.
- **COP / IFA / LMA calculator** — day-by-day layover and turnaround allowances per [`docs/LOGIC.md`](docs/LOGIC.md), coefficients from `rates.json`. Per-sector **Fetch** from flight number + date, a trip bar with **Fetch all** and per-leg Retry, Direct US / Paxing / Shuttle toggles, Default / Manual / Advanced interfaces, plain-English Flight Overview summaries. Prefilled fields identify roster, SQ schedule or typed-command sources; edited fields no longer retain the original attribution.
- **Roster PDF import** — the monthly Crew Roster Report PDF read entirely on-device (pdf.js from CDN, nothing uploaded). Trips chained and prefilled (same-day pairs → turnarounds, back-to-back pairs → one 4-sector day, >6h ground → layovers — heuristics in [`docs/LOGIC.md`](docs/LOGIC.md)); one-shot Build for editable cards, **Calculate all** without adding cards to chat, multi-month stitching, compact, keyboard-accessible Changes, Needs attention and trip disclosures, and indexed matching for batch saves. Uncalculated trips can be opened directly in editable cards without reattaching the roster. Storage failures are reported and incomplete imports never offer earnings removals; existing roster stores and saved earnings are not overwritten by normal changes when their stores cannot be read. Unreadable input is reported honestly, never guessed.
- **Roster calendar** — grouped duties retain their flights across an airport change, and re-importing a roster refreshes cached flight details. Month grid of duty pills (one seamless capsule per multi-day run), today accent, tap-to-select detail timelines; each duty labels saved, estimated or unavailable earnings and opens its details by touch or keyboard. Flight time uses the printed roster or an identified positioning estimate, never a guess from different airports’ local clocks. The calendar prepares flight history once per timeline, and the **Passport** page shares a fresh roster snapshot when tallying flown legs (all-time or by year); Passport identifies imported rosters as its source and warns that records may be incomplete; its camera asks which year to capture and photographs the hero card as a shareable PNG that matches the screen exactly.
- **Earnings archive** — saved flight details offer a read-only, all-ranks comparison under Earnings by rank where the snapshot supports it, using the device’s applicable rates; equivalent ranks share a row only when their rates match, unavailable rates and missing details are labelled rather than shown as zero, and saved totals and profile are unchanged. Missing saved amounts are marked unavailable and a warning notes that aggregate figures may be incomplete; true zero remains zero, including earnings imports and CSV exports. Saved flight rows open with a keyboard. Rendering reuses a temporary per-refresh snapshot and indexed roster matching for large histories. Qualifying saved flights show after-hours transport in their overview, breakdown and list icon when qualifying report or Singapore arrival times are available. The overview explains each qualifying time in a separate paragraph; the breakdown lists report or landing and end-duty times, the per-event rate and a separate COP exclusion line. Reports and arrivals count separately in saved-flight details; the monthly salary calculation remains report-only. Saved-trip insights identify their archive-based counts, dates and gaps without presenting them as confirmed flying days or time off. Updated rosters can be reviewed against saved earnings: choose which unmatched entries to remove, with available flight numbers, an in-place saved-data inspector and Undo; incomplete rosters never offer removals. Saved flights are grouped by month with totals, averages, projection and vs-last-year context, a twelve-month chart, Best / Low / In-progress badges, insight cards, search and delete-with-undo. Month insights compare scheduled roster work hours against 8½ working hours in a Singapore weekday job (9½ hours less a one-hour lunch) and estimate earnings per work hour; missing roster or holiday data is identified rather than guessed. Work hours and estimated earnings per hour lead the four visible Month insight cards in both modes; remaining cards open with Show all. Tap Work hours to explore a monthly flying-versus-office history in a sheet, cycling only through roster years; YEAR SUMMARY opens on demand from the Year card with COP, gross, estimated net and scheduled flying hours. Both explain uncertain coverage rather than assuming records are complete. The office comparison uses the included Singapore holiday table (2023–2027); years without the required holiday data show an incomplete comparison, not a guessed figure. The salary chart has a compact G/N switch for gross and estimated net after CPF; its legend separates salary plus fixed items from flying allowances and matches the unselected bars. The title, G/N switch and peak share the heading space evenly. Months beyond known roster coverage without saved earnings are flat and labelled “No data yet”, not assumed zero pay; saved later earnings remain visible. A chart tap focuses the graph and folds the selected month. A camera captures any year on record as a shareable year card (chart included, both themes, works offline).
- **Feature tour** — a spotlight walkthrough system: eight short walks (one per feature) in Settings → Feature tour, each lighting one target at a time; the main walk is offered once on first run or via `tour` / `help`, skippable at every step, and nothing saved is ever touched. A late Settings-sheet shift on the final main-tour step is corrected unless the user has started interacting.
- **Inflight menu viewer + printer** — live SQ menus via the Vercel proxy, cabin / sector / cuisine filters, editorial course cards with photos; the print sheet offers Elegant / Compact presets (A4 / A6), a page-scaled preview and PNG / JPEG / Word export. The upcoming-flight card, Inflight Menu search and viewer can also prepare separate plating-reference PNGs per meal service, with cabin checkboxes and sector, service and dish selection with a selected-item count, collapsible services and preparation progress, two-column rows with balanced dish names above aligned photographs and descriptions, including room for longer text; snacks start unchecked (following Compact printer rules) but can be selected; missing photos are labelled, and uncertain viewer, dish or cabin matches are flagged in the saved image. Closing the printer opened from a viewer returns to that flight’s menu. Preparing photos needs a connection; unavailable and unverified photos are labelled in the preview images. Save or share the resulting images through the phone.
- **Offline menu archive** — the last successful menus stay viewable offline with an honest offline badge; stale entries pruned, aging backups flagged.
- **Design system** — SIA Navy, Charcoal and Gold; glassmorphic bubbles and bottom sheets; animated starry sky; Lucide icons throughout — no emoji.

## Tech Stack

- **Frontend:** HTML5, CSS3, vanilla JavaScript. Almost all UI and logic is a single `index.html`. Tailwind ships as a **compiled stylesheet** (`tw.css`, rebuilt from `tw.config.cjs` — no CDN runtime); Lucide icons.
- **Backend / proxy:** `api/weather.js` proxies only fixed weather sources with bounded responses and no caching; `api/sq.js` handles SQ `getcabin` and `menu`, with a shared server-side cache. The viewer displays official images directly; `api/menu-photo.js` provides a constrained same-origin photo transport for image exports, with PNG and JPEG validation. Browser-only fallback works only where SQ permits cross-origin reads.
- **Data:** airport IATA list and regions inlined in `index.html`. `rates.json` is a timeline of period snapshots (network-first) — a duty prices with the agreement in force on its day; developer mode can save device overrides (which win for every date) and export/import JSON.
- **Architecture:** installable PWA (service worker, web manifest). The worker precaches the shell, `rates.json`, `ops.json` and the CDN runtime deps with retries, and runs network-first for documents, rates and the ops switch. `APP_VERSION` shows on onboarding — a deploy mismatch means cache, not code. `APP_CHANGELOG` (newest first) drives both the What's New overlay and Settings → Changelog, which is the record of what changed and when.

## File Structure

- `index.html` — UI and the main coordinators for chat, calculations, roster import, calendar, earnings, menus and printer; selected helpers are in the versioned scripts below.
- `weather-v2.js` / `api/weather.js` — the Singapore weather sheet and its fixed-source, no-store transport; `weather-v1.js` remains available for older cached pages.
- `lma-date-format-v1.js`, `display-format-v1.js`, `input-parsing-v1.js`, `allowance-brackets-v1.js`, `roster-matching-v1.js`, `ifa-rank-v1.js` — versioned, precached helper scripts; their interfaces and safety boundaries are in `docs/SEPARATION_PLAN.md`.
- `manifest.json` & `sw.js` — PWA install and cache.
- `tw.css` & `tw.config.cjs` — the compiled Tailwind stylesheet and the config that rebuilds it (rebuild when class names change; the Tailwind CLI rides `tests/smoke/node_modules` because the repo root stays package-free by convention).
- `rates.json` — the rates timeline: period snapshots of IFA modifiers and LMA region rates, newest last (fetched network-first).
- `api/sq.js` — JSON proxy to SQ `POST …/api/getcabin` and `…/api/menu` (avoids CORS / WAF issues).
- `icons/` — transparent dart for in-app (`logo-192.png`, `logo-512.png`); navy + gold PWA icons (`app-icon-180/192/512.png`).
- `docs/` — all written matter: `LOGIC.md` (formulas), `HANDOVER.md` (agent handoff), `STANDING_RULES.md` (universal agent conduct), `UI_UX_DISCIPLINE.md` (binding UI rules), `REPO_RULES.md` (branch/commit/test/ship mechanics), `API_REFERENCE.md` (SQ API), `FEATURE_TOUR.md` (the spotlight tour contract), `LMA_RATE_SHEETS.md` (the yearly meal sheets), `_reference_rosters/` (the owner's real roster/menu PDFs the regression suite reads), and the full Staff Members' Agreement PDFs (CA 057/2022, CA 058/2025) plus `ROSTER_CODES.pdf` — Clauses 34–36 cover flying and meal allowances; salary and transport references also use clauses 26, 37 and 38.
- `tests/` — the jsdom behaviour suite plus `tests/smoke/`, the real-Chromium browser rig (`cd tests && npm ci && npm test`; see `tests/README.md`).
- `README.md` — this overview.

## Maintenance

The staged extraction map and its safety boundaries are in [`docs/SEPARATION_PLAN.md`](docs/SEPARATION_PLAN.md).

Display helpers live in `lma-date-format-v1.js` and `display-format-v1.js`;
the app loads them before its main scripts and precaches them for offline use.
Input parsers also live in `input-parsing-v1.js`. Allowance bracket lookup lives in `allowance-brackets-v1.js`. Roster grouping and saved-entry identity live in `roster-matching-v1.js`; the rank/first-solo decision lives in `ifa-rank-v1.js`.
These versioned filenames are immutable: a future change needs a new filename
and matching script, cache and test updates. Calculator formulas are unchanged.

## Setup & Running

1. Clone the repository.
2. Frontend only: serve the root (e.g. `npx http-server` or `python3 -m http.server`).
3. Proxy / live menus: Vercel CLI (`npm i -g vercel`) then `vercel dev`.
4. Use a mobile viewport (or a phone) — the UI is built mobile-first.

Install as a PWA from the phone browser. What changed and when: the in-app changelog (Settings → Changelog).

## Tests

`tests/` holds the jsdom behaviour suite — it boots the real `index.html` in a fake browser and asserts the feature contracts. `tests/smoke/` is the real-browser layer — it boots the app in actual Chromium and checks boot health, release stamps, What's New and the headline calculation semantics. Run: `cd tests && npm ci && npm test` for the suite, `cd tests/smoke && npm ci && node run.js` for the smoke. Suite and assert counts are not recorded here — the run-all summary is the live source of truth. The real-roster regression tests read every PDF in `docs/_reference_rosters/`, so a fresh clone runs the full suite out of the box. New features bring their test block; intentional behaviour changes update the matching block in the same sitting. Details and conventions: [`tests/README.md`](tests/README.md).
