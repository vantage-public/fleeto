# 05 Issues, faults and recalls: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Issue list: number, priority, vehicle, summary, status, reported date/by, assigned, due, labels | /issues | issues | issue | not yet | | 11 in sample |
| Issue tabs: Open, Overdue, Resolved, Closed; filters by vehicle, group, assignee, priority, label | /issues | issues | issue | not yet | | |
| Report an issue: vehicle, priority, summary, description, reported date/by, meter, assignees, due date/meter, labels, photos | /issues/new | issues | issue, issue_assignee, meter_entry | not yet | | numbered #1, #2 per account |
| Issue lifecycle: resolve (with a work order or service entry, or a note), close (won't fix), reopen | /issues/:id | issues/{id}/resolve, /close, /reopen | issue | not yet | | resolve via service is in 06 |
| Issue overdue by date or meter | /issues | issues (`overdue`, `due_meter_value`) | issue | not yet | | |
| Issue detail page with timeline | /issues/:id | issues/{id} | issue | not yet | | |
| Issue priorities settings (name, colour, order) | /account/issue_priorities | issue_priorities | issue_priority | not yet | | ~6 in sample |
| Comments on records (shared thread: issues now, other records later) | /issues/:id | comments | comment | not yet | | ~6 in sample, polymorphic `commentable_type` |
| Labels (shared tagging of issues, vehicles, vendors, entries) | /labels | labels | label | not yet | | |
| Watch an issue (notified of changes) | /issues/:id | watchers/{type}/{id} | watcher | not yet | | notifications are "Around the request" |
| Vehicle issues tab | /vehicles/:id/issues | vehicles/{id}/issues | issue | not yet | | |
| Faults list: vehicle, code, name, description, source, count, last occurred, status | /faults | faults | fault | not yet | | ~6 in sample, source geotab |
| Fault status: open, resolved, ignored; create an issue from a fault | /faults | faults/{id} | fault, issue | not yet | | |
| Fault rules: which codes create issues automatically | /fault_rules | fault_rules | fault_rule | not yet | | only useful with telematics |
| Fault source column ready for a telematics provider | (ours) | faults (`source`, `external_id`) | fault | not yet | | decision: pluggable later |
| Recalls list: vehicle, campaign, component, summary, remedy, status (open, ignored, resolved) | /recalls | none (404) | recall | not yet | | Fleetio pulls NHTSA by VIN; ask whether to fetch NHTSA ourselves |
| Recall to issue / work order | /recalls | none | recall, issue | not yet | | |
| Import issues (with comments, assignees, labels), priorities, faults, fault rules | (ours) | issues, issue_priorities, comments, faults, fault_rules, labels | issue, issue_priority, comment, fault, fault_rule, label | not yet | | |
| Recalls import | (ours) | none | recall | not yet | | no endpoint: cannot import |
| Pull a vehicle's issues with "Pull from Fleetio" | (ours) | vehicles/{id}/issues | issue | not yet | | |
