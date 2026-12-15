# 13 Standard reports: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint (none:
reports aren't in Fleetio's API), database = our query table. Shared design: `notes/common.md`.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Reports index (ten reports in four sections) | /reports | | | built | | common.md; ours replaces the 39-item list |
| One report screen: period presets, group filter, cards, chart, all rows, totals, group-by, URL filters | /reports/* | | | built | | common.md |
| Export CSV from a report | /reports/* "Export CSV" | | | built | | common.md |
| Print a report | /reports/* "Print" | | | built | | common.md; browser print stylesheet |
| `run_report` action (role check, date checks, 5,000-row cap) | (ours) | | all report tables | built | | common.md; the API can't pass args to entities |
| Distance rule (baseline = last reading before the period) | /reports/vehicles_utilization_summary | | meter_entry | built | | common.md worked example; ours, fixes Fleetio's max − min |
| R1 Operating costs (fuel and energy, service, other, total, cost per km, by group) | /reports/vehicles/operating_cost_summary | | `report_operating_cost` | built | | costs.md |
| R2 Cost trend by month (total, cost per km, per category) | /reports/vehicles_total_cost_trend, /reports/vehicles/cpm_trend | | `vehicle_cost_month` (04, + args, meter distance) | built | | costs.md; two Fleetio reports in one |
| R3 Expenses by type | /reports/vehicles_expense_summary | | `report_expense_type` | built | | costs.md |
| R4 Fuel summary (litres, cost, price/L, L/100 km, fuel cost per km; km and hour vehicles) | /reports/fuel_summary | | `report_fuel`; `fuel_entry.economy_distance` (04 change) | built | fuel_economy.yaml (economy_distance asserts, implementer) | fuel-and-utilisation.md |
| R5 Utilisation (start, end, distance, days, per day) | /reports/vehicles_utilization_summary | | `report_utilisation` | built | | fuel-and-utilisation.md; replacement-year charts left out |
| R6 Service history (entries with tasks, vendor, labour, parts, total) | /reports/service_entries | | `report_service_history` | built | | service.md |
| R7 Service by vehicle | /reports/service_entries/summary | | `report_service_vehicle` | built | | service.md |
| R8 Service reminder compliance (on time / late per month) | /reports/service_reminder_compliance | | `report_reminder_compliance` | built | | service.md |
| R9 Issues summary (reported, resolved, closed in period; open and overdue now) | /reports/issues | | `report_issues` | built | | issues-and-inspections.md |
| R10 Inspections summary and failures list | /reports/inspections_summary, /reports/inspections/failures | | `report_inspections`, `report_inspection_failures` | built | | issues-and-inspections.md |
| Export CSV on the plain list screens (instead of list-type reports) | list screens | | | postponed | | common.md; ours; not built in this round; the report screens export |
| Desktop Reports page (admin) | (ours) | | | built | | common.md |
| Saved reports, Favorites, Share | /reports "Save", "Share" | | | postponed | | Q-13-3; the URL holds the filters, so a link shares a report |
| Other Fleetio standard reports (29) | /reports | | | postponed | | Q-13-1; list-type ones replaced by Export CSV; change-history ones need a history we don't keep |
| Notifications delivery hook-up (named in chunks.md's row 13) | | | notification | postponed | | Q-13-5: delivery channels plug into 07's `send_notification`; no channel chosen yet |
