# LMA Region Rate Tiers — historical sheets (owner-supplied)

Reference data for the **B3 period-correct-pricing round** (shipped v1.57.0),
recorded from the owner's message of November 2026. The **wef 01 Jan 2024**
sheet below prices duties dated 2022–2024 (it also covers 2022/2023 — the
owner holds no older sheets, so the 2024 sheet stands in with an honest
on-screen note); the **wef 01 Jan 2025** sheet prices duties dated 2025. The
app's table (`rates.json` + LOGIC.md §3.6) uses the latest bundled vintage,
**wef 01 Jan 2026**; this does not establish
that later company rates have not changed. Check the owner-supplied source
before adding or claiming a newer rate.

The Collective Agreements themselves never list meal dollar rates — both the
2022 CA (Clause 37(5)) and the 2025 CA (Clause 36(5)) defer to a separate
Company–Union agreement effective January each year. These sheets are those
yearly agreements. Region names below are the owner's labels; the app's
`rates.json` uses `North America` (not "North Americas") — keep the app's
runtime names when the data lands.

Cross-check: every Daily Total below equals Breakfast + Lunch + Dinner. ✔

## Effective 01 January 2024 (covers duties dated 2024)

| Region | Breakfast | Lunch | Dinner | Daily total |
|---|---|---|---|---|
| Australia / New Zealand | $50.00 | $89.00 | $114.00 | $253.00 |
| Orient | $51.00 | $89.00 | $115.00 | $255.00 |
| North Americas | $48.00 | $84.00 | $109.00 | $241.00 |
| Europe | $46.00 | $80.00 | $103.00 | $229.00 |
| Japan | $54.00 | $94.00 | $121.00 | $269.00 |
| Middle East | $33.00 | $57.00 | $73.00 | $163.00 |
| South Africa | $26.00 | $47.00 | $60.00 | $133.00 |
| South Asia | $35.00 | $61.00 | $79.00 | $175.00 |
| Southeast Asia | $27.00 | $47.00 | $60.00 | $134.00 |

## Effective 01 January 2025 (covers duties dated 2025)

| Region | Breakfast | Lunch | Dinner | Daily total |
|---|---|---|---|---|
| Australia / New Zealand | $53.00 | $92.00 | $119.00 | $264.00 |
| Orient | $53.00 | $94.00 | $121.00 | $268.00 |
| North Americas | $50.00 | $88.00 | $113.00 | $251.00 |
| Europe | $51.00 | $89.00 | $115.00 | $255.00 |
| Japan | $55.00 | $97.00 | $125.00 | $277.00 |
| Middle East | $38.00 | $67.00 | $86.00 | $191.00 |
| South Africa | $28.00 | $50.00 | $64.00 | $142.00 |
| South Asia | $36.00 | $64.00 | $82.00 | $182.00 |
| Southeast Asia | $29.00 | $50.00 | $65.00 | $144.00 |

## Supplied LMA timeline (check for newer sheets)

| Vintage | Status | Would cover |
|---|---|---|
| Jan 2022 | **missing** | 2022 duties |
| Jan 2023 | **missing** | 2023 duties |
| Jan 2024 | supplied (this doc) | 2024 duties |
| Jan 2025 | supplied (this doc) | 2025 duties |
| Jan 2026 | in the app today (LOGIC.md §3.6) | 2026 duties — latest bundled sheet |

## B3 rulings (the decision log — every ruling below shipped in v1.57.0)

0. **Pre-2022 duties (ruled 2026-11): price them with 2022 rules plus a
   note** — the 2022-CA ladder and (until older sheets arrive) the Jan-2024
   meal sheet, with an honest on-screen note. Owner ruling, option (b).
1. **Period-correct pricing replaces** the earlier "everything uses current
   rates until a new CA lands" ruling: each duty prices with the agreement
   and meal sheet in force on its date; the report date decides for duties
   that straddle a boundary (e.g. New Year's Eve).
2. **ULR lump sums (2022 CA only): skipped** — pre-2025 ULR flights price
   hourly-only, with an honest note on screen saying so (owner ruling "1c").
3. **Meal-rate history:** the 2024 and 2025 sheets above ride their years.
   **The 2022/2023 sheets don't exist (owner, 2026-11): the Jan-2024 sheet
   covers those years too**, with an honest on-screen note — older sheets
   slot in later if they ever surface. The pre-2022 ruling follows the same
   spirit.
4. IFA ladder switches at **CA boundaries** (1 Jan 2022, 1 Jan 2025); LMA
   rates switch **every January** — so the period timeline must allow
   LMA-only changes in years with no CA change.
