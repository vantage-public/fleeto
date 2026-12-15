# Cut-over check: ready to switch off Fleetio

Ours (not in Fleetio). Covers the feature row "Cut-over check on the migration page". Builds on
01's migration page and import health report (`import_area_status`, `import_run`,
`import_error`, `lib/fleetio_import.rhai`).

## What the user sees today (Fleeto, chunk 01)
The Migration screen: one row per import area with "In Fleetio" (the last "Check Fleetio"
count), "In Fleeto", last run, status, fetched / new / updated / failed and the message;
buttons Import, Import all, Full re-import, Check Fleetio.

What it can't answer yet: "is everything over, can we stop paying for Fleetio?"
- "In Fleetio" is Fleetio's own estimate, capped at 500 (`estimated_remaining_count`); for
  meter entries, fuel entries, service tasks it says "501".
- "In Fleeto" counts every row, including rows typed in Fleeto, so it can't be compared with
  Fleetio's count.
- "Failed" is the last run's count. An incremental run only re-reads records changed in
  Fleetio, so a record that failed once and never changed again stays missing while the next
  run shows 0 failures.
- Areas Fleetio's API doesn't serve (recalls, charging entries on this account, documents and
  photos, service programs, inspection item failures outside submissions) look complete because
  they have no row.

## Anti-patterns
- None from Fleetio (it has no cut-over). Ours to avoid: a green tick computed from estimates,
  and a verdict nobody can explain. Each "not ready" area says why, in words.

## What Vantage already does
- The import actions, runs and errors (01): nothing new to fetch from Fleetio.
- Long runs with progress: `import_all` already reports `state.progress` / `state.status`.
- The migration screen (web) and the desktop Migration page exist; this adds a banner and
  columns.

## Our design

### The rule (`lib/cutover.rhai`, pure)
`fn area_verdict(a, now)`; `a` is a map: `area`, `label`, `here` (rows in the area's table
with `source == "fleetio"`), `full_run` (the area's latest `import_run` with `scope == "all"`
and `full == true`, as a map, or `()`), `running` (bool: a run of the area is `running`),
`open_failures` (int, below). Returns `#{ area, label, ready: bool, fleetio, here,
open_failures, last_full_at, reasons: [..], notes: [..] }`, where `fleetio` =
`full_run.fetched`. Reasons (each makes `ready` false), in this order:
1. `running` → "An import is running".
2. no `full_run` → "No full re-import yet".
3. `full_run.status != "ok"` → "The last full re-import ended <status>" (`partial`, `failed`).
4. `now − full_run.finished_at > 24 h` → "The last full re-import is older than 24 hours".
5. `open_failures > 0` → "<n> records failed to import" ("1 record failed to import").
6. `here < fleetio` → "<n> records from Fleetio are missing here" ("1 record from Fleetio is
   missing here").
Note (doesn't block): `here > fleetio` → "<n> records here were deleted in Fleetio" ("1 record
here was deleted in Fleetio"; a full re-import can't see deletions; they stay in Fleeto).
`now` is `()` for the current (scenario) time, as 07's `reminder::status(row, now)`.

`fn verdict(areas, now)` → `#{ ready, summary, areas }`: `ready` when every area is ready;
`summary` "Ready to switch off Fleetio" or "Not ready: <n> areas need attention" ("1 area").

`fn manual_areas()`: the list of what the import can't bring, shown under the table and never
blocking: Recalls (not in the API), Charging entries (not served on this account), Documents
and photos (no list endpoint), Service programs (not in the API), Tires, tools, purchase
orders (plan-restricted). Each "Not in Fleetio's API: export from Fleetio and add by hand
if needed".

**Open failures** of an area: the distinct `fleetio_id`s in `import_error` of that area whose
record `<table>:f<fleetio_id>` doesn't exist now. A later run that imported the record clears
it; an old failure that was never retried still counts.

**Why 24 hours, and why a full run.** A full re-import reads every record, so its `fetched` is
Fleetio's exact count (no 500 cap) and its `failed` covers everything. Comparing against the
latest full run, made in the last day after Fleetio stopped being used, is the check. The
24 hours is a fixed default (questions.md).

### Changes to chunk 01's import (for the implementer)
- `import_run` gains `full` (bool, default false); `fi::begin(runs, area, scope, full)` writes
  it; `run_area(t, area, full)` passes it. Older runs read as not full.
- `lib/fleetio_import.rhai` gains `fn area_table(area)` (area → Fleeto table name, e.g.
  `meter_entries` → `meter_entry`), used by `import_area_status` and by `check_cutover`, so the
  map lives once.
- `import_area_status` gains columns `from_fleetio` (int, "From Fleetio": rows with source
  fleetio), `open_failures` (int), `last_full_at` (timestamp), `last_full_fetched` (int, "In
  Fleetio (full)"). "In Fleeto" stays (all rows). Every area of chunks 02–11 is listed (later
  chunks appended theirs as they were built).

### Action `check_cutover`
`kind: script`, label "Check cut-over", admin only (`session.is_desktop() || session.role ==
"admin"`, "Only an admin can check the cut-over"), no params, no writes. For each area in
`fi::areas()`: counts `table(fi::area_table(a)).where("source", "fleetio")`, reads the latest
full run and any running run from `import_run`, computes open failures from `import_error`
and the area table, then returns `cutover::verdict(list, now)` plus `manual:
cutover::manual_areas()`. Reads plain tables only (not the query table), so scenario tests
run it.

### Final full re-sync
No new import code: the web "Final full re-sync" button runs `import_all` with `full: true`
after a confirm: "Ask everyone to stop entering data in Fleetio first. This re-reads every area
from Fleetio, about <m> minutes at 50 requests a minute." (`m` = Σ last full `fetched` / 100
per page / 50 per minute, rounded up, at least 1; "a few minutes" on a first run). Progress
shows as for "Import all". When it finishes the screen runs `check_cutover` again.

### Screens
- **Web, Migration** (admin): a banner on top from `check_cutover` (run on open and after every
  import): green "Ready to switch off Fleetio · last full re-sync 15 Dec 2026 14:20", or amber
  "Not ready: 3 areas need attention" with the areas and reasons listed. Buttons "Final full
  re-sync" and "Check again". The area table gains "From Fleetio", "In Fleetio (full)", "Open
  failures" (links to that area's failures) and a Ready column (green tick or the first reason).
  Under the table, "Not imported" with `manual_areas()`.
- When ready, the banner adds the steps: "1. Download your Fleetio data export for your
  records. 2. Cancel the Fleetio subscription. 3. Remove the Fleetio API key from Fleeto's
  settings (`secret.fleetio_*`); Fleeto keeps working." Nothing in Fleeto switches itself off.
- **Desktop, Migration**: toolbar "Check cut-over" (shows the returned summary and reasons in
  the action's result) and the new columns.

## Scenario
`tests/scenarios/cutover.yaml` with `tests/fixtures/cutover.json`: the rule on hand-built areas
(ready; never fully imported; old full run; failed run; a failure never retried; missing rows;
deleted-in-Fleetio note; running import), and `check_cutover` over a fixture where vehicles are
complete, meter entries have one failure that a later incremental run fixed and one that was
never retried, and every other area has no full run yet. Access to the action (admin only) is
an access check, not a scenario.

## Decisions during build (implementer, 2026-12-15)
- **"From Fleetio" = rows with a `fleetio_id`, not `source == "fleetio"`.** Seeded rows that the
  import matched by name keep `source: fleeto` with Fleetio's id (issue priorities 5, work order
  statuses 3, most renewal types): counted by source they'd read "5 records from Fleetio are
  missing here" forever. Open failures likewise look the record up by `fleetio_id` in the area's
  tables (keys differ per area: `fr…` VMRS, `fv/fc…` renewals, `fi/fd…` files).
- `lib/fleetio_import.rhai`: `begin(runs, area, scope, full)` writes `full`; `area_tables(area)`
  (part settings = categories, manufacturers, locations, reasons) and `area_table(area)`.
  `import_run.full` (bool, default false). `import_area_status` gains `from_fleetio`,
  `open_failures`, `last_full_at`, `last_full_status`, `last_full_fetched`.
- `lib/cutover.rhai`: a failed full run's `fetched` isn't Fleetio's count, so missing / deleted
  counts are compared only after a run that didn't fail (the "failed" case shows only "ended
  failed").
- Desktop: `page/cutover.yaml` ("Cut-over Check" under Migration, and a "Check cut-over" button
  on the Migration page): Check cut-over (shows the summary, each not-ready area with its reasons,
  notes, the switch-off steps when ready and the not-imported list), Final full re-sync (confirm
  `confirm_resync`, then `import_all { full: true }`), and the area table with the new columns.
  `check_cutover` is in the API's actions for the web screen.
- Real data today: "Not ready: 32 areas need attention" (no full re-import with the `full` flag has
  run yet); open failures 0 in every area (the 13 `import_error` rows were all imported later).
  `check_cutover` takes 268 ms.
- Checked: technician and limited manager get "Only an admin can check the cut-over"
  (`run_data_script` as those sessions).
