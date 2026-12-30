# LOGIC.md — Calculation Engine & Business Rules Specification

> **Source of truth for formulas and rules.** Upstream authority: the **Singapore Airlines Staff Members' Agreement 2025 (CA No.058/2025)** — see *The official basis* below. Default coefficients (rank rates, buffers, brackets, LMA B/L/D) ship in `rates.json` as a **versioned timeline of period snapshots** (see *The periods* below); Developer mode can override them on this device (`localStorage`), and publishing a new `rates.json` makes it available to installs without a device override when they fetch it. If this document and the code disagree on *behaviour*, this document wins. If a live rate disagrees with the tables below, the live `rates.json` / device override wins. If this document disagrees with the Agreement, **the Agreement wins** — file the correction.

---

**Menu image export (v1.69.0):** This is a presentation/export feature only. It does not change earnings, duty, hours, flight or menu calculations, or the saved menus. See `docs/API_REFERENCE.md` for photo identity, transport and availability limits.

## 0. THE OFFICIAL BASIS

The IFA, turnaround and meal rules below reference **Clauses 34–36 of the Singapore Airlines Staff Members' Agreement 2025 (CA No.058/2025, ASCA N (120925))**. The historical comparison was recorded on 7 October 2026; the full Agreement is committed at `docs/CA_058_of_2025_Singapore_Airlines_Staff_Members_Agreement.pdf`. The later salary and taxi calculations also reference clauses 26, 37 and 38 (§1.14); not every official rule is modelled:

- **Clause 34 — Incentive Flying Allowance.** Paid per hour flown, in addition to basic salary. Sets the hourly rates by grade (34(2)(a)), the scheduled-duty-period multipliers (34(2)(b)), the delay multipliers based on Actual Duty Period (34(2)(c)), the 85-hour excess rule (34(3)), deadheading (34(4)), positioning (34(5)), diversions (34(6)) and the definitions of duty periods and flying hours (34(7)).
- **Clause 35 — Turnaround Allowance.** $90 per turnaround flight; a 4-sector COP of two consecutive turnarounds earns both ($180). A turnaround is a duty that commences and ends at base with no overnight stop at any overseas slip station.
- **Clause 36 — Meal Allowances.** Reimbursements for meals on duty overseas at a slip station, payable when a meal window falls within duty time (36(2)); duty times run from the scheduled arrival to the **reporting time** for the next departure (36(3)); **a transit of three hours or more earns meals at the transit location, even without an overnight** (36(4)); rates are renegotiated every January (36(5)) — the latest bundled table is **wef 01 Jan 2026**.

Two definitions from Clause 34(7) anchor the math:

- **"Scheduled duty period" (SDP)** — the hours from the scheduled report time at the station where the crew come on duty, ending **30 minutes after scheduled engines off** at the station where the crew take rest. Our engine approximates this with fixed buffers (§1.1): 2.5h added to sectors departing Singapore, 1.5h to sectors departing an overseas station. The buffers encode report-before-departure plus the 30 minutes after engines off; real report times vary slightly per duty.
- **"Scheduled flying hours"** — scheduled departure to scheduled engines off: the block time our engine takes from the roster or the schedule API.

*Verification note: the Agreement copy used for the 7 Oct 2026 comparison has a blank multiplier cell for "Turnaround Flights with SDP ≤ 12 hours"; the 1.3× value our engine uses was confirmed from the owner's original document.*

**Known exclusions — official rules this engine does not yet model** (documented honestly, never silently approximated):

| Clause | Rule | Status |
|---|---|---|
| 34(2)(c) | Delay multipliers based on **Actual** Duty Period (e.g. a ≤12h turnaround delayed past 12h actual → 1.6×) | Not modelled — the engine works from scheduled times only |
| 34(3) | Hours beyond **85/month** paid at **1.5×** the hourly rate (scheduled hours only) | Not modelled — the engine computes per trip; no monthly top-up |
| 34(4) | **Deadheading** credited with the full scheduled flight time of the sectors flown | Not modelled — no deadhead input |
| 34(5) | Positioning for **compassionate reasons or illness** earns nothing | Not modelled — the 0.75 credit applies whenever Paxing is ticked |
| 34(6) | **Diversions** — hours from actual flight time of every sector operated | Not modelled — scheduled times only |

### 0.1 The periods — which agreement prices a duty (v1.57.0)

**Every duty prices with the agreement in force on its day.** The trip's ruling date is **sector 1's flight date** (the report date — a duty that straddles a boundary belongs to the day it started); an LMA-only card reads its first station's arrival date. `rates.json` is a **v2 timeline** — an array of period snapshots, each `validFrom` its date; the engine picks the latest period whose `validFrom` is on or before the ruling date, applies it for that one calculation, and restores the live globals exactly (nothing outside a calculation ever sees a foreign period).

| Period | Agreement (clauses: IFA / turnaround / meals) | IFA ladder (layover) | Turnaround | Paxing | Direct US | LMA vintage |
|---|---|---|---|---|---|---|
| from **2022-01-01** | **CA 057/2022** (35 / 36 / 37) | 1.0× ≤14h · 2.5× ≤18h · 3.0× >18h | flat 1.0× + $90 | **0.5×** | **none** — a flagged sector prices on its bracket | Jan-2024 sheet¹ |
| from **2025-01-01** | **CA 058/2025** (34 / 35 / 36) | 1.3× ≤14h · 2.5× ≤18h · 3.0× >18h | 1.3× ≤12h · 1.6× ≤14h · 2.5× ≤18h · 3.0× >18h | 0.75× | 3.5× | Jan-2025 sheet |
| from **2026-01-01** (latest bundled) | **CA 058/2025** (34 / 35 / 36) | same as 2025 | same as 2025 | 0.75× | 3.5× | wef 01 Jan 2026 (latest bundled) |

¹ Clause 36(5) renegotiates meal rates every January. The owner does not hold the Jan-2022/2023 sheets, so **2022–2024 duties price with the Jan-2024 sheet** (owner ruling; the sheets are recorded verbatim in `docs/LMA_RATE_SHEETS.md`). Before 2022 there is no data at all: those duties price with the **2022 rules** — the earliest known — and the note says so.

**The honest notes.** A result priced with anything other than the current agreement carries a note under the Grand Total — e.g. *"Priced with the 2022–2024 agreement (CA 057/2022) · ULR lump sums not included"* or *"Before 2022 — priced with the 2022–2024 agreement (CA 057/2022)"*. The ULR line is the **owner's ruling 1c**: the 2022 agreement's ULR lump sums ($150/170/190/210 by sector count) are **skipped**, not approximated, and the note says so.

**Overrides win.** A device override (Developer mode → Save) or a flat v1 rates blob is a **single always-current period**: it prices every date and carries no period notes — the standing "device overrides win" rule. Restoring a v2 file through the backup door installs its timeline on that device. Salary modifiers are not period data (defaults fill every period); the dev editor edits the **current** period, and Export keeps the whole timeline (the older periods ride along untouched).

**Not modelled in any period:** the 2022 ULR lump sums above (skipped per ruling 1c) and everything in the exclusions table.

---

## 1. FORMULAS & MATH

### 1.1 IFA — Scheduled Duty Period (SDP)

```text
SDP_sector = flight_time_hours + buffer

WHERE:
  buffer = sgBuffer      IF sector origin is Singapore      (default 2.5 = 2h 30m)
  buffer = stationBuffer IF sector origin is a foreign station (default 1.5 = 1h 30m)
```

**Plain English:** each sector's scheduled duty period equals its flight time plus a fixed buffer for where the sector departs. The buffers approximate the official definition (§0): report before departure, plus 30 minutes after engines off.

### 1.2 IFA — Total Trip SDP (Turnaround only)

```text
total_SDP = Σ (SDP_sector_i)   for all valid sectors i
```

### 1.3 IFA — Multiplier Selection

**Layover (per-sector SDP):**

| Condition | Multiplier |
|---|---|
| `SDP_sector ≤ 14` | 1.3 |
| `14 < SDP_sector ≤ 18` | 2.5 |
| `SDP_sector > 18` | 3.0 |

**Turnaround (TOTAL trip SDP):**

| Condition | Multiplier |
|---|---|
| `total_SDP ≤ 12` | 1.3 |
| `12 < total_SDP ≤ 14` | 1.6 |
| `14 < total_SDP ≤ 18` | 2.5 |
| `total_SDP > 18` | 3.0 |

> **CRITICAL:** turnaround uses the **summed** SDP across all sectors; layover uses each sector's **individual** SDP. This is the single most important asymmetry in the engine. Both ladders are Clause 34(2)(b) verbatim (the "any flight" rows there cover layovers above 14h).

### 1.4 IFA — Multiplier Overrides

```text
IF isDirectUS == true:
    multiplier = directUSMultiplier       (default 3.5, no hour condition — Clause 34(2)(b))

IF isPaxing == true:
    multiplier = paxingMultiplier         (default 0.75)
    SDP is IGNORED entirely
    flight time = own time, else the paired Singapore leg's time
```

**Flight time (v1.40.1, owner order):** the roster prints no time for positioning sectors. A paxing sector with no time of its own uses the same time as its Singapore leg — the flight from Singapore or the flight back to Singapore, whichever carries a time. An own typed or fetched time always wins.

**Precedence:** Paxing and Direct US are mutually exclusive in the UI (§4.2); when both would be true, the paxing branch is evaluated first inside `calcSector`.

> **Owner ruling (2026-10-07): the app keeps the flat 0.75×.** Clause 34(5) credits a positioning crew with **0.75 × the scheduled flying hours**, after which the normal multiplier ladder applies — identical to ours for turnarounds (the shared multiplier commutes), different for layovers (the official reading keeps the bracket uplift; ours pays a flat 75%). The owner has reviewed the difference and ruled the flat multiplier stays as shipped.

### 1.5 IFA — Sector Allowance

```text
Normal:
  allowance_sector = flight_time_hours × base_rate × multiplier

Paxing:
  allowance_sector = flight_time_hours × base_rate × paxingMultiplier
```

### 1.6 IFA — Turnaround Bonus

```text
turnaround_bonus_count = 2  IF flight_type == Turnaround AND is4Sector
turnaround_bonus_count = 1  IF flight_type == Turnaround AND NOT is4Sector
turnaround_bonus_count = 0  IF flight_type == Layover

turnaround_bonus = turnaround_bonus_count × turnaroundBonusAmount   (default 90.00 — Clause 35)
```

### 1.7 IFA — Trip Total

```text
IFA_total = Σ (allowance_sector_i) + turnaround_bonus
```

### 1.8 LMA — Presence at a Slip Station

Duty time at a slip station runs from the **scheduled arrival** to the **report time for the next departure** — Clause 36(3). The engine takes the report time as **one hour before the scheduled departure**:

```text
arrival_boundary   = arrival time (station local)
departure_boundary = departure time − 60 minutes   (the report time)
```

A report before midnight (departure before 01:00) lands negative and simply earns nothing on the departure day.

### 1.9 LMA — Meal Eligibility (Same-Day, including transits)

```text
transit_minutes = departure_boundary − arrival_boundary

meal_earned = (transit_minutes ≥ 180)
    AND (arrival_minutes ≤ meal_window_end_minutes)
    AND (departure_boundary_minutes ≥ meal_window_start_minutes)
```

**Plain English:** a same-day presence earns a meal only when it is a **transit of three hours or more** (Clause 36(4)) *and* the crew were present for the whole window. A 2-hour turn that happens to straddle the lunch window pays nothing.

### 1.10 LMA — Meal Eligibility (Multi-Day)

```text
ARRIVAL DAY:
    meal_earned = (arrival_minutes ≤ meal_window_end_minutes)

FULL DAYS (every calendar day strictly between arrival and departure):
    breakfast = lunch = dinner = true

DEPARTURE DAY:
    meal_earned = (departure_boundary_minutes ≥ meal_window_start_minutes)
```

### 1.11 LMA — Sector and Trip Totals

```text
LMA_sector_total = (breakfast_count × breakfast_rate) + (lunch_count × lunch_rate) + (dinner_count × dinner_rate)
LMA_trip_total   = Σ (LMA_sector_total_i)
```

### 1.12 Grand Total

```text
grand_total = IFA_total + LMA_trip_total
```

LMA contributes on layovers **and on turnarounds with a 3h+ overseas transit** (Clause 36(4)); a plain turnaround carries no LMA stations and contributes 0.

### 1.13 Duration Parsing

```text
HH:MM → decimal hours:  hours = floor(HH) + (MM / 60)      e.g. 07:30 → 7.5
decimal → HH:MM:        total_minutes = round(h × 60); HH = floor(m/60); MM = m mod 60
```

### Monthly work-hours insights (v1.65.0; card and lunch refined v1.65.1)

Month view leads with work-hours comparison and estimated earnings per hour in the first four cards, in both COP and Salary modes; the other ten unfold with Show all. COP follows them with monthly average and highest single flight; Salary follows them with average monthly net and flying share. Year and All show four of twelve cards: COP leads with top earning month, monthly average, per flying day and highest single flight; Salary leads with best month (net), average monthly net, flying share and net per flying day. Other cards follow in money, flying-pattern and streak/break groups. Reordering does not change any calculation or time period: the monthly work and hourly cards use the selected month; many other cards retain their existing all-history or current-year periods. A chart month tap selects the month, folds its saved-flight group and any open insights, and scrolls the trend to the top of the scroll area so both graph and month line can fit; existing insights and animations remain.

Work hours are derived from the **fresh allFlights roster snapshot**, including unsaved flights and excluding positioning. Departure and arrival use airport-local scheduled instants. Each duty begins 60 minutes before its first working departure and ends 30 minutes after its final working arrival; ground time in a turnaround is included. A new report starts a separate duty; otherwise existing roster classification treats over six hours at an outstation as a layover. A turnaround followed by a layover is separate, as are layover outbound and return; overlapping work periods are unioned. Connected two-turn four-sector duties, including across midnight, are continuous unless a new report begins. This is an estimate: unexpected roster gaps, unrecognized stations and ambiguous or unreadable time data can prevent a reliable result. Clip work intervals to the selected month's Singapore-time boundaries. **These rules do not change flight allowance, report or Passport records.**

Previous-job hours are 510 minutes per Monday–Friday (9½ hours at work less a one-hour lunch break) excluding Singapore public holidays, Sunday observed holidays and the owner's following-Monday day off for Saturday holidays. If that Monday is already a public holiday there is no second weekday off. The on-device, offline holiday table covers **2023–2027**, including gazetted exceptional polling days; January 2023 is unavailable because it also requires the prior year, and outside supported years the card says the holiday dates are unavailable. Maintain it from MOM's confirmed holiday lists (including late amendments and polling days), not projections. Work time uses imported flights even without saved earnings; a missing roster or unreadable data is labelled incomplete. No roster store can prove a partial PDF is complete, so the separate info sheet explains that the figure is a scheduled estimate. The card shows plane and briefcase rows with an info button, and only adds an Incomplete notice when needed. Hourly COP uses saved COP / roster work hours; Salary uses selected month's estimated net / roster work hours, with a warning that saved earnings and roster coverage can differ. No saved earnings or zero/uncertain hours yields a dash, not a made-up rate. Estimates are derived per render only when insights are open; historical records outside a wide date window skip costly zone conversions. Passport retains its own flown/positioning rules and render-scoped snapshot.

Sources: [MOM 2024](https://www.mom.gov.sg/newsroom/press-releases/2023/0524-public-holidays-for-2024), [MOM 2025](https://www.mom.gov.sg/newsroom/press-releases/2024/0805-public-holidays-for-2025), [2025 polling day](https://www.mom.gov.sg/newsroom/press-releases/2025/0415-public-holiday-on-polling-day_3-may-2025), [MOM 2026](https://www.mom.gov.sg/newsroom/press-releases/2025/0616-public-holidays-for-2026), [MOM 2027](https://www.mom.gov.sg/newsroom/press-releases/2026/0618-public-holidays-for-2027); 2023 uses the [revised Vesak date](https://www.mom.gov.sg/newsroom/press-releases/2022/0929-revised-date-for-vesak-day-2023) and [polling day](https://www.mom.gov.sg/newsroom/press-releases/2023/0822-public-holiday-on-polling-day---1-sep-2023).

### 1.14 Monthly Salary — the Earnings lens (v1.45.11, CA 058/2025 clauses 26/35/37/38)

The Earnings page's Monthly Salary view is a **read-only projection over saved
archive entries** — it never changes what Calculate does. Per tracked month
(a month with at least one saved entry):

```text
midnight_duties  = count of duties that month whose DEPARTURE is SIN and
                   whose report time is 0000 ≤ rpt ≤ 0700            (clause 26)
                   — all duties that month count, flown and upcoming;
                   outstation reports and blank rpt never count
fixed_monthly    = laundry_allowance + transport_allowance            (clause 37)
cop_monthly      = Σ ifaTotal + midnight_duties × midnight_rate        (clause 35)
                   — ifaTotal includes the turnaround bonus; LMA, laundry
                   and transport never enter COP
gross_monthly    = basic_salary + fixed_monthly + cop_monthly
cpf_monthly      = cpf_pct × (basic_salary + Σ ifaTotal + midnight_pay) (clause 38)
                   — CPF counts basic, IFA and midnight pay only; LMA,
                   laundry and transport stay out
net_monthly      = gross_monthly − cpf_monthly
```

Aggregation rules:

- **Salary chart and its average line are gross**, before CPF; the separate Average monthly net insight is after CPF and uses past saved months. The chart average uses earlier units in the displayed window. A past salary month can carry the current configured basic and fixed amounts even without a saved entry, so the two averages do not necessarily use the same months.
- **Month scope** shows one month; **Year/All-time** sums the per-month nets,
  and Year stops at the current month when the year is current (YTD).
- **All-time** uses today's `basic_salary` for every tracked month (owner
  ruling 2026-10-25, Option A — the app keeps no salary history).
- An entry without a detail snapshot counts its whole amount as IFA.
- No `basic_salary` on file ⇒ the card shows the setup prompt and an em dash,
  never a guess. Basic is captured once at onboarding (optional field with the
  grade's CA range as the hint) and lives in `crewAssist.profile`.
- The modifiers (laundry 125, transport 340, midnight 32, CPF 20 %) are
  editable in Developer Mode's rates editor like every other rate, and ride
  `crewAssist.rates` under the `salary` key.

---

### Monthly Net graph expense marker (v1.73.0)

In the monthly salary graph’s Net view, a line marks estimated net less the
recorded expenses for that month. The bar itself, its two components, the
average and the existing salary calculations remain unchanged. The line is
omitted for zero expenses and future projections, and is not drawn on annual
bars. When expenses exceed net, the line sits at the baseline while the bar’s
accessible label states the actual negative amount; it is not a zero result.

## 2. INPUTS & VARIABLES

### 2.1 IFA Inputs

| Input | Type | Default | Constraint |
|---|---|---|---|
| `rank` | enum (5 values) | `FS/FSS` | one of RANK_OPTIONS |
| `flightType` | enum | `Layover` | `Layover` \| `Turnaround` |
| `is4Sector` | boolean | `false` | — |
| `times[0..3]` | `HH:MM` | `""` | minutes 0–59; hours ≥ 0 |
| `flightNumber[0..3]` / `fetchDate[0..3]` | string / `YYYY-MM-DD` | `""` / today | optional; Fetch fills times |
| `directUS[0..3]`, `paxing[0..3]` | boolean | `false` | — |
| `turnaroundStations[0..1]` | IATA | `""` | 3 chars, must match DB |
| `turnaroundArchiveMonth` | `YYYY-MM` | current month | valid month |

**Sector count:** 2 (default) or 4. Indices 0–1 always active; 2–3 only when `is4Sector`.

**Sector origin flags (`isSingapore`):**

| Mode | Sector 1 | Sector 2 | Sector 3 | Sector 4 |
|---|---|---|---|---|
| 2-sector | Singapore | Station | — | — |
| 4-sector Turnaround | Singapore | Station | Singapore | Station |
| 4-sector Layover | Singapore | Station | Station | Station |

**Fetch (optional):** `/api/getcabin` then `/api/menu` for the first published cabin (JCL preferred). Block time = UTC arrival − UTC departure. LMA in/out times come from adjacent sectors; the LMA **out** date is the next sector's typed flight date; **in** is the previous sector's local arrival. Local SQ date-times parse as **station local**, never UTC. Live schedule data exists from today − 2 days through today + 6 weeks. On a 2-sector layover, Fetch ticks Direct US when either end is a US airport (`countryCode === US`); the crew can untick. Multi-leg menus pick the unused dep→arr pair, preferring continuity with the adjacent sector.

### 2.2 LMA Inputs

| Input | Type | Default | Constraint |
|---|---|---|---|
| `airportCode` | IATA | `""` | 3 chars, must exist in DB |
| `arrivalDate` / `arrivalTime` | `YYYY-MM-DD` / `HH:MM` | today / `""` | station local |
| `departureDate` / `departureTime` | `YYYY-MM-DD` / `HH:MM` | today + 2d / `""` | ≥ arrivalDate; station local |
| `shuttle` | boolean | `false` | per station; if true, LMA = $0 (§4.3a) |

**Salary chart basis:** The salary chart defaults to gross and offers Gross / Net. Net uses the same monthly estimated CPF and net calculations as the salary summary, for the bars, peak, tooltips and average. The average continues to include the same completed periods as the gross chart; it need not cover the same months as the separate saved-month net insight. Annual net sums the monthly estimates. For stacked net bars, estimated CPF on basic and after-hours salary is assigned to the salary segment and the residual CPF to allowances; the segment totals add to net. Saved future months show their estimated net as a scheduled projection. The all-time annual net chart does not extrapolate an annual projection because the future CPF-able allowance split is unknown; it explicitly says so. Gross projections are unchanged. The basis selector resets to gross when Earnings reopens; it does not alter saved earnings, CPF settings, the salary headline or COP charts. The compact G/N switch sits on the title line; the bronze segment represents basic, fixed allowances and qualifying report after-hours transport, and the gold segment represents IFA/LMA. For monthly bars in both COP and salary views, months later than the latest known roster with no saved earnings are flat and labelled “No data yet”, rather than assuming salary or declaring zero earnings. Later saved earnings remain shown. The latest month is inferred from stored roster duties and flights, excluding a subsequent month that contains only a cross-boundary duty continuation; when no roster is stored, saved earnings provide the legacy fallback. Historical stores contain dates rather than an explicit PDF manifest, so coverage is inferred rather than guaranteed.

**Earnings performance:** Each synchronous page refresh reuses a fresh archive and roster snapshot, upcoming flights, month grouping and insights, and indexes roster legs for after-hours matching. The snapshot is discarded after the refresh; edits, roster replacement, restore and time-driven refreshes reload current data. This is a rendering optimization only and does not change scope selection, calculations or eligibility.

**Saved-flight after-hours transport (owner rule, v1.64.0):** A Singapore report from 0000H–0700H inclusive and an end-duty time from 2300H–0600H inclusive each qualify independently under the owner-directed app rule. End duty is treated as Singapore landing time plus 30 minutes of post-landing duty, making 2230H–0530H inclusive the equivalent qualifying landing window. For example, landing at 2230H or 0530H gives end duty at 2300H or 0600H and qualifies; 2229H or 0531H gives 2259H or 0601H and does not. Clause 37(3) states the 2300H–0600H end-duty window for other staff members; applying these windows to cabin crew and using a fixed 30 minutes after landing are owner-directed app assumptions. Report times require a matching roster leg; arrival times come from the saved sector or a matching roster leg. Unknown times are not guessed. Each qualifying event is shown at the existing configured $32 amount; both events on a trip count separately. The overview explains only qualifying report and landing times in a separate paragraph, the applicable windows and the 30-minute post-landing duty; arrival end-duty times wrap across midnight when needed. The breakdown shows the flight, date and report time or landing and end-duty times, plus the configured per-event rate and a separate line saying the amount is not included in COP. By owner direction, monthly salary calculations remain report-only and do not include qualifying arrivals, so the saved-flight display can differ from the salary count.

**Next-flight expiry:** A rostered flight and its cached menu remain available until scheduled arrival, calculated in the arrival airport’s time zone, even if the roster or departure date is earlier than the device’s current date. A same-day printed arrival whose actual instant falls before departure advances to the next local day; do not compare wall-clock times across time zones. If the arrival time or airport time zone cannot be resolved, retain the leg through the latest recorded roster date without inventing a time. For older versions that pruned an active leg, the app can restore it from `allFlights` only when a non-positioning roster entry has valid times, known zones and a proven in-air interval; conservative date bounds skip clearly distant records before time-zone conversion without imposing a flight-duration limit; menu data previously deleted cannot be reconstructed. At scheduled arrival the usual flight and menu cleanup still applies.

**Roster display performance:** Calendar timeline preparation shares one freshly sorted flight snapshot across duty lookups, retaining independent cached duty leg objects. Passport refreshes share one roster snapshot and one year-list calculation while still chaining each selected year independently. No cross-refresh snapshot is retained.

**Roster import (prefill source):** a Crew Roster Report PDF fills flight numbers, dates, sector flight times, and the LMA stations — layover slip stations as before, plus (v1.40.0) a **turnaround's overseas transits of 3h+** (scheduled arrival to report time) as same-day LMA stations. Port-local times are used exactly as printed; anything the parser cannot read with confidence is reported and left for manual entry — never guessed. A duty that reports before midnight and flies after it prints across two date columns (rpt + flight time on the report day, STD + STA on the flight day); its leg keeps the report day as `ymd` — the saved-menu key and the calendar's report day — and carries the flight day as `stdYmd`, which alone drives the departure instant, the card's date line and the upcoming order (v1.45.7). **Calculate all** without a prior Build prices each trip through one temporary hidden calculator at a time, using the same prefill, validation and per-trip engine as editable cards; it leaves no calculator cards in chat. If Build was chosen first, Calculate all uses those visible cards, including edits. The existing results and review remain, and Save files each trip as its own archive entry. Batch preview and save index the first existing signature while preserving duplicate, removal and sequential-update semantics. Saved entries store the structured snapshot frozen at calculate time, so a reopened summary always shows what was actually computed that day, even after rates change.

### 2.3 Units & Currency

| Quantity | Unit | Symbol |
|---|---|---|
| Monetary amounts | Singapore Dollars | `$` |
| Flight time / SDP / buffers | Hours (decimal internally, HH:MM displayed) | `h` |
| Multipliers | Dimensionless ratio | `×` |

### 2.4 Empty / Incomplete Input Handling

A sector is **incomplete** and excluded when: IFA — `parseDuration(time)` is `null` or hours ≤ 0; LMA — region unresolved, dates empty, or times unparseable. Incomplete sectors return `null` and contribute 0. **The app never crashes on empty input.**

---

## 3. MODIFIERS & TIERS

### 3.1 IFA Rank Tiers (Base Hourly Rates) — Clause 34(2)(a)

| Rank | Rate ($/flight hour) |
|---|---|
| Jr. FS/FSS — **24 months or less since first solo** | 10.00 |
| FS/FSS — more than 24 months since first solo | 13.50 |
| LS/LSS | 16.00 |
| CS/CSS | 18.50 |
| IFM | 23.00 |

> The rank pills list the crew's real ranks (FS/LS/CS/IFM or FSS/LSS/CSS/IFM) — the Junior tier is never picked. Onboarding asks for the **date of first solo** (masked DD/MM/YYYY), and for FS/FSS the app derives the tier per flight date: a trip flown within 24 months of the first solo prices at the Junior rate; from the anniversary on, the full rate. Other ranks never tier. A profile saved before this hotfix (no solo date on file) keeps its stored rank — including a legacy picked "Jr." rank.

### 3.2 IFA Multiplier Brackets — Layover (Clause 34(2)(b))

| Bracket | Condition | Multiplier |
|---|---|---|
| 1 | SDP ≤ 14h | 1.3× |
| 2 | SDP > 14h AND ≤ 18h | 2.5× |
| 3 | SDP > 18h | 3.0× |

### 3.3 IFA Multiplier Brackets — Turnaround (Clause 34(2)(b))

| Bracket | Condition | Multiplier |
|---|---|---|
| 1 | Total SDP ≤ 12h | 1.3× |
| 2 | Total SDP > 12h AND ≤ 14h | 1.6× |
| 3 | Total SDP > 14h AND ≤ 18h | 2.5× |
| 4 | Total SDP > 18h | 3.0× |

### 3.4 IFA Overrides

| Modifier | Value | Effect |
|---|---|---|
| Direct US | 3.5× | Replaces any bracket multiplier for that sector (no hour condition) |
| Paxing | 0.75× | Replaces multiplier; SDP ignored entirely (see §1.4 deviation note) |

### 3.5 IFA Turnaround Bonus — Clause 35

| Condition | Bonus |
|---|---|
| Turnaround, 2-sector | $90.00 (1 × 90) |
| Turnaround, 4-sector (two consecutive turnarounds) | $180.00 (2 × 90) |
| Layover (any) | $0.00 |

### 3.6 LMA Region Rate Tiers — Clause 36(5), wef 01 Jan 2026

> Per **§0.1 the periods**, these are the **current** vintage (2026). A duty's meal rates come from the sheet in force on its ruling date — the Jan-2024 sheet for 2022–2024 duties, the Jan-2025 sheet for 2025 duties (both recorded in `docs/LMA_RATE_SHEETS.md`). The windows (§3.7) are identical in every period.

| Region | Breakfast | Lunch | Dinner | Daily total |
|---|---|---|---|---|
| Australia / New Zealand | 50 | 86 | 111 | 247 |
| Orient | 57 | 100 | 128 | 285 |
| North America | 51 | 90 | 115 | 256 |
| Europe | 53 | 92 | 119 | 264 |
| Japan | 52 | 92 | 118 | 262 |
| Middle East | 40 | 70 | 91 | 201 |
| South Africa | 28 | 50 | 64 | 142 |
| South Asia | 36 | 64 | 82 | 182 |
| Southeast Asia | 31 | 55 | 70 | 156 |

`daily_total = breakfast + lunch + dinner` (informational display only). **Rates are renegotiated every January** — when the new sheet lands, append a new period to the `rates.json` timeline (validFrom the first of January, per §0.1); older periods stay as they were, so past duties keep pricing with their own sheet.

### 3.7 LMA Meal Windows (Station Local Time) — Clause 36(2), all times inclusive

| Meal | Start | End | Badge |
|---|---|---|---|
| Breakfast | 07:30 | 08:30 | B (orange) |
| Lunch | 12:30 | 13:30 | L (sky blue) |
| Dinner | 19:30 | 20:30 | D (violet) |

### 3.8 Airport → Region Mapping

Region derives from the airport's **ISO country code**, not the airport. All China airports map to **Orient**.

| Region | Country codes |
|---|---|
| Australia / New Zealand | AU, NZ, FJ, PF, WS, TO, NC, VU, SB, PG |
| Orient | CN, HK, MO, TW, KR, MN |
| Japan | JP |
| North America | US, CA, MX, BR, AR, CL, PE, CO, EC, VE, UY, PY, BO, PA, CR, SV, GT, HN, NI, BZ, CU, DO, PR, JM, BS, TT, BB, AW, CW |
| Europe | GB, FR, DE, NL, ES, IT, PT, CH, AT, BE, LU, IE, DK, NO, SE, FI, IS, GR, TR, PL, CZ, HU, RO, BG, RS, HR, SI, MK, AL, SK, EE, LV, LT, UA, RU, GE, AM, AZ, MT, CY |
| Middle East | AE, QA, SA, BH, KW, OM, JO, LB, IL, EG, DZ, MA, TN, LY, IQ, IR, SD, ET, KZ, UZ, KG, TJ, TM |
| South Africa | ZA, KE, NG, GH, TZ, UG, MZ, MW, ZW, ZM, BW, NA, MU, MG, SC, SN, CI, LR, CM, CD, CG, GA, RE, RW |
| South Asia | IN, PK, BD, LK, MV, NP, BT |
| Southeast Asia | SG, MY, TH, ID, PH, VN, MM, KH, LA, BN, TL |

---

## 4. CONDITIONAL RULES (IF / THEN)

### 4.1 IFA Multiplier Selection

```text
IF isDirectUS == true
    THEN multiplier = 3.5                       ("Direct US flight → 3.5×")
ELSE IF isPaxing == true
    THEN multiplier = 0.75, SDP ignored         ("Paxing → 0.75× (SDP ignored)")
ELSE IF flightType == "Turnaround"
    THEN multiplier = turnaround_bracket(Σ SDP_all_sectors), shared by ALL non-paxing sectors
ELSE (Layover)
    THEN multiplier = layover_bracket(SDP_this_sector), per sector
```

### 4.2 Modifier Combinations (UI visibility)

| Condition | Direct US | Paxing |
|---|---|---|
| Layover + 2-sector | ✅ Show | ✅ Show |
| Layover + 4-sector | ❌ Hide | ❌ Hide |
| Turnaround + 2-sector | ❌ Hide | ✅ Show |
| Turnaround + 4-sector | ❌ Hide | ❌ Hide |

```text
canShowDirectUS = (flightType == "Layover") AND (is4Sector == false)
canShowPaxing   = (is4Sector == false)
```

### 4.3a Shuttle (no LMA at that station)

```text
IF LMA station shuttle == true
    THEN LMA_sector_total = 0, no meals earned, IFA unchanged
```

Shuttle is a **per-station** skip. Auto-fill ticks it only for **under-3-hour turns** (Clause 36(4)): ground time from scheduled arrival to report time below 3h. Do **not** hardcode flight numbers; the crew can untick.

### 4.3 LMA Section Visibility

```text
IF flightType == "Turnaround" AND no LMA station data on the card
    THEN the LMA section stays hidden          (a plain turnaround earns no LMA)
ELSE
    THEN the LMA section shows                 (layovers, and turnarounds whose
                                                roster prefill carried a 3h+ transit)
```

### 4.4 LMA Same-Day vs Multi-Day

```text
IF dateDiffDays(arrivalDate, departureDate) == 0
    THEN same-day logic (§1.9) — the 3h transit gate applies
ELSE IF dateDiffDays > 0
    THEN arrival-day (§1.10) + full days + departure-day (§1.10, report-time boundary)
ELSE
    THEN empty result (invalid: departure before arrival)
```

### 4.5 LMA Date Chaining (4-Sector Mode)

```text
IF user changes sector[i].arrivalDate
    THEN sector[i].departureDate = arrivalDate + 1 day
    AND cascade: sector[j>i].arrivalDate = sector[j-1].departureDate + 1 day, departureDate = arrivalDate + 1 day

IF user changes sector[i].departureDate
    THEN keep it, cascade later sectors the same way
```

### 4.6 Archive Amount Source

```text
amount = IFA_total + LMA_trip_total    (always — v1.40.0: a turnaround with a
                                        3h+ transit files the full COP, Clause 36(4))
IF amount ≤ 0 → nothing to save
```

---


## 5. EDGE CASES & ROUNDING

### 5.1 Rounding Rules

| Quantity | Rule |
|---|---|
| Monetary outputs | Round to 2 decimals **at display time only** (`$X.XX` via `toFixed(2)`) |
| Internal calculations | Never round — full floating-point precision; totals sum unrounded |
| Flight hours | Round to nearest minute for HH:MM display |
| Half-way cases | `toFixed(2)` rounds the **stored binary double**, not the decimal you read. An exactly representable tie (`131.625`) rounds **up**; a value that merely *prints* as a tie (`272.025`, stored `272.02499…`) rounds **down**. Never predict a cent from the literal — evaluate it. |

`7.5 × 13.5 × 1.3 = 131.625 → "$131.63"` — 131.625 is exactly representable in binary and `toFixed` resolves an exact tie upward.

`140.40 + 131.625` *prints* as `272.025`, but the stored double is `272.0249999999999773`, so `toFixed(2)` yields **`"$272.02"`** — not `$272.03`. Verified by execution against `formatMoney` (2026-10-11).

### 5.2 Boundary Conditions (Inclusive/Exclusive)

All bracket upper bounds are **inclusive** (`≤`), lower bounds strict (`>`). Exactly 14.0 layover SDP → 1.3×; exactly 12.0 turnaround total SDP → 1.3×. Meal windows: `arrival ≤ end` inclusive; `departure_boundary ≥ start` inclusive. The 3-hour transit gate is **inclusive** (exactly 180 minutes earns). The report-time subtraction (−60 min) happens before every departure-side comparison.

### 5.3 Zero & Negative Handling

| Case | Behaviour |
|---|---|
| Flight time empty or `00:00` | Sector excluded, contributes 0 |
| Departure date before arrival date | LMA empty result |
| Same-day transit under 3h (arrival→report) | No meals, honest $0 row |
| Region unresolved (bad IATA) | LMA empty result |
| IFA total = 0 | No result rendered |
| Archive amount ≤ 0 | Save aborted |

### 5.4 Date Arithmetic Safety

**Never use `toISOString()`** — it converts to UTC and shifts dates backward in positive-offset timezones (UTC+8 turns Jan 1 into Dec 31).

```js
// WRONG:  d.toISOString().split("T")[0]
// CORRECT: new Date(y, m-1, d); d.getFullYear(), d.getMonth()+1, d.getDate()
// Parsing YYYY-MM-DD locally: append T00:00:00 — new Date("2025-01-01T00:00:00")
```

---

## 6. VERIFICATION TEST CASES

### IFA Test 1 — Turnaround, Total-SDP Rule

```text
rank=Jr. FS/FSS, type=Turnaround, SG=04:00, ST=04:00, directUS=no, paxing=no
baseRate = 10.00
SG SDP = 4.0 + 2.5 = 6.5h;  ST SDP = 4.0 + 1.5 = 5.5h;  totalSDP = 12.0h → ≤12 → 1.3×
SG allowance = 4.0 × 10 × 1.3 = 52.00;  ST allowance = 52.00;  bonus = 1 × 90 = 90.00
TOTAL = 194.00 ✓
```

### IFA Test 2 — Layover, Per-Sector SDP

```text
rank=FS/FSS, type=Layover, SG=08:00, ST=07:30
SG SDP = 10.5h → 1.3×;  ST SDP = 9.0h → 1.3×
SG = 8.0 × 13.5 × 1.3 = 140.40;  ST = 7.5 × 13.5 × 1.3 = 131.625 → $131.63
TOTAL = 140.40 + 131.625 = 272.0249999999999773 (stored) → $272.02 ✓
  NOTE: the two DISPLAYED sectors (140.40 + 131.63) add to $272.03 — one cent
  above the displayed total. That gap is correct and intended: §5.1 sums
  unrounded and rounds once, at display time. Do not "fix" it.
```

### IFA Test 3 — Turnaround, High Total SDP

```text
rank=CS/CSS, type=Turnaround, SG=11:00, ST=10:30
SG SDP = 13.5h;  ST SDP = 12.0h;  totalSDP = 25.5h → >18 → 3.0×
SG = 11.0 × 18.5 × 3.0 = 610.50;  ST = 10.5 × 18.5 × 3.0 = 582.75;  bonus = 90.00
TOTAL = 1283.25 ✓
```

### IFA Test 4 — Layover, Direct US Override

```text
rank=IFM, type=Layover, SG=17:30, ST=18:00, directUS=yes/yes
SG = 17.5 × 23 × 3.5 = 1408.75;  ST = 18.0 × 23 × 3.5 = 1449.00;  bonus = 0
TOTAL = 2857.75 ✓
```

### LMA Test 5 — Same-Day Transit, the 3-Hour Gate (Clause 36(4))

```text
Station KUL (Southeast Asia: B 31 / L 55 / D 70), same day:
  arrival 10:00, departure 15:30 → report 14:30 → transit = 4.5h ≥ 3h
  Breakfast: arrival 10:00 > 08:30 → no.   Lunch: 10:00 ≤ 13:30 AND 14:30 ≥ 12:30 → YES ($55).
  Dinner: 14:30 < 19:30 → no.
  LMA = $55.00 ✓

Same station, arrival 12:00, departure 14:30 → report 13:30 → transit = 1.5h < 3h
  → NO meals, $0.00 — even though the turn straddles the lunch window ✓
```

### LMA Test 6 — Multi-Day Layover, Report-Time Boundary (Clause 36(3))

```text
Station NRT (Japan: B 52 / L 92 / D 118), arrive 21:55 Mon, depart 12:15 Thu
  Mon (arrival): the arrival-day test is `arrival ≤ window END` (§1.10)
      21:55 is past 08:30 / 13:30 / 20:30 → no meals
  Tue, Wed (full days): B + L + D each = 262 × 2 = 524
  Thu (departure): the departure-day test is `report ≥ window START` (§1.10)
      report = 12:15 − 60 = 11:15
      breakfast  11:15 ≥ 07:30 → YES ($52)
      lunch      11:15 <  12:30 → no
      dinner     11:15 <  19:30 → no
  LMA = 524 + 52 = $576.00 ✓
```

### LMA Test 6b — the boundary Test 6 does **not** reach

Test 6 pays the same $576.00 under the pre-v1.40.0 departure-time rule, so on its
own it does not prove the report-time rule. This pair does. It is the multi-day
form of the 19:31 / 19:29 dinner boundary pinned in the browser smoke suite.

```text
Same NRT layover (arrive 21:55 Mon); the lunch window starts 12:30:
  depart 13:30 Thu → report 12:30 = window start, inclusive → lunch YES
      524 + breakfast 52 + lunch 92 = $668.00 ✓
  depart 13:29 Thu → report 12:29, one minute under → lunch NO
      524 + breakfast 52 = $576.00 ✓
  The pre-v1.40.0 rule compared the DEPARTURE time (13:30 and 13:29 are both
  past 12:30), so it paid $668.00 for both. Clause 36(3) closes the day at
  report time, which is what makes these two cases differ.
```


### On-demand yearly views (v1.68.0)

The Work hours insight opens a monthly history using the existing `archWorkHours` and `archPreviousJobMinutes` calculations. Its year controls cycle only through years with nonempty stored flight or duty roster records, including duty-only years; empty keys and saved earnings alone do not qualify. If the selected year has no roster records, the nearest roster year opens (earlier on a tie); with fewer than two years, navigation is disabled. Missing or ambiguous roster data is not shown as zero; stored records do not prove full-month coverage. The bundled Singapore holiday table currently covers 2023–2027; office hours are unavailable when the relevant year is missing, or for January if the prior year needed for Saturday-in-lieu handling is missing. The app does not automatically fetch new holiday data. The Year summary uses the same selected-year saved COP and `archSalaryAgg` month set as the existing summary, and totals only usable monthly roster estimates. It states the number of available months and warns that coverage cannot be confirmed; COP is included in salary and the estimate may contain future scheduled flights. No allowance, salary, CPF, holiday or work-hours formulas change.


### Saved-flight rank comparison

The comparison is a read-only estimate, not a recalculation of the saved
entry. For complete saved sector snapshots it sums each saved flight time
times its saved multiplier times the selected rank rate for the flight date,
then adds the saved turnaround bonus and meal allowance. Rates are the ones
currently available on the device for that period, including any override;
they need not match rates that were later changed. Entries missing the date or
complete sector inputs are not compared. Basic salary, archive totals and the
profile are not changed.
Equivalent male and female ranks appear together only if their available rates
are equal. Unequal rates appear separately, never averaged; if one is missing, only the
available rate is shown.
