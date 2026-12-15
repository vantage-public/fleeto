# Faults: list, status, issue from a fault, fault rules, telematics source

Covers "Faults list", "Fault status", "Fault rules", "Fault source column ready for a telematics
provider" and the fault part of the import. Studied 2026-12-15: /faults in the trial account
(16 sample faults from Geotab) and the API.

## What the user sees
- **/faults** "Faults": "Fault Monitoring is on"; tabs All, Open, Pending, Resolved, Ignored;
  quick filters Vehicle, Vehicle Group, Fault Critical; Filters; sorted by last occurred, newest
  first. Columns: Vehicle, Code ("P0299", "SPN 520210 FMI 2"), Critical, Name ("Turbocharger
  Underboost Condition"), Description, Last Occurred Date, Status (Open, Pending, Resolved,
  Ignored), Issue ("#14").
- Several faults point to one issue (#14 has P0299 and P0401; #13 has three). A fault with an open
  issue is Pending; resolving the issue resolved its faults (#13).

## What the API shows
- `faults`: id, source ("geotab"), name, description, code, count, vehicle_id, external_id
  ("demo-device-6031753"), last_occurred_at, status (`open`, `pending`, `resolved`, `ignored`),
  fault_rule_id, idempotency_key, created_at, updated_at. No issue id: the link is
  `issue.fault_id`, one fault per issue.
- `fault_rules` (not studied in the UI: the trial has Fault Monitoring sample rules): which codes
  create issues automatically and with which priority.

## Anti-patterns
- The fault–issue link stored on the issue (one fault) while the screen shows many faults per
  issue. Ours stores it on the fault (`fault.issue`), so many faults share one issue.

## What Vantage already does
- List, tabs as filters, binder on the desktop, live updates (new faults from a provider appear
  without a reload).

## Our design
Table `fault`: vehicle (→ vehicle, required), code (string, required, searchable), name,
description, is_critical (bool), status (`open` / `pending` / `resolved` / `ignored`, default
open; labels and colours red, amber, green, grey), occurrences (int, Fleetio `count`),
first_occurred_at, last_occurred_at (timestamp), issue (→ issue), external_id (the provider's
device or event id), provider (string, "geotab", the telematics system that raised it), source (`fleetio`, `fleeto`, `telematics:<provider>`), conventions.
Relations `vehicle.faults`, `issue.faults`.

Faults come from outside (telematics). Nobody types them, except an admin on the desktop for a
test. The telematics plug-in point (decision): a provider import upserts `fault` rows keyed
`<provider>:<external_id>:<code>` with its `source`, adding to `occurrences` and moving
`last_occurred_at` when the same code repeats while not resolved; nothing else changes.

Actions:
- `create_issue_from_fault` (row action on `fault`, `when: row.issue == ()`, label "Create
  issue"): calls `save_issue` with summary "[Fault] <name>", description "<code>: <description>",
  origin fault, priority High when critical else the default; sets `fault.issue` and status
  `pending`. Refuses "Fault <code> already belongs to issue #<n>" when linked. For several faults of one vehicle at once: toolbar "Create one issue" on the
  selection (same vehicle required: "Pick faults of one vehicle").
- `link_fault_to_issue` (row action; param issue, open issues of the same vehicle): sets issue,
  status pending.
- `ignore_fault` / `reopen_fault` (row actions): status ignored / open (only without an open
  issue: "Fault P0299 belongs to issue #14; resolve or close the issue").
- Issue actions move linked faults: resolve → resolved, close → ignored, reopen → pending,
  delete → open (issues.md).

Fault rules: **not built** (Q-05-6): they only matter with a telematics feed, which is decided
for later. The provider import is where "this code makes an issue" will live.

Who: admin, manager, technician act on faults; driver reads.

Import (`import_faults`, area `faults`): `faults` → `fault:f<id>` (status as given,
occurrences = count, last_occurred_at, external_id, is_critical false — Fleetio's "Critical"
isn't in the API; `source` = `fleetio`, and Fleetio's own `source` value ("geotab") goes to
`provider`). Runs before issues (issues set `fault.issue`).
Migration row "Faults".

Screens: **Faults** list (Fleetio's tabs and columns; Issue column links the issue; row actions
above); vehicle profile tab "Faults" (shown when the vehicle has any); issue page "Faults" card
listing linked faults.

## Scenario
`tests/scenarios/issue.yaml`: scenario `fault-to-issue` (issue from a critical fault: High,
pending; a linked fault refused) and `lifecycle` (resolve → fault resolved, reopen → pending,
close → ignored).
