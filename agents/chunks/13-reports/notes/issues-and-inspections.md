# R9 Issues summary and R10 Inspections summary and failures

Shared rules: `common.md`. Tables from chunk 05 (`issue`) and 09 (`inspection`,
`inspection_answer`).

## What the user sees (Fleetio)
- **Issues Report** (/reports/issues; 0 filters = all time): "Summary" counts Open 25, Overdue
  0, Closed 2, Resolved 6; "Top Vehicles" (BSA104TRNS · Active • Semi Truck • Atlanta · 6);
  table Issue (#33), Status, Summary, Reported By, Assigned, Due Date, Due Meter, Asset Record
  Type, Name.
- **Inspection Submissions Summary** (/reports/inspections_summary; tabs Submissions by
  Vehicle / by User; filters Inspection Submitted (default last 30 days), Inspection Failed
  Items, Inspection Form): "Top Submissions by Vehicle" bar chart; table Name, Submissions
  Count, Forms Count, Average Duration ("9s"), Group, listing every vehicle (zeros too).
- **Inspection Failures List** (/reports/inspections/failures): the failed items of submitted
  inspections (vehicle, form, item, answer, remark, date, status).

## Anti-patterns
- Issues "report" = the Issues list again, with all-time counts: ours counts issues reported,
  resolved and closed **in the period** plus the open and overdue backlog now, per vehicle.
- A vehicle bar chart full of zeros (19 of 20 bars at 0): ours sorts by count and shows only
  vehicles with submissions in the chart; the table still lists the rest (filter "Only with
  submissions").

## What Vantage already does
- `issue.is_overdue`, `time_to_resolve_h` (05) and `inspection.failed_count`, `duration_s`,
  `inspection_answer.failure_status` (09) are columns already; the reports only count.

## Our design

### R9 Issues summary: `report_issues`
Grain vehicle. Args `from`, `to`, `group`, `vehicle`.
| column | value |
|---|---|
| vehicle, vehicle.name, vehicle.group | |
| reported | issues with `reported_at` in the period |
| resolved | `resolved_at` in the period |
| closed | `closed_at` in the period |
| open_now | status open (today, whatever the period) |
| overdue_now | `is_overdue` (today) |
| avg_hours_to_resolve | average `time_to_resolve_h` of those resolved in the period |
| from_inspections | reported in the period with origin `inspection` |
Rows: vehicles with any of these non-zero.
Screen: cards Reported, Resolved, Closed (in the period), Open now, Overdue now, Average time to
resolve ("2.5 days" above 48 h, else hours); table Vehicle, Group, Reported, Resolved, Closed,
Open now, Overdue now, Avg time to resolve, From inspections; sorted by Open now descending
(Fleetio's "Top Vehicles"). Numbers link to the Issues list filtered by vehicle and status.
Cross-checks: Σ reported = plain count of `issue` with `reported_at` in the period; Σ open_now
= the dashboard's Open issues card.

### R10 Inspections: `report_inspections` and `report_inspection_failures`
`report_inspections`, grain vehicle; args `from`, `to` (on `submitted_at`), `group`,
`vehicle`, `form`. Every vehicle not archived (zeros included, as Fleetio).
| column | value |
|---|---|
| vehicle, vehicle.name, vehicle.group | |
| submissions | submitted inspections in the period (drafts never count) |
| forms | distinct forms used |
| with_failures | submissions with `failed_count > 0` |
| failed_items | Σ failed_count |
| avg_duration_s | average `duration_s` |
| last_submitted | max `submitted_at` (all time) |

`report_inspection_failures`, grain inspection answer (id = the answer; `vehicle` from its
inspection, so the rule narrows it); args as above; answers with `result = fail` of submitted
inspections in the period: vehicle, inspection submitted_at, form name, item label, the
answer (value_text / value_number), remark, `failure_status` (Needs action / Open issue /
Resolved / Acknowledged, 09's labels and colours), issue number.

Screen: one report with two tabs. "By vehicle": cards Submissions, With failures, Failure rate
(with_failures / submissions, "17 %"), Failed items; a horizontal bar of submissions per
vehicle (vehicles with submissions only, largest first); table Vehicle, Group, Submissions,
Forms, With failures, Failed items, Avg duration ("4 min", "11 s"), Last submitted; filter "Only
with submissions". "Failures": the failures list, newest first, filter by failure status; a row
opens the inspection. ("By user" from Fleetio is left out by default, Q-13-1.)
Cross-checks: Σ submissions = plain count of submitted `inspection` in the period; failures
count = plain count of failing answers.

`run_report` keys: `issues`, `inspections`, `inspection_failures`.

## Scenario
None: query-table reads. Failure status and issue creation are 09's logic
(`tests/scenarios/inspection.yaml`).
