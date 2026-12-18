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
