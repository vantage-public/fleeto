# Standard reports: what every report shares

Chunk 13 = Fleetio's Standard Reports, the ones a fleet manager opens monthly. This note holds
the shared design; each report's columns and numbers are in `costs.md`,
`fuel-and-utilisation.md`, `service.md` and `issues-and-inspections.md`.

## What the user sees (Fleetio, /reports, studied 2026-12-15)
/reports lists 39 Standard Reports in one alphabetical list with "Saved" and "Favorites"
(Contact Renewal Reminders, Contacts List, Cost Comparison by Year in Service, Cost/Meter
Trend, Expense Summary, Expenses by Vehicle, Faults Summary, Fuel Entries by Vehicle, Fuel
Summary, Fuel Summary by Location, Group Changes, Inspection Failures List, Inspection
Schedules, Inspection Submission List, Inspection Submissions Summary, Issues List,
Maintenance Categorization Summary, Operating Costs Summary, Parts by Vehicle, Repair Priority
Class Summary, Service Entries Summary, Service History by Vehicle, Service Reminder
Compliance, Service Reminders, Service Task Summary, Status Changes, Status Summary,
Technician Labor Summary, Total Cost Trend, Utilization Summary, Vehicle Assignment Log,
Vehicle Assignments Summary, Vehicle Details, Vehicle Renewal Reminders, Vehicles Report,
Vehicles Without Service, Work Order Status Summary, Work Orders by Vehicle, Work Orders List).

Each report: title, Save (saved report), Share, **Export CSV**, Print; a filter bar (date range
with presets such as "Last 30 days", vehicle group, report-specific filters, "Add Filter",
"Columns"); summary cards on top ("Total Cost (Filtered) $15,451.94"); sometimes a chart; a
paged table (50 per page), a totals row in some; "Group: Vehicle Group" puts group rows with
subtotals among the vehicle rows. Default period mostly the last 30 days; filters live in the
URL. Two report generations coexist (old and "upgraded"), with different filter bars.

## The ten reports we build (chosen for monthly fleet-manager use)
| # | ours | Fleetio's | note |
|---|---|---|---|
| R1 | Operating costs | Operating Costs Summary | costs.md |
| R2 | Cost trend (total or per km, by month) | Total Cost Trend + Cost/Meter Trend | costs.md; one report with a measure switch |
| R3 | Expenses by type | Expense Summary | costs.md |
| R4 | Fuel summary | Fuel Summary | fuel-and-utilisation.md |
| R5 | Utilisation | Utilization Summary | fuel-and-utilisation.md |
| R6 | Service history | Service History by Vehicle | service.md |
| R7 | Service by vehicle | Service Entries Summary | service.md |
| R8 | Service reminder compliance | Service Reminder Compliance | service.md |
| R9 | Issues summary | Issues List (report) | issues-and-inspections.md |
| R10 | Inspections summary and failures | Inspection Submissions Summary + Inspection Failures List | issues-and-inspections.md |

Not built (questions.md Q-13-1): the lists that repeat a list screen with Export (Contacts,
Vehicles, Vehicle Details, Service Reminders, Renewal Reminders, Work Orders List, Fuel
Entries by Vehicle, Expenses by Vehicle, Inspection Submission List, Inspection Schedules,
Vehicle Assignment Log): each list screen gets "Export CSV" instead (below). Status Changes,
Group Changes and Work Order Status Summary need a change history we don't keep. Parts by
Vehicle (after chunk 10), Technician Labor Summary, Service Task Summary, Maintenance
Categorization (VMRS), Repair Priority Class Summary, Faults Summary, Fuel Summary by Location,
Cost Comparison by Year in Service, Vehicles Without Service, Vehicle Assignments Summary,
Status Summary: on request, each is one more query table.

## Anti-patterns
- **Nonsense ratios.** Cost/Meter Trend shows "$1,688.83/mi" for a month with one mile, and
  Fuel Summary "0.37 mpg" where fuel was bought but readings are missing. Ours: a ratio only
  when its distance is at least 1 km (1 h), otherwise "—"; fuel economy only from full-tank
  chains (04's rule).
- **Distance that ignores the month before.** Utilization Summary takes max − min of the
  readings inside the range, so the km between the last reading before the range and the first
  one inside it vanish. Ours: the baseline is the last reading before the range (below).
- **39 reports, half of them lists.** Ours: ten summaries; plain lists get Export CSV on their
  own screen.
- **Totals of one page.** Paged report tables at 50 rows. Ours: a report loads all its rows
  (one per vehicle, a few hundred), so totals, sort and CSV cover everything.
- **Two report generations** with different filter bars and URLs. Ours: one report screen.
- **Group subtotals mixed into vehicle rows** (Operating Costs shows "Florida $7,541" as a row
  between vehicles). Ours: "Group by: Group" shows distinct group header rows with subtotals;
  the CSV keeps one row per vehicle with a Group column.

## What Vantage already does
- Query tables with `args` (`surreal:` `rhai:`; `vantage-queries/references/query-tables.md`):
  the numbers are SurrealQL aggregates, narrowed by the one role rule.
- Actions return values to the web app (`run.result`); future mobile apps read them the same
  way.
- The API can't pass `args` to an entity (`args` is reserved in `api/`), so reports are read
  through one action (below), not as entities.

## Our design

### Shared rules for every report query table
- Name `report_<key>`, datasource `fleeto`, read only.
- Args (strings; `""` = no filter; guard every key): `from`, `to` (ISO dates, inclusive: rows
  dated `>= from 00:00` and `< to + 1 day 00:00`, UTC days, Q-13-4), `group` (a
  `vehicle_group` id: that group and its subgroups, matched by `vehicle_group.path` equal to
  the group's path or starting with "<path> / "), plus each report's own (`vehicle`,
  `fuel_type`, `vendor`, `expense_type`).
- The grain keeps `vehicle` (or `group`), so the role rule narrows it (12
  `notes/dashboard.md`, "One rule for every summary query table"): add every `report_*` table
  to `known` and to `vehicle_scoped` (or the group-scoped list) in `datasource/fleeto.yaml`;
  technician and driver get `nothing` on them.
- Archived vehicles stay in reports for periods when they had rows (a vehicle sold in March
  still has costs in Q1). Vehicles with no rows in the period don't appear, except in R5
  (Utilisation), which lists every vehicle not archived before `from`.
- Money is EUR `float`, 2 decimals; distance km or h by `vehicle.meter_unit`.

### Distance (one rule, used by R1, R2, R5 and the dashboard)
For a vehicle and a period, over its primary meter readings (`meter_entry` with `void = false`
and `is_secondary = false`):
- **start** = the latest reading dated before `from`; if none, the earliest reading dated in
  the period.
- **end** = the latest reading dated in the period.
- **distance** = end.value − start.value when both exist, else 0.
- **days** = end.date − start.date in days, at least 1.
Each period starts where the previous one ended, so monthly distances add up to the whole
range (R2's months sum to R1's period).

Worked example (km vehicle; readings 31 Oct 9,800 · 5 Nov 10,000 · 20 Nov 10,900 · 3 Dec
11,400):
| period | start | end | distance | days | km/day |
|---|---|---|---|---|---|
| 1–30 Nov | 31 Oct 9,800 | 20 Nov 10,900 | 1,100 | 20 | 55.0 |
| 1–31 Dec | 20 Nov 10,900 | 3 Dec 11,400 | 500 | 13 | 38.5 |
| 1 Nov–31 Dec | 31 Oct 9,800 | 3 Dec 11,400 | 1,600 | 33 | 48.5 |
| 1–31 Oct | 31 Oct 9,800 (earliest in period) | 31 Oct 9,800 | 0 | 1 | 0 |
Fleetio's rule gives 900 for November (10,900 − 10,000).

### Cost per km
`cost_per_km` = cost / distance when distance ≥ 1, else empty ("—"). A total over several
vehicles = Σ cost of the vehicles **with** distance ≥ 1 / Σ their distance; the footer says
"<n> vehicles without readings are not in cost per km" when some were left out. km and hour
vehicles are never summed together: totals per unit ("km vehicles", "hour vehicles"), as
Fleetio's Fuel Summary does. Label "Cost per km" / "Cost per hour".

### One action serves every report: `run_report`
`kind: script`, label "Run report"; params `report` (enum: `operating_cost`, `cost_trend`,
`expense_type`, `fuel`, `utilisation`, `service_history`, `service_vehicle`,
`reminder_compliance`, `issues`, `inspections`, `inspection_failures`), `from`, `to` (required
dates), `group`, `vehicle`, `fuel_type`, `vendor`, `expense_type`, `form`, `include_future`
(optional; passed through as args, each report reads the ones it knows); `returns: { rows:
array, truncated: bool }`.
Body: refuses roles other than admin and manager ("Your role (<role>) can't open reports");
refuses `to < from` ("The end date must be on or after the start date") and a period over 3
years ("Pick a period of at most 3 years"); maps the key to its table through a fixed map
(`cost_trend` → `vehicle_cost_month`, else `report_<key>`; never a table name from the
caller); reads `table(<table>, args)` under the caller's session, so the role rule narrows a
limited manager; returns at most 5,000 rows, `truncated` when there were more. Rows carry the
vehicle's and group's names (dotted columns), so the client needs no second read.

### Web
- **Reports** (`/reports`, sidebar "Reports", admin and manager): the ten in four sections
  (Costs: R1–R3; Fuel and usage: R4–R5; Service: R6–R8; Issues and inspections: R9–R10), each a
  name and one line of what it answers ("What each vehicle cost, and its cost per km").
- **Report** (`/reports/<key>?from=…&to=…&group=…`), one generic screen configured per report
  (columns, summary cards, optional chart, totals):
  - Filter bar: Period (This month, **Last month** (default), Last 3 months, This year, Last
    year, Custom from/to), Group (tree picker, "All groups"; hidden for a limited manager), the
    report's own filters. Filters live in the URL, so a link reopens the same report.
  - Summary cards, a chart where it helps, then the table: all rows, sortable columns (sorted
    in the browser: the whole result is loaded, a deliberate exception for reports), a totals
    row, "Group by: None / Group" (group header rows with subtotals). Vehicle cells link to the
    vehicle profile.
  - **Export CSV** from the loaded rows: UTF-8 with BOM, comma separated, header row with units
    ("Total cost (EUR)", "Distance (km)"), numbers unformatted with "." decimals (money 2
    decimals), dates `YYYY-MM-DD`, vehicle and group as names, the totals row last. File
    `fleeto-<report>-<from>_<to>.csv`.
  - **Print**: the browser's print with a print stylesheet (filters as one text line, no
    sidebar).
  - Empty: "No <fuel entries> in this period." Truncated: "Showing the first 5,000 rows; narrow
    the period or group."
  - Colours: fuel, service, other in the same palette slots as the dashboard.
- Plain list screens of chunks 01–09 (Vehicles, Meter History, Fuel History, Expense History,
  Service History, Work Orders, Issues, Inspections, Service Reminders, Renewals, Contacts) get
  "Export CSV" of the rows the current filters match, through the same CSV writer (reading every
  page up to 5,000 rows). Ours, replacing Fleetio's list-type reports.

### Desktop (admin)
`page/reports.yaml` ("Reports"): `from` / `to` inputs (default last month) and a tab per report
table, each a `grid` observing it with `.args(#{ from, to })`. Plain components, for the admin
to check numbers.

## How the numbers are checked
Scenario tests can't compute query tables (they read empty in tests), so report numbers are
checked on real data with `run_data_script`, computing the same figure from the plain tables
(each report note lists its cross-checks), as the admin and as the demo manager. The distance
worked example above is the reference: the implementer adds those four readings to a scratch
vehicle in the dev database, checks R5 and R1 for the four periods, then deletes the vehicle.
`run_report`'s role refusal is an access test (`access_test_run`); its date refusals are
checked with `run_data_script` calling the action.

## Decisions during build (implementer, 2026-12-15)
- Every `report_*` script starts with the same block (period, `rid`, `link_is`, `vf`): query
  scripts can't `import` from `lib/`, so it is repeated; change it in all ten files together.
  Dates are checked as `YYYY-MM-DD` and record id args reduced to their bare key (`vehicle:f123`,
  `vehicle:⟨01a2…⟩` and `01a2…` all match: Vantage passes UUID ids without the table) before they
  enter the SurrealQL; anything else throws. No args = the last complete month.
- Shapes: vehicle-grain reports read `vehicle` rows with the period on each row (`pf`, `pt`) and
  correlated subqueries; R1/R7 compute service totals in one `{ LET … }` block (the nesting
  limit, 12 `notes/dashboard.md`). R3 counts distinct vehicles with `array::group(vehicle)`.
  R5 days = whole days between the two readings (`duration::days`), at least 1. R9's overdue and
  R10's failure status repeat 05's / 09's expressions (an `expr:` column can't be read inside
  another table's query).
- `run_report`: params as specced (all strings; `report` checked against the fixed map, no enum
  type exists for params). Role: admin or manager (desktop counts as admin). Reads in pages of
  1,000 with `offset`, stops past 5,000 and returns `truncated`. Errors: "Your role (technician)
  can't open reports", "There is no report called "x"", "Pick the period's start and end dates",
  "The end date must be on or after the start date", "Pick a period of at most 3 years".
- Access tests can't run actions (they only check whether a table offers one), so the role
  refusal is checked with `run_data_script` as a technician session; the role rule also gives
  technicians and drivers no report rows (tests/access/reports.yaml).
- Desktop `page/reports.yaml`: a Report dropdown (R1–R10), "Period…" (dialog
  `report_period_form`, from / to as text `YYYY-MM-DD`: no date input on pages) and "Last month";
  one grid per report gated by the dropdown, reading the table with `.args(#{ from, to })`.

### Cross-checks (real imported data; period Nov 2026 unless said)
- Distance worked example on a scratch vehicle (readings 31 Oct 9,800 · 5 Nov 10,000 · 20 Nov
  10,900 · 3 Dec 11,400; deleted afterwards): R5 Nov 1,100 km / 20 d / 55.0; Dec 500 / 13 / 38.5;
  Nov–Dec 1,600 / 33 / 48.5; Oct 0 / 1 / 0.0; `vehicle_cost_month` Nov 1,100, Dec 500. Matches.
- R1: Σ total €32,181.01 and Σ distance 1,026.6 km = Σ `vehicle_cost_month` Nov; BSA100TRNS
  €1,345.74 (fuel €1,101.17 + service €244.57), 56.3 km, as its `vehicle_cost_month` row.
- R3 (2026, future included): Σ €5,844.18 over 41 entries = plain Σ `expense_entry.amount` (41).
- R4 BSA100TRNS: 2 fill-ups, 1,096.445 L, €1,101.17 = plain `fuel_entry` sums; economy from
  Σ(economy × economy_distance) / Σ economy_distance matches the hand computation (sample data
  gives absurd L/100 km: the imported readings barely move).
- R5 BSA100TRNS: start 28 Oct 1.6, end 29 Nov 57.9, 56.3 km, 32 d, 4 readings = its readings.
- R6: 32 entries, Σ €4,931.68 = plain Σ `service_entry.total` (32) = R1's service sum.
- R7: 19 vehicles, 32 entries, 97 task lines, €4,931.68 = R6.
- R8 (Oct–Dec): 238 completed, 3 on time = plain counts of lines with a reminder per entry.
- R9 (Dec): reported 23, resolved 4, open now 29, overdue now 0 = plain `issue` counts.
- R10 (2026): 7 submissions, 8 failed items; failures list 8 = plain failing answers of
  submitted inspections.
- Demo manager: every report returns only Tennessee / Nashville rows; `run_report` as the
  manager gives 5 R1 rows (Tennessee).
- Timing alone (Nov): R1 76 ms (whole 2026: 105 ms), R2 63, R3 3, R4 11, R5 44, R6 20, R7 53,
  R8 5, R9 12, R10 5 + 3 ms. Desktop R1 grid window 87 ms. Under access-test load the same
  queries took 0.3–0.9 s (contention).

### Web (layers 4–5, 2026-12-15)
- `/reports` (index in four sections) and `/reports/:key` (one screen configured in
  `web/fleeto/src/lib/report.ts`: columns, units, totals rules, cards, bars, group-by). Rows come
  whole from `run_report`; sort, totals, group subtotals and CSV are computed in the browser over
  every row (the specced exception). Filters live in the URL (`period`, `from`, `to`, `group`,
  the report's own, `by`, `sort`, `dir`, `measure`).
- Totals: sums; cost per km = Σ cost of km vehicles with ≥ 1 km / Σ their km; price per litre =
  Σ cost / Σ litres; economy and fuel cost per km weighted by full-tank distance; compliance =
  Σ on time / Σ completed; per day = Σ km / Σ days of vehicles that moved.
- R2: long rows pivoted to vehicle × month with a "Show" switch (total, cost per km, fuel,
  service, other) and the stacked monthly bar; default the last 6 complete months. R3 rows summed
  per type unless grouped by group. R8 rows summed per vehicle, with a compliance bar per month.
  R10: two tabs, "By vehicle" and "Failures".
- CSV: BOM, units in the header, raw numbers ("." decimals, money 2 decimals), dates YYYY-MM-DD,
  totals row last; file `fleeto-<report>[-<measure>]-<from>_<to>.csv`. Print: the shell, filters
  and buttons hide; the filters print as one line; small table type.
- Checked in the browser: R1 Nov 2026 total €32,181.01 on screen and in the CSV; R2 CSV Nov column
  €32,181.01, period €155,867.49; the demo manager's fuel report lists only Tennessee /
  Nashville vehicles and shows no group picker; a technician gets "can't open reports" and no
  Reports link.
- Not built: "Export CSV" on the plain list screens (postponed).
- Screenshots: `docs/screenshots/13-operating-costs-by-group.png`, `13-cost-trend.png`.
