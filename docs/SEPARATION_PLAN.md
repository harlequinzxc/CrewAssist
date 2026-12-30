# Incremental code separation map

The aim is safer review, not a different app. Keep `index.html` as the UI
and coordinator; use small local classic scripts loaded in a documented order.
Do not move formulas and change their rules in the same release. Each shipped
script gets an immutable versioned URL and service-worker precache entry, so a
cached older page cannot receive incompatible code under the same URL.

## Original inventory and extraction sequence

This is the original staged scope, not a promise to remove every function from
`index.html`. All five stages were completed through the reassessment below;
the coupled areas explicitly left in place are future work, not extracted code.

1. **Formatting:** `formatLmaDay` is already in `lma-date-format-v1.js`.
   The extracted `formatHoursHM`, `formatMoney` and `archWorkFmt` accept values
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
  `ifa-rank-v1.js` also contains the unchanged rank/first-solo decision with
  the profile passed explicitly. `computeCardResultsCore` reads DOM controls, global profile and current rate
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

## Helper reference for maintainers

These are **classic scripts**, not modules. Their named functions are available
in the page's global script scope; the main inline app calls them directly.
`index.html` loads them in this order before the main app: date formatting,
display formatting, input parsing, bracket lookup, roster matching, and rank
selection. They have
no dependency on another extracted script. Preserve the document order and
function names when changing integration. The source functions themselves are
intentionally not re-annotated: versioned URLs are immutable even for comment
edits, because installed older pages may continue to reference them.

| File and entry points | Input / output and important existing behaviour | Primary checks |
|---|---|---|
| `lma-date-format-v1.js`: `formatLmaDay` | A `Date` is read in the browser's **local** timezone and returned as `DD Mon YY`. It is a display helper, not a date parser or timezone converter. | `tests/lma-date-format.test.js`; saved-flight breakdown in `tests/smoke/lma-format-offline.js`. |
| `display-format-v1.js`: `formatHoursHM`, `formatMoney`, `archWorkFmt` | Decimal hours round to minutes; money converts with `Number`, emits `$0.00` for non-finite values, and otherwise formats two decimals; work minutes round to whole minutes and omit a zero-minute suffix. Preserve existing coercion and negative-value behaviour rather than assuming these are validators. | `tests/display-format.test.js` and calculator/archive browser workflows. |
| `input-parsing-v1.js`: `parseDuration`, `parseHmToMinutes`, `normSqFlight` | Duration accepts compact or colon-separated hour/minute digits, rejects minute values above 59 and zero duration, and returns decimal hours or `null`. `parseHmToMinutes` requires a colon but **does not range-check** the hour or minute fields; it returns minutes or `null`. Flight normalization returns the extracted digits or `''`; do not silently tighten these legacy contracts during a move. | `tests/input-parsing.test.js` and typed-command/browser workflows. |
| `allowance-brackets-v1.js`: `getBracketMultiplier` | Copies and sorts the supplied brackets by `maxHours`, treats null maxima as open-ended, and picks the first inclusive upper bound; returns numeric multiplier or `1` if no bracket matches. This lookup is not the complete calculation engine. | `tests/allowance-brackets.test.js`, existing rate/allowance regression and browser calculations. |
| `roster-matching-v1.js`: `rosterChainTrips`, `archiveSignature` | Groups the supplied sectors in their supplied order, may merge qualifying same-day turnarounds up to four sectors, and returns trip objects with validity/reasons and per-visit stations. It uses the sector local date/time strings in `Date` calculations, not a timezone database. Signature joins month, sector date, flight type and station display with `|`; it is a comparison key, not a unique database identifier. | `tests/roster-matching.test.js`, roster real/PDF/reconcile/calendar suites, typed-transit suite. |
| `ifa-rank-v1.js`: `ifaRankForProfile` | Takes the profile and flight date explicitly; preserves the existing local-date, 24-month junior tier and invalid-input behaviour. The wrapper still reads the current app profile. | `tests/ifa-rank-prototype.test.js`, calculator golden/roster cases and browser rank workflow. |

### Changing or adding a helper safely

1. Preserve the existing versioned file. For a change, add a new versioned
   filename and switch the current page to it; keep old assets available for
   old pages. Treat this as an app change, including version/cache bumps.
2. Update `sw.js` first-party `ASSETS`; installation uses `cache.addAll`, so a
   missing required file prevents a complete shell install. Update the jsdom
   loader `tests/_harness.js`, explicit routes in `tests/smoke/server.js`, and
   the two standalone worker test servers when the new file is required. Keep
   harness load order the same as `index.html` and use callback substitution
   when embedding source (replacement strings interpret dollar sequences).
3. Extend focused tests and real workflows before moving logic. Do not mix an
   extraction with a change to allowance, validation or persistence rules.
   Run the full suite and browser smoke after release stamps are updated, plus
   `node tests/smoke/lma-format-offline.js` and
   `node tests/smoke/cache-upgrade.js`. The latter models one synthetic upgrade;
   it does not prove compatibility with every cached release.
4. Check inline and external JavaScript syntax, the HTML size and
   `openMenuPrinter` guards, `git diff --check`, and release documentation.
   Check the remote branch before committing and pushing the completed step.

For setup, install dependencies in both `tests` and `tests/smoke` as described
in `tests/README.md`. Tests are not a substitute for checking live SQ photos,
phone gallery save/share, or real screen-reader and device behaviour.

## Calculator boundary: pre-extraction inventory

The following is a map and a baseline, **not an extracted calculator**. The
current public path is `computeCardResults(id, mode)`; it snapshots engine
rates, picks a period using `cardPeriodYMD`, applies the period, calls
`computeCardResultsCore`, attaches the period to result/detail/archive payload,
and restores the original engine in `finally`, even if calculation throws.
Callers include individual summaries, roster batch calculation, and calendar
calculation. Preserve the wrapper's synchronous restoration contract.

The core's effective inputs are more than its two arguments:

- Card state: mode; flight type and sector count; per-sector flight number,
  date, duration, direct-US and paxing controls; sector DOM attributes for
  airports and source details; station IATA, arrival/departure dates and times,
  stopover control and the number of rendered station blocks. Some inputs are
  optional; validation and partner-duration fallback live in other functions.
- Profile and effective rank, including first-solo date; selected agreement or
  device override; IFA rank rates, buffers, multipliers, brackets and bonus;
  region/airport lookup, meal windows and rates; local date/time interpretation.
- Payload construction reads the first flight date, airport attributes and duty
  end from the card; it creates an ID and save timestamp. The current core also
  builds display HTML and a structured detail snapshot, not just numbers.

Observable outputs include raw unrounded IFA/LMA/grand totals, formatted detail
HTML, turnaround/rate-missing flags, structured sector/station/meal details,
period notes, and the proposed archive payload (including its frozen detail).
No write to the archive is performed by calculation itself. A future pure-core
proposal must describe how each of these inputs and outputs is captured and how
HTML/payload generation is handled, and must preserve invalid-input behaviour.
It must not alter formulas, rates, rounding, timing, or saved data in the same
release. Moving the function unchanged into a separate file does not remove its
DOM/global coupling.

`tests/calculator-parity.test.js` compares full outputs with the checked-in
pre-extraction fixture for twelve fixed manual cases, including historical and
current periods, paxing, direct US, turnaround, a missing rank, an unknown
airport, a meal boundary on either side, IFA-only, LMA-only and combined modes.
Only generated `id` and `savedAt` fields are omitted; clock and timezone are
fixed. It also checks rate-engine restoration on normal and exceptional calls
and pins independent historical and meal-boundary totals. These golden cases
are a guard, not an independent proof of correctness. Real roster/PDF batch
comparisons and broader worked examples remain necessary; the baseline must not
be automatically rewritten to make a proposed extraction pass.

### Test-only snapshot experiment

`tests/helpers/calculator-snapshot-prototype.js` is a prototype used only by
`tests/calculator-snapshot-prototype.test.js`; the shipped application does not
call it. It represents mode, card type/count, sector controls and route/time
attributes, station controls, duty-end attribute, seeded profile, rate timeline,
engine state and fixed clock/timezone metadata. A separate fixture rebuilds the
card and restores the sampled state, then both instances use the **existing DOM
calculator**. Twelve full-output comparisons include two/four sectors, two
stations, historical and overridden rates, airport metadata, duty end, a meal
boundary, missing rank and invalid airport. Negative controls show that a
changed duration or route attribute changes the compared result.

This is not yet a pure calculator and is not proof that the snapshot is
complete for every runtime path. In particular, the test fixtures deliberately
synchronize stored and active profiles, use a fixed Singapore clock and share the
app's current lookup tables and helper code; card reconstruction itself still
uses UI rendering and events. It does not simulate every roster-prefill shape,
missing DOM element, invalid/custom rate, device timezone, or clock fallback.
Before production extraction, design a versioned input contract for those cases,
separate deterministic calculation from payload IDs/timestamps and rendered
HTML, and compare against the frozen baseline and real roster/browser paths.
Do not ship the prototype or treat two executions of the same core as an
independent calculation oracle.

`tests/calculator-snapshot-rosters.test.js` also rebuilds and compares 17
roster-prefilled cards from the December 2026, January 2027 and February 2027
reference PDFs. It exercises the real parser and prefill, but still compares
two executions of the same DOM calculator and does not test a phone or every
possible roster. It does not export or record the roster's personal data.

### Rank decision separation

The rank/first-solo decision has now been extracted unchanged into the
immutable `ifa-rank-v1.js`; the existing wrapper supplies `appProfile`, keeping
its original interface. The pre-extraction test-only oracle covers 2,002
profile/date combinations and explicit boundary cases. The remaining IFA/LMA
core is still DOM- and global-dependent; this small step is not a claim that
its formulas or full input snapshot have been separated.
