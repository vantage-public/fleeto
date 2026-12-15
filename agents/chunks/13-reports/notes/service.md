# Service reports: R6 Service history, R7 Service by vehicle, R8 Reminder compliance

Shared rules: `common.md`. Tables from chunk 06 (`service_entry`, `service_entry_line`) and 07
(`service_reminder`, the line's `on_time`, `reminder_due_date`, `reminder_due_meter`).

## What the user sees (Fleetio)
- **Service History by Vehicle** (/reports/service_entries; Layout "Group by Service Entry",
  0 filters by default = all time): cards Labor Cost $10,540.89, Parts Cost $6,364.76, Total
  Cost $16,958.18; one block per vehicle with rows Service Entry (id), Actual Start Date,
  Actual Completion Date, Duration, Vendor, Primary Meter, Service Tasks ("Tire Rotation •
  Engine Oil & Filter Replacement"), Resolved Issue Summary, Total Labor, Total Parts, Total
  Cost, and a "Total Amount" line per vehicle.
- **Service Entries Summary** (/reports/service_entries/summary): cards Parts, Labor, Total;
  table Vehicle, Group, Type, Status, Last Service Date, # Service Entries, # Service Tasks,
  Duration, Parts, Tax, Total ("BSA105TRNS · Tallahassee · Semi Truck · Active · 12/15/2026 ·
  4 · 14 · 2h 0m · $274.31 · $0.00 · $1,283.14").
- **Service Reminder Compliance** (/reports/service_reminder_compliance): a chart of
  compliance per month (Oct–Dec 2026), "Group: Individual Service Reminders"; table Due At,
  Completed At, On-Time Status ("On Time"), Service Task, Vehicle, Group, Due Meter Value,
  Completed Meter Value; 229 rows.

## Anti-patterns
- All-time default on Service History (102 entries, 50 per page): ours defaults to last month
  like every report.
- Internal ids as the first column ("59928694"): ours shows the completion date and links the
  row to the service entry.
- Compliance rows whose "Due Meter" is 150,002 mi on a truck at 8 mi (the next due point
  printed as if it were the one answered): ours reports the due point the completion answered
  (`reminder_due_date` / `reminder_due_meter`, stored by 07's `apply_service_entry`).

## What Vantage already does
- Service entry totals are rollups and `expr:` columns (06); line `on_time` is stored (07);
  the reports only group and sum.

## Our design

### R6 Service history: `report_service_history`
Grain service entry (id = the service entry; has `vehicle`, so the rule narrows it). Args
`from`, `to` (on `completed_at`), `group`, `vehicle`, `vendor`.
Columns: `vehicle`, vehicle.name, vehicle.group, `completed_at`, `started_at`, `meter`,
`vendor` (name), `reference`, `task_names` (06's expr), `issues_resolved` (the summaries of
issues it or its work order resolved, joined with " • ", through 06's issue link; left out if
06 keeps no such link), `labor_subtotal`, `parts_subtotal`, `tax_amount`,
`total`, `work_order` (number, when it came from one).
Screen: cards Labour, Parts, Total; table grouped by vehicle by default (vehicle header with its
subtotal, "Group by: Vehicle / Group / None"), rows Completed, Meter, Vendor, Tasks, Issues
resolved, Labour, Parts, Tax, Total; a row opens the service entry. Newest first within a
vehicle.
Cross-checks: Σ total = Σ `service_entry.total` in the period (plain read); = R1's service_cost
summed.

### R7 Service by vehicle: `report_service_vehicle`
Grain vehicle. Args `from`, `to`, `group`.
| column | value |
|---|---|
| vehicle, vehicle.name, vehicle.group, vehicle.vehicle_type, vehicle.status | |
| entries | count of service entries completed in the period |
| tasks | count of their lines |
| labor, parts, tax, total | Σ of `labor_subtotal`, `parts_subtotal`, `tax_amount`, `total` |
| last_service | max `completed_at` (all time, not only the period: "Last service") |
Screen: cards Labour, Parts, Total, Entries; table Vehicle, Group, Type, Status, Last service,
Entries, Tasks, Labour, Parts, Tax, Total; totals row. Rows: vehicles with an entry in the
period. (Fleetio's "Duration" left out: durations are mostly empty in practice.)
Cross-checks: Σ over rows = R6's totals for the same period.

### R8 Service reminder compliance: `report_reminder_compliance`
Grain vehicle × month (id from the pair). Args `from`, `to`, `group`, `vehicle`. Over
`service_entry_line` with `service_reminder` set, by its service entry's `completed_at`.
| column | value |
|---|---|
| vehicle, vehicle.name, vehicle.group | |
| month | first day of the completion month |
| completed | count of lines answering a reminder |
| on_time | count with `on_time = true` |
| late | completed − on_time |
| compliance | on_time / completed (0–1; shown "92 %"), empty when completed is 0 |
Screen: a bar per month of the fleet's compliance % (Σ on_time / Σ completed per month), cards
Completed, On time, Late, Compliance for the period; table per vehicle (the web sums its months):
Vehicle, Group, Completed, On time, Late, Compliance, sorted by compliance ascending (worst
first). "Show completions" lists the lines of a vehicle (Due date, Due meter, Completed,
Completed meter, Task, On time / Late) from `service_entry_line` filtered by vehicle and period
(an ordinary read through the API).
Overdue reminders not yet done don't count here: they are on the Service Reminders list
(Overdue tab).
Cross-checks: a vehicle's months equal a plain count of its lines with `service_reminder` set
and `on_time` true/false in the period.

## Scenario
None: query-table reads. `on_time` and the due point are 07's logic, already in
`tests/scenarios/service_reminder.yaml` / `work_order.yaml`.
