# 12 Dashboard and cut-over check: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our table or query table.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Vehicle status tile (counts per status, colour) | /dashboard Assets | | `fleet_status_count` (query, status × group) | built | | dashboard.md; list with bars, not a pie |
| Vehicle assignments tile (assigned / unassigned) | /dashboard Assets | | `vehicle` count by `current_operator` | built | | dashboard.md |
| Open issues tile (open, overdue) | /dashboard Needs Attention | | `issue` counts | built | | dashboard.md |
| Service reminders tile (overdue, due soon) | /dashboard Needs Attention | | `service_reminder` counts | built | | dashboard.md; counts reminders (the list it opens), not vehicles |
| Renewal reminders tile (vehicle and contact, overdue, due soon) | /dashboard Needs Attention | | `renewal` counts | built | | dashboard.md; one card, vehicle/contact split in the sub line |
| Inspection submissions and failed items tile | /dashboard Inspections | | `inspection_answer` count (needs action) | built | | dashboard.md: "failures to review" card only; failure-rate and submission charts not built (Q-12-2) |
| Work orders by status tile | (not on Fleetio's default dashboard) | | `work_order` counts | built | | dashboard.md: technician home "My work" |
| Costs tile: total, per vehicle, per meter unit, by month (fuel, service, other) | /dashboard Cost | | `group_cost_month` (query, group × month, base `vehicle_cost_month`) | built | | dashboard.md; one stacked bar instead of four charts; last-month total and cost per km |
| Recent comments / activity feed | /dashboard Recent Activity | | comment | postponed | | Q-12-9 (left out by default) |
| Role-aware home (manager overview, technician "My work", driver "My vehicles") | (ours) | | | built | | dashboard.md; ours |
| Group picker on the overview | /dashboard "All groups" | | | partly | | dashboard.md; renewals and inspection failures stay fleet-wide under the picker (their API entities have no group filter) |
| Desktop dashboard page | (ours) | | | built | | dashboard.md |
| Cut-over check on the migration page: per area Fleetio count vs ours, rows that failed, last full sync, verdict | (ours) | every list endpoint | import_run (+ `full`), import_error, `import_area_status` (+ columns) | built | cutover.yaml#rule, #check | cutover-check.md; ours |
| Final full re-sync before switching off | (ours) | every list endpoint | import_run | built | | cutover-check.md; `import_all` with `full: true`, then `check_cutover` |
