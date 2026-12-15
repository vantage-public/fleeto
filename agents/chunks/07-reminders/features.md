# 07 Service reminders and service programs: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our SurrealDB table. Notes in `notes/`, questions in
`questions.md`.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Service reminder list: vehicle, task, status (overdue, due soon, upcoming, snoozed), next due date/meter, last completed | /service_reminders | service_reminders | service_reminder | built | | service-reminders.md |
| Reminder tabs and filters: status, vehicle, group, task, watcher | /service_reminders | service_reminders | service_reminder (`status` expr) | built | | service-reminders.md; no watchers (Q-07-2) |
| Add / edit reminder: vehicle, task, time interval and/or primary/secondary meter interval, due-soon thresholds, first due | /service_reminders/new | service_reminders/{id} | service_reminder | built | service_reminder.yaml#schedule | service-reminders.md; secondary meter not built (Q-07-4) |
| Due date and due meter computed from the last completion and the interval | /service_reminders | service_reminders (`next_due_at`, `next_due_meter_value`) | service_reminder (hook, lib/reminder.rhai) | built | service_reminder.yaml#schedule, #month-end, #status | service-reminders.md |
| Forecast due date from meter usage per day | /service_reminders "Enable Forecasting" | service_reminders (`forecasted_next_due_at`) | | postponed | | Q-07-3 |
| Completing a service entry with the reminder's task resets the reminder | /work_orders/:number, /service_entries/new | service_reminders (`latest_occurrence`) | service_reminder, service_entry_line | built | work_order.yaml#work-order, #service-entry | 06 work-order-completion.md |
| Reminder history: due vs completed, on time / late, compliance % | /service_reminders/:id History | (service_entry_line `service_reminder_id`) | service_entry_line (reminder_due_*, on_time), service_reminder (rollups) | built | work_order.yaml#work-order | service-reminders.md; imported history has no due point (compliance counts Fleeto's completions) |
| Snooze a reminder; deactivate | /service_reminders/:id More Actions | service_reminders (`snooze_until`, `active`) | service_reminder | built | service_reminder.yaml#snooze | service-reminders.md; deactivate on the desktop |
| Reminder users: who gets notified | /service_reminders/:id | service_reminders (`users`) | notification (rule), service_reminder.notify | built | notification.yaml#reminder-scan | notifications.md; admins and managers (Q-07-2) |
| Vehicle reminders tab | /vehicles/:id/service_reminders | service_reminders?filter[vehicle_id] | service_reminder | built | | service-reminders.md (relation tab, overdue badge) |
| Service programs: a named set of tasks and intervals applied to many vehicles | /service_programs | none (404) | service_program, service_program_task | built | service_reminder.yaml#program | service-programs.md (Q-07-1) |
| Add vehicles to a program; program changes flow to their reminders | /service_programs/:id | none | service_program_vehicle, service_reminder | built | service_reminder.yaml#program | service-programs.md |
| Service reminder settings (default due-soon thresholds) | /account/service_reminder_settings/edit | none | (form defaults) | built | | no settings page (Q-07-6); the form suggests 2 weeks and 500 km |
| Overdue / due soon counts for the dashboard | /dashboard | | service_reminder_status_count (query table) | partly | | the tile comes with chunk 12; the list's tabs filter on the `status` expression |
| Channel-neutral `notification` table (per recipient, delivered later by app/SMS/email) and its first uses | (ours) | | notification, workflow deliver_notifications | built | notification.yaml#delivery, #inbox | notifications.md |
| Notify assignees of an issue (kind `issue_assigned`), and reporter and assignees when it is resolved or closed | /issues/:id | | notification | built | notification.yaml#issue-assigned, #issue-resolved | notifications.md; from chunk 05 |
| Due soon / overdue reminder notifications, repeated weekly | Settings → Notification Settings | | notification, workflow notify_due_reminders | built | notification.yaml#reminder-scan | notifications.md |
| Work order assigned notification (for 06) | Settings → Notification Settings | | notification | built | work_order.yaml#work-order | notifications.md |
| Import service reminders | (ours) | service_reminders | service_reminder | built | | service-reminders.md |
| Service programs import | (ours) | none; only `service_program_line_item` inside each reminder | service_program | won't | | can't import: recreated by hand (Q-07-1) |
