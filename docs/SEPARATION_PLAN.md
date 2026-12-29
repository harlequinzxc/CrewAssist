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
