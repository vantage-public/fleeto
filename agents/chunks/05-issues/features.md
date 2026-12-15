# 05 Issues, faults and recalls: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Issue list: number, priority, vehicle, summary, status, reported date/by, assigned, due, labels | /issues | issues | issue | built | | notes/issues.md; 29 in sample |
| Issue tabs: Open, Overdue, Resolved, Closed; filters by vehicle, group, assignee, priority, label | /issues | issues | issue | built | | notes/issues.md (read; overdue is an expr) |
| Report an issue: vehicle, priority, summary, description, reported date/by, meter, assignees, due date/meter, labels, photos | /issues/new | issues | issue, issue_assignee, meter_entry | built | issue.yaml#report | `save_issue`; numbers continue after Fleetio's; photos in 11 |
| Issue lifecycle: resolve (with a work order or service entry, or a note), close (won't fix), reopen | /issues/:id | issues/{id}/resolve, /close, /reopen | issue | built | issue.yaml#lifecycle | `resolve_issue`, `close_issue`, `reopen_issue`; resolve via work order in 06 |
| Issue overdue by date or meter | /issues | issues (`overdue`, `due_meter_value`) | issue | built | | `is_overdue` expr; checked live |
| Issue detail page with timeline | /issues/:id | issues/{id} | issue, comment | built | | timeline = `comment` rows, events and comments |
| Issue priorities settings (name, colour, order) | /account/issue_priorities | issue_priorities | issue_priority | built | | 5 seeded as Fleetio; priority not in the issues API (Q-05-3) |
| Comments on records (shared thread: issues now, other records later) | /issues/:id | comments | comment | built | issue.yaml#comments | notes/comments-and-labels.md; one reference column per parent table |
| Labels (shared tagging of issues, vehicles, vendors, entries) | /labels | labels | label, issue_label | partly | | link table per labelled table; 0 in sample |
| Watch an issue (notified of changes) | /issues/:id | watchers/{type}/{id} | watcher | postponed | | Q-05-5: notifications come in 07 (reporter and assignees) |
| Vehicle issues tab | /vehicles/:id/issues | vehicles/{id}/issues | issue | built | | read |
| Faults list: vehicle, code, name, description, source, count, last occurred, status | /faults | faults | fault | built | | notes/faults.md; 16 in sample, geotab |
| Fault status: open, resolved, ignored; create an issue from a fault | /faults | faults/{id} | fault, issue | built | issue.yaml#fault-to-issue | statuses open / pending / resolved / ignored; `fault.issue` |
| Fault rules: which codes create issues automatically | /fault_rules | fault_rules | fault_rule | postponed | | Q-05-6: only with a telematics feed |
| Fault source column ready for a telematics provider | (ours) | faults (`source`, `external_id`) | fault | built | | `source`, `provider`, `external_id`, occurrences |
| Recalls list: vehicle, campaign, component, summary, remedy, status (open, ignored, resolved) | /recalls | none (404) | recall | built | | notes/recalls.md; manual table, no NHTSA (Q-05-7) |
| Recall to issue / work order | /recalls | none | recall, issue | partly | issue.yaml#recall-to-issue | work order in 06 |
| Import issues (with comments, assignees, labels), priorities, faults, fault rules | (ours) | issues, issue_priorities, comments, faults, fault_rules, labels | issue, issue_priority, comment, fault, fault_rule, label | built | | fault rules not imported (postponed with the feature) |
| Recalls import | (ours) | none | recall | postponed | | Q-05-7: no API |
| Pull a vehicle's issues with "Pull from Fleetio" | (ours) | vehicles/{id}/issues | issue | built | | |
