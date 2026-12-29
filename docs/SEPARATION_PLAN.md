# Incremental code separation map

The aim is safer review, not a different app. Keep `index.html` as the UI
and coordinator; use small local classic scripts loaded in a documented order.
Do not move formulas and change their rules in the same release. Each shipped
script gets an immutable versioned URL and service-worker precache entry, so a
cached older page cannot receive incompatible code under the same URL.

## Inventory and extraction sequence

1. **Formatting:** `formatLmaDay` is already in `lma-date-format-v1.js`.
   Candidates `formatHoursHM`, `formatMoney` and `archWorkFmt` accept values
   and return text, with no DOM or storage. Check the exact output for zero,
   rounding, negative, invalid and large values before moving them. Exercise
   calculator summaries, saved flights, charts and offline reopening.
2. **Parsing and validation:** `parseDuration`, `parseHmToMinutes` and
   `normSqFlight` have no DOM/storage dependency. Preserve their different
   accepted formats and invalid-input behaviour; do not combine them merely
   because they look similar. Natural-command parsing depends on today's local
   date and must keep its clock and year rules. Exercise typed commands and
   fetching in a browser, not only direct calls.
3. **Pure calculation:** `getBracketMultiplier` accepts brackets and hours,
   sorts a copy and returns a multiplier. It is a bounded starting point for
   separating calculation logic, with exact boundary and custom-rate tests.
   `computeCardResultsCore` is *not* presently pure: it reads card elements,
   profile, period rates and other global state. Do not move it wholesale or
   change the 2022/2025 agreement, bonus, rounding or eligibility rules.
4. **Data preparation/matching:** `archiveSignature` is pure. `rosterChainTrips`
   transforms roster sectors without accessing storage or the DOM, but is
   consequential for duty grouping and meal eligibility; retain exactly the
   same ordering, errors, local-date handling and object shapes. Archive writes,
   deletion choices and snapshot guards stay in the coordinator. Test real and
   synthetic rosters, cross-month trips, duplicates and incomplete batches.
5. **UI/storage reassessment:** `persistArchive`, `rosterPrefillCard`, the
   sheet/focus helpers and tour stage handling touch shared state, DOM, timers
   or localStorage. Move only clearly bounded code after mapping callers and
   failure/rollback semantics; retaining tightly coupled coordinators is an
   intentional option. Never split backup/restore transaction steps or focus
   management merely to reduce HTML size.

## Release and test guardrails

- Extract exact existing implementations before attempting any improvement.
- No rate, formula, interface, copy, calculation or persistence-rule change
  in an extraction release. Retain a separate baseline for parity checks.
- Browser loads the real local files; jsdom uses their actual contents in
  document order. Update the smoke server and test harness deliberately.
- Precache each immutable first-party script; test a real service-worker
  installation and an offline reload as well as cached-version compatibility.
- Per release: focused edge-case and workflow tests, full regression suite,
  full browser smoke, release stamps, documentation, fetch/compare, commit,
  push. Keep each step independently reviewable and revertible.

## Completed rounds and remaining boundaries

- **Formatting:** `lma-date-format-v1.js` and `display-format-v1.js` now
  contain the unchanged date, money, duration and work-hours display helpers.
- **Parsing:** `input-parsing-v1.js` contains the unchanged duration, clock and
  flight-number parsers. The natural-command parser remains in the page because
  it depends on the current local date and is tied to routing and prefill.
- **Calculation:** `allowance-brackets-v1.js` contains the unchanged pure
  bracket lookup. The complete IFA/LMA calculation has **not** been separated:
  `computeCardResultsCore` reads DOM controls, global profile and current rate
  engine, while `computeCardResults` temporarily swaps dated rates and restores
  them in a `finally` block. Splitting that core safely requires first defining
  an explicit input snapshot and comparing complete result/detail/archive
  payloads across real and boundary fixtures. Moving it verbatim to another file
  would only relocate the coupling and would not make it pure.
- **Matching:** `roster-matching-v1.js` contains unchanged roster grouping and
  saved-entry signatures. Storage and reconciliation confirmation stay in the
  page. Real and synthetic PDF rosters, cross-month duties and unchanged versus
  selected removals remain regression obligations.

## UI and storage reassessment

| Area | Current coupling / decision | Minimum protection before a future move |
|---|---|---|
| Earnings writes | `persistArchive` reads/verifies localStorage and alerts; save and undo callers depend on its Boolean result. **Keep together for now.** | Thrown and silent write refusal, stale review, undo retry, multi-entry saves and existing data retained. |
| Full backup restore | `backupPrepareData`, `applyFullBackupData` and `restoreFullBackup` share validation, the fixed key list, snapshot, verification, rollback and recovery-export state. **Do not split the transaction across files just for size.** | Invalid inputs, partial writes, silent failures, failed rollback, recovery export, onboarding and live browser restore. Storage cannot guarantee atomicity. |
| Sheet/focus management | Focus stack, inert/hidden filters, keyboard listener and delayed close/glide timers work across nested sheets. **Keep as one shared coordinator for now.** | Stacked overlays, Tab/Shift-Tab, focus return, close/reopen races, reduced motion and screen-reader/device checks. |
| Calculator card and prefill | Rendering, event binding, sector rebuilding, source labels and validation exchange element IDs, events and mutable state. **Do not extract the renderer separately yet.** | Manual/roster/fetch paths, date cascades, paxing and transit, source changes, four-sector cards, calculate-all and no tutorial cards. |
| Feature tour | Stage snapshots include sheets, chat children, scrolling, menu caches and recent flights. **Keep the stage-revert coordinator intact.** | Done/Skip/Escape, every walk, sheet restoration, saved-menu restoration and final step staying visible on phone. |
| Menu cache | `saveMenuCache` combines a best-effort write and verification with a once-per-session warning. **Keep in app coordinator until UI notification is explicitly injected.** | Fresh/stale/offline data, thrown and silent refusals, no false network error, printer/viewer return and photo workflow. |

The extraction phases therefore establish safe boundaries rather than claiming
that all app logic is now independent. Any later extraction of a coupled area
needs its own design and parity tests; no allowance or data-safety rule should
be changed in that same release. The immutable helper filenames must remain
available to older cached pages. Current service-worker tests cover installation
and offline reload; a synthetic mixed-version upgrade browser fixture now checks an older cached
shell upgrading and reopening offline. This does not cover every historical
release; do not retire helper URLs without further compatibility review.
