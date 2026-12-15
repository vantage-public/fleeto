# 07 Service reminders and service programs: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Service reminder list: vehicle, task, status (overdue, due soon, upcoming, snoozed), next due date/meter, last completed | /service_reminders | service_reminders | service_reminder | not yet | | ~100 in sample |
| Reminder tabs and filters: status, vehicle, group, task, watcher | /service_reminders | service_reminders | service_reminder | not yet | | |
| Add / edit reminder: vehicle, task, time interval and/or primary/secondary meter interval, due-soon thresholds, first due | /service_reminders/new | service_reminders/{id} | service_reminder | not yet | | |
| Due date and due meter computed from the last completion and the interval | /service_reminders | service_reminders (`next_due_at`, `next_due_meter_value`) | service_reminder | not yet | | rule to spec carefully |
| Forecast due date from meter usage per day | /service_reminders | service_reminders (`forecasted_next_due_at`) | service_reminder | not yet | | uses 01 usage per day |
| Completing a service entry with the reminder's task resets the reminder | /service_entries/new | service_reminders (`latest_occurrence`) | service_reminder | not yet | | depends on 06 |
| Snooze a reminder; deactivate | /service_reminders/:id | service_reminders (`snooze_until`, `active`) | service_reminder | not yet | | |
| Reminder users: who gets notified | /service_reminders/:id | service_reminders (`users`) | service_reminder_watcher | not yet | | emails are "Around the request" |
| Vehicle reminders tab | /vehicles/:id/service_reminders | service_reminders?filter[vehicle_id] | service_reminder | not yet | | |
| Service programs: a named set of tasks and intervals applied to many vehicles | /service_programs | none (404) | service_program, service_program_line | not yet | | no API endpoint |
| Add vehicles to a program; program changes flow to their reminders | /service_programs/:id | none | service_program_vehicle | not yet | | |
| Service reminder settings (default due-soon thresholds) | /account/service_reminder_settings/edit | none | (application variable) | not yet | | |
| Overdue / due soon counts for the dashboard | /dashboard | | (query table) | not yet | | |
| Import service reminders | (ours) | service_reminders | service_reminder | not yet | | |
| Service programs import | (ours) | none; only `service_program_line_item` inside each reminder | service_program | not yet | | rebuild programs from reminders or by hand; ask |
