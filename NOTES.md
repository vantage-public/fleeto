# Performance notes (phase 7, 2026-12-15)

Measured on the dev data (20 vehicles, 577 meter readings, 120 service reminders, 106 work
orders, 51 files) against the local SurrealDB 3.3.5, with five web clients connected. Budgets:
one query per list, tile or dropdown; no repeats; slowest query < 100 ms; 0 queries/s idle
apart from a declared refresh; stalls < 400 ms; settled (warm) < 1 s; sign-in < 1 s; no
background-query warnings on `api:fleeto`.

## What changed

- **`$parent` sub-queries → `LET` blocks.** SurrealDB 3.3 skips the index for
  `WHERE x = $parent.y` in a projected sub-query, so every computed (`expr:`) column scanned
  its child table once per row. Every such column now binds the row's keys first
  (`{ LET $p_id = $this.id; … WHERE fk = $p_id }`), which uses the index. Values compared row
  by row before and after (identical, bar float rounding in two averages):

  | table (all rows) | before | after |
  |---|---|---|
  | service_reminder (120) | 867 ms | 49 ms |
  | work_order (106) | 696 ms | 16 ms |
  | contact (53) | 513 ms | 7 ms |
  | service_entry (105) | 414 ms | 18 ms |
  | vehicle (20) | 334 ms | ~200 ms (photo: planner picks the `state` index) |
  | work_order_line (300) | 230 ms | 7 ms |
  | group_cost_month (66 rows, dashboard) | 150–300 ms | 77 ms |

  Also: issue, part, part_stock, purchase_order(_line), part_category, part_manufacturer,
  fleet_status_count, vehicle_cost_month. service_reminder's three roll-ups became `expr:`
  blocks (Vantage renders roll-ups with `$parent`, FEEDBACK.md). No `RETURN` in blocks a
  WHERE can use (SurrealDB ends the statement there, FEEDBACK.md).
- **group_cost_month** reads each group's vehicle ids once (`vehicle INSIDE $vs`) instead of
  following `vehicle.group` per entry; numbers identical to before and to the sum of
  vehicle_cost_month (€184,279.94 and 18,642.1 km over Jul–Dec 2026).
- **Imports skip unchanged rows** (lib/fleetio_import.rhai `unchanged`, `upsert_if_changed`):
  a re-pull rewrote every row, and each write re-listed every open web list. One "Pull from
  Fleetio" on BSA104TRNS: ~420 writes before, ~35 after; `meter_entries` 411 background
  queries/min before, no warning after. The vehicle row still gets its `fleetio_synced_at`.
- **import_error** lost its unused dotted column `run.started_at`; with it, the `import_errors`
  web list re-listed on every write of the pull (62/min) although no error row was written.
- **Migration page** (desktop) refreshes its area report every 15 s, not 5 s.
- **Bug found on the way:** `import_run.full` was declared in the table but missing from the
  database schema, so every import and "Pull from Fleetio" failed ("Found field 'full'").
  Added to tests/schema.surql and to the live database.

## Known misses (a)–(e)

| miss | before | after |
|---|---|---|
| (a) desktop Service Reminders | 19.8 s once; window query 888 ms | window query 49 ms (see table below) |
| (a) web reminders list | seconds | settled 194 ms warm |
| (b) web Documents, 51 rows | ~5 s | settled 137–161 ms (contacts dropdown 513 → 7 ms) |
| (c) admin web home | 2.1 s, 13 queries | settled 84–263 ms warm; group_cost_month 77 ms |
| (d) import_runs / import_errors | ~64 background queries/min | no warning during a pull with /migration open |
| (e) pull_vehicle, meter_entries | 118 (411 measured) queries/min | no warning |

## Web lists after paging (architecture fix PR A, 2026-12-15)

Every web list now reads one server window of 50 rows (`components/DataTable.tsx`
`useServerList`), sorted by the header the user clicks, plus one `count` for "1–50 of N".
Nothing loads 200–500 rows any more. Measured with `query_log` on, admin, warm, settled =
last DOM change after an in-app navigation:

| screen | settled ms | queries for the list | slowest | rows / total |
|---|---|---|---|---|
| /meter-history | 73 | window 50 + count; Next: window `START 50` | 6.0 ms | 50 / 580 |
| /service-tasks | 4 | window 50 + count | 2.2 ms | 50 / 400 |
| /work-orders | 97 | window 50 + count; Next: window `START 50` | 21.9 ms | 50 / 106 |
| /service-history | 94 | window + count | 11 ms | 50 / 105 |
| /service-reminders | 109 | window + count | 19.5 ms | 50 / 120 |
| /contact-renewals | 76 | window + count | 5.7 ms | 50 / 84 |
| /fuel | 69 | window + count | 3.2 ms | 50 / 58 |
| /documents | 96 | window + count | 13.4 ms | 50 / 51 |
| /contacts | 81 | window + count | — | 50 / 53 |
| /issues | 82 | window + count | 5.3 ms | 29 / 29 |
| /vehicles | 9 | window + count | — | 20 / 20 |
| every other list (17) | 4–89 | window + count | < 15 ms | all |

No per-row queries, no repeats, every list settled under 110 ms. The count is a second query
per list: the window's own total is only exact once the whole set is sent, so it can't give
"of N" for page 1. The work order page's service-task picker still loads its 400 tasks in one
window (a dropdown, not a list).

## Web lists load as you scroll (2026-12-15)

The user's decision (agents/README.md): no Previous / Next, every list loads on demand, fast on
very long tables, the same keys everywhere. `components/DataTable.tsx` now virtualises every list:

- The page scrolls as before (the shell's `<main>`); the list renders only the rows in view plus
  8 above and below, and pads the rest, so the scrollbar covers the whole set. No virtualiser
  package: the rows are the presentational tables' own (`tbody > tr`, or the phone `ul > li`
  cards), measured after each render, so tables and cards need no code of their own.
- One server window of 150 rows (`useWindow`) follows the scroll in steps of 50 rows, moved 90 ms
  after the scroll stops: one `viewport` per stop, none while the scroll stays inside the window.
  One `count` (`useCount`) sizes the scrollbar; the count shows as "100,580 readings" only when
  exact, else "150+ readings". A thin striped "Loading rows 501–540…" strip marks rows not back
  yet; the last rows stay rendered meanwhile, so the header never flashes away.
- The header row sticks under the app bar; the count line sticks to the bottom of the screen.
- Sorting and filters reset the list to the top. Small sets (150 rows or fewer) are held whole.
- Sums (Fuel, Expense and Service History, and the vehicle tabs): shown only when the whole
  matching set is loaded (150 rows or fewer, `list.all`), so they are exact. Over that the sum row
  is left out and a line says "Sums show when the filters match 150 entries or fewer (1,234
  entries now)". No partial sums.
- Converted from fixed windows: purchase order receipts, unfinished inspections (a list above
  Inspection History that takes the keys only once clicked), My Vehicles. My Vehicles' due
  inspections now ask the server for the due schedules of those vehicles instead of loading all
  schedules and filtering in the browser.
- Pickers: the "Service task" quick filters on Service History and Service Reminders are a
  search box that asks the server as you type (first 20 matches, 200 ms after typing stops). The
  renewal form's duplicate check asks for the chosen subject's renewals only (was 2,000 rows).
  Not converted: the task pickers inside the work order, service entry, reminder and program
  forms (400 tasks, one window each). Those forms are presentational (the gallery renders them
  with no server) and name the chosen lines from the same list; a server-searched picker there
  means passing a picker component into each form. Left for the forms pass.
- Server workaround: below an entity's `collection_limit` (500) vantage-server answers a window
  only once its copy of the list has grown that far, one page per request, else after 15 s. The
  list asks again every 600 ms (4 times), which covers any jump in the first 500 rows (0.8 s for
  row 250). Far jumps past that come back empty (FEEDBACK.md); the strip then says "The server
  hasn't sent rows …".

### Keys, tried on every list screen (admin, 1420 × 1029, and Fuel at 390 × 844)

↑ ↓ move one row, PgUp / PgDn a screenful, Home / End the first / last row (End loads the last
window), Enter opens, `/` focuses the search, Esc returns to the list. The selected row has a
brand bar and tint (stronger while the list has focus). Tables get `role="grid"`,
`aria-rowcount` and `aria-rowindex`; phone cards get `aria-setsize` / `aria-posinset`; a polite
live region reads "Row 12 of 58 fuel entries".

| screen | keys tried | result |
|---|---|---|
| Vehicle List | ↓ ↑ PgDn PgUp End Home / Esc Enter (real key presses) | all work; Enter opens the vehicle |
| Vehicle Assignments (list view) | ↓ End | work; the timeline view is a chart, not a list |
| Meter History | ↓ ↑ PgDn PgUp End Home Enter | work; End at row 581; no search box, so / does nothing |
| Inspection History, Item Failures, Schedules, Forms | ↓ ↑ PgDn PgUp End Home Enter | work; Enter opens the inspection / form |
| Issues, Work Orders, Vendors, Contacts, Places, Documents, Parts, Purchase Orders | ↓ ↑ PgDn PgUp End Home / Esc Enter | all work; Documents' Enter opens the file viewer |
| Faults, Service History, Service Reminders, Notifications, Vehicle / Contact Renewals, Fuel, Expenses | ↓ ↑ PgDn PgUp End Home Enter | work; no search box on these |
| Service Tasks | ↓ PgDn End Home / Esc (e2e) | work; rows have no page, so Enter does nothing |
| Parts: Low stock, a location tab | ↓ End Enter | work; Enter opens the part |
| Recalls, Service Programs | — | empty lists (0 rows): keys do nothing |
| Vehicle profile tabs: Meter, Fuel, Issues, Service, Work Orders, Expenses | ↓ End | work in each tab |
| Fuel at phone width (cards) | End Home PgDn ↓ | work; the selected card stays above the count line |

### Load test: 100,000 meter entries (removed again)

100,000 rows `note: "LOADTEST"` on BSA100–102TRNS, written with SurrealDB's SQL endpoint in 10
batches of 10,000 (about 0.8 s each), dated 1920–2011 so no vehicle's current meter changed.
Meter History, admin, 1420 × 1029:

| measure | result |
|---|---|
| first settle (cold, while the desktop recomputed after the insert) | rows 2–32 and "100,580 readings" in 30 s; the API's `count` took 1.8–12 s while the datasource was congested, 85–143 ms once calm |
| smooth scroll, 60 px a frame for 3 s (rows 1–530) | one window per 50 rows (`START 50`, `100`, … `500`), answered in 1–180 ms; frame p50 8.3 ms, p95 9.8 ms, max 11.5 ms; no long tasks |
| scroll to row 450 in jumps of 2,000 px | settled; no repeated windows |
| scroll to the middle (row 50,250) | **fails**: vantage-server answers the window with 0 rows after 15 s and never queries the database |
| End (row 100,500) | **fails** the same way |
| sort by Reading | one `open_table` sorted by value, 171 ms to rows 2–32, scroll back to the top |
| window queries in SurrealDB itself (`ORDER BY date DESC LIMIT 150 START n`) | 18 ms at 0, 91 ms at 50,250, 85 ms at 100,430: under 100 ms with the existing `(vehicle, date)` index; a `date` index may help the sort |
| desktop `perf_stats` during the test | 0 stalls, frame median 15 ms |
| side effects | while the rows existed, every vehicle's `current_meter` subquery (`ORDER BY date DESC, value DESC LIMIT 1`) slowed the desktop's queries to 7–19 s: it needs an index on `(vehicle, void, is_secondary, date)` |

All 100,000 rows deleted afterwards: `meter_entry` is back to 580 rows, 0 with `LOADTEST`.
Screenshot with the rows present: `docs/screenshots/15-lists-scrolling.png` (row 642 of 100,580).

### Far windows: root cause and indexes (second load test, 2026-12-15)

Same 100,000 rows (`LOADTEST`, BSA100–103TRNS, dated 1950–2018, 10 batches of 10,000 through
the surreal-cli service, about 1 s each), probed with a bare WebSocket script (sign in, `open_table
meter_entries sort [date, desc] limit 150`, then `viewport`), `query_log` and the API's debug feed.

- **Root cause (vantage-server):** a SurrealDB-backed collection is filled from the top, one page
  of the open's `limit` (150; 500 without a limit) per query: `ORDER BY date DESC LIMIT 150
  START 300`, `START 450`, … A `viewport` past the rows already copied waits for that walk and
  is answered after 15 s with whatever it covers (often 0 rows), even when the walk passed the
  window long before; its rows go out only with the next request. The walk goes on while the
  collection is open and stops when it closes. It never jumps to `START 50000`, which SurrealDB
  answers in 85 ms.
- **Levers tried, none changes it:** `api: { collection_limit: 150 }`, `0`, `1000`;
  `load: instant` and `load: manual` (with `collection_limit: 150`); no `limit` on the open (the
  walk then steps 500 rows). Each try: `viewport 50000` → 0 rows after 15 s. `api/fleeto.yaml`
  is unchanged.
- **Walk speed:** 12,300 rows copied in 15 s without a `date` index, 23,250 with one. Asking
  again every 3 s, row 50,000 arrived after 78 s; the End would take about twice as long.
- **The walk loads the shared database:** during it the desktop's vehicle list window took 9.4 s
  and service reminders 8.7 s (both read `meter_entry` per vehicle).

Indexes added (tests/schema.surql and the live database):

| index | query | before | after |
|---|---|---|---|
| `meter_entry_current` (vehicle, void, is_secondary, date, value) | a vehicle's newest reading (`current_meter`, `vehicle_meter`), 25,000 readings | 57 ms (index scan of all the vehicle's rows, then top-1 sort) | 0.05 ms (one index entry) |
| the same | every vehicle's current meter, 100,580 rows | 228 ms | 1.4 ms |
| `meter_entry_date` | Meter History page 1, `ORDER BY date DESC LIMIT 150` | 16 ms (sort of 100,580 rows) | 1.9 ms (backward index scan) |
| the same | `… LIMIT 150 START 50000` | 99 ms | 85 ms |

Also an index on the default sort of each other long list (fuel_entry.date,
expense_entry.date, charging_entry.started_at, service_entry.completed_at, comment.created_at,
notification (recipient_key, created_at), inventory_entry.occurred_at, import_error.created_at,
attachment.uploaded_at, inspection.submitted_at), so each page the server walks is an index scan.

All 100,000 rows deleted again in 10 batches: `meter_entry` is back to 580, 0 `LOADTEST`.

## Web screens (phase 7, admin, warm, settled = last DOM change)

Sign-in (admin demo button → home): 74 ms.

| screen | settled ms | rows |
|---|---|---|
| / (home) | 263 | tiles |
| /my-vehicles | 314 | — |
| /vehicle-assignments | 318 | — |
| /contacts | 97 | 53 |
| /vendors | 98 | 16 |
| /places | 84 | 1 |
| /vehicles | 10 | 20 |
| /vehicles/:id (BSA104TRNS) | 188 | profile |
| /meter-history | 90 | 100 |
| /fuel | 347 | 58 |
| /expenses | 97 | 42 |
| /issues | 122 | 29 |
| /faults | 89 | 3 |
| /work-orders | 515 | 106 |
| /my-work-orders | 91 | 0 |
| /service-history | 338 | 106 |
| /service-tasks | 18 | 400 |
| /service-reminders | 194 | 120 |
| /service-programs | 82 | 0 |
| /notifications | 5 | 0 |
| /vehicle-renewals | 101 | 21 |
| /contact-renewals | 89 | 84 |
| /inspections | 107 | 7 |
| /inspections/failures | 76 | 8 |
| /inspections/schedules | 68 | 3 |
| /inspection-forms | 6 | 3 |
| /recalls | 79 | 0 |
| /parts | 93 | 1 |
| /part-locations | 4 | 2 |
| /purchase-orders | 91 | 2 |
| /settings/part-categories | 3 | 8 |
| /settings/part-manufacturers | 3 | 1 |
| /documents | 137 | 51 |
| /settings/groups | 33 | 10 |
| /settings/statuses | 27 | 5 |
| /settings/types | 54 | 25 |
| /reports | 5 | on demand |
| /migration | 104 | 65 |
| /cutover | 461 | 32 |

## Desktop pages

From the desktop's own fetch stats (`perf_stats.fetches`, page pipelines only, 10 s after
`ui_navigate`): every page opens with one fetch per list (two where a binder also counts its
rows or two grids share the page). No stall on any page (`stalls.max_ms` 0 over the whole run).
"Slowest" is the page's main query run on its own against SurrealDB after the changes (best of
three, 100 rows, every computed column), since `query_stats` mixes in the web clients' queries.

| page | fetches on open | slowest query | changed |
|---|---|---|---|
| dashboard | 11 (one per tile) | group_cost_month 77 ms | LET rewrite of group_cost_month, fleet_status_count |
| reports | 1 (the chosen report) | report_operating_cost ≤ 98 ms | — |
| vehicles | 1 | vehicle 13 ms (was 334) | LET; photo sub-query `WITH INDEX attachment_vehicle` |
| vehicle_assignments | 2 | < 11 ms | — |
| meter_history | 1 | < 20 ms | — |
| expense_entries | 1 | < 11 ms | — |
| inspections | 2 | < 11 ms | — |
| inspection_failures | 1 | < 18 ms | — |
| inspection_schedules | 2 | < 9 ms | — |
| inspection_forms | 2 | < 13 ms | — |
| issues | 1 | issue 4 ms | LET |
| faults | 2 | < 7 ms | — |
| recalls | 1 (window asked twice) | < 2 ms | — |
| service_reminders | 1 | service_reminder 45 ms (was 888; 19.8 s once) | LET; roll-ups → `expr:` |
| renewals | 1 | < 22 ms | — |
| service_entries | 1 | service_entry 16 ms + subtotals 3 ms (was 414 + 74) | LET; roll-ups → `expr:` |
| work_orders | 1 | work_order 16 ms + subtotals 7 ms (was 696 + 159) | LET; roll-ups → `expr:` |
| service_tasks | 1 | < 15 ms | — |
| service_programs | 1 (window asked twice) | < 7 ms | — |
| parts | 1 | part 1 ms | LET |
| part_stock | 2 | 1 ms | LET |
| inventory_entries | 2 | < 11 ms | — |
| purchase_orders | 2 | 1 ms | LET |
| part_locations | 2 | < 14 ms | — |
| vendors | 2 | < 11 ms | — |
| fuel_entries | 1 | < 17 ms | — |
| charging_entries | 1 | < 6 ms | — |
| places | 2 | < 9 ms | — |
| contacts | 1 | contact 6 ms (was 513) | LET; photo `WITH INDEX` |
| attachments | 1 | attachment 4 ms | — |
| vehicle_groups … inventory_reasons (14 settings lists) | 1–2 each | < 20 ms | — |
| notifications | 1 | < 15 ms | — |
| users | 2 | < 9 ms | — |
| migration | 2 (areas, failures) | import_area_status ≤ 58 ms | refresh 5 s → 15 s |
| import_runs | 1 | < 10 ms | — |
| cutover | 1 | import_area_status ≤ 68 ms | — (refresh 30 s, declared) |

## Idle and the API feed

- Idle minute after the changes (desktop and two web clients open): 0 queries on `fleeto`;
  4 `auth` gets a minute (each web client's session check).
- Declared refreshes: dashboard tiles 300 s, Migration 15 s, Cut-over 30 s.
- `api:fleeto` warnings left: during a "Pull from Fleetio" (an admin's deliberate bulk job)
  the open web lists still re-query once per written row (`meter_entries` 128, `fuel_entries`
  102 in the minute of a later pull). Fewer rows are written now (unchanged rows are skipped);
  the per-write re-listing is Vantage's (FEEDBACK.md, "Every write re-lists open API lists").
- Sign-in through the web page (admin demo account): 74 ms to the home screen.

## Still over budget

- Bulk imports: background re-lists per written row while web lists are open (FEEDBACK.md).
- Building an API entity for a lookup table takes 100–700 ms on a reload or new web client
  (`slow entity open on caller thread`), not a query cost (FEEDBACK.md).
