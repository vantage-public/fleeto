# 12 Dashboard and cut-over check: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Vehicle status tile (counts per status, colour) | /dashboard | | (query table over vehicle) | not yet | | |
| Vehicle assignments tile (assigned / unassigned) | /dashboard | | (query table) | not yet | | |
| Open issues tile (open, overdue) | /dashboard | | (query table over issue) | not yet | | |
| Service reminders tile (overdue, due soon) | /dashboard | | (query table over service_reminder) | not yet | | |
| Renewal reminders tile (vehicle and contact, overdue, due soon) | /dashboard | | (query table) | not yet | | |
| Inspection submissions and failed items tile | /dashboard | | (query table) | not yet | | |
| Work orders by status tile | /dashboard | | (query table) | not yet | | |
| Costs tile: total, per vehicle, per meter unit, by month (fuel, service, other) | /dashboard | | (query table) | not yet | | |
| Recent comments / activity feed | /dashboard | | comment | not yet | | |
| Cut-over check on the migration page: per area, Fleetio count vs ours, rows that failed, a final "import changes since" run | (ours) | every list endpoint, `filter[updated_at][gt]` | import_run | not yet | | ours |
