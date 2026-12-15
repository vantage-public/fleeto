# Notifications: one channel-neutral table and the rules that fill it

Covers "Channel-neutral `notification` table and its first uses", "Notify assignees of an issue
(issue_assigned), and reporter and assignees when it is resolved or closed", "Reminder users: who
gets notified", the reminder "Notifications" switch, and the work order assignee notice for 06.
Decision 2026-12-15 (agents/README.md): one provider-neutral flow, a `notification` row per
recipient, delivered later by a pluggable channel (app, SMS, email); nothing tied to email.
Studied 2026-12-15: /notifications/settings (only to learn which events exist), the in-app
inbox, the reminder form's Notifications text.

## What the user sees (Fleetio)
- Settings → **Notification Settings**: "How You Get Notified" — Email (on/off), Mobile App (push);
  "What You Get Notified About" — watching rules (watch new vehicles, auto-watch new records on
  watched vehicles, watched vehicle groups) and per record type an event list with Email and Push
  switches. Events seen: Comment Mention; Vehicle Assigned to Me, Vehicle Status Changed,
  Vehicle Fault, Vehicle Recall, Voided Fuel Entries; Due Soon / Overdue Inspections (7:00 am
  summary); Issue Created, **Issue Assigned to Me**, Issue Commented, **Issue Resolved**, **Issue
  Closed**, Overdue Issues Summary (daily 7:00 am); Work Order Created, **Work Order Assigned to
  Me**, Work Order Commented, Work Order Status Changed, Work Order Scheduled At Reminder; Service
  Entry Commented; Service Reminder Created / Commented, **Service Reminder Due Soon**, **Service
  Reminder Overdue** ("one notification per Due Soon you are watching … at 7:00 am after a
  reminder becomes Due Soon and then weekly until the reminder is resolved"), Vehicle Summary
  (Mondays 7:00 am); Vehicle / Contact Renewal Reminder Due Soon / Overdue (same wording);
  Fuel Entry Alerts; … commented events for every record type; New Fuel Cards; Telematics Weekly
  Digest.
- Most events fire only "by other users" (not for your own actions) and only for records you
  watch.
- An in-app **Notifications** inbox (bell): Inbox / Archived, filters All Activity, Comments Only,
  @Mentions.
- The reminder form: "Notifications — If ON, and the user has Notification Settings enabled for
  Service Reminders, the user will receive a notification at 7:00 am once the reminder becomes Due
  Soon or Overdue, and then weekly until the Reminder is resolved." plus Watchers.

## What the API shows
No notifications endpoint. Records carry `is_watched`, `watchers_count`; reminders `users` (empty).

## Anti-patterns
- Three layers decide whether a person hears about something (watch lists, auto-watch rules,
  per-event email/push switches): hard to predict. Ours: a fixed rule per kind (below), no watch
  lists, no preference screens (Q-07-5).
- Email and push as the kinds of notification: ours stores *what happened, for whom* once; the
  channel is a delivery detail chosen later.
- Notifications sent at a fixed 7:00 am from a per-account scheduler: ours runs the reminder
  scan from one daily job (the same hour by default) and delivers each row as soon as it exists.

## What Vantage already does
- `workflow/`: an action per record entering a set (`vantage-actions/references/workflows.md`):
  the reminder scan and the delivery are two workflows; `attempts` / `last_error` give retries;
  idempotent actions make a second run harmless.
- Live updates: a new notification row shows on the recipient's bell at once (the "app"
  channel needs nothing else).
- Access rules: each person reads only their own rows.

## Our design

### Table `notification`
| column | type | notes |
|---|---|---|
| recipient | → contact, required | a person (with or without a sign-in) |
| kind | enum, required | `reminder_due_soon`, `reminder_overdue`, `issue_assigned`, `issue_resolved`, `issue_closed`, `work_order_assigned`; later chunks add theirs (renewals in 08, inspections in 09) |
| title | string, required | "Tire Rotation overdue on TRUCK-01" |
| message | string | "Due at 50,000 km; now at 50,000 km." |
| link | string | the web path of the subject, "/service-reminders/<id>" |
| vehicle | → vehicle | for grouping and filters |
| issue, work_order, service_reminder | → each | the subject; one set (later chunks add a column, as `comment` does) |
| actor | → contact | who caused it; empty for scheduled ones |
| dedup_key | string, unique | `<kind>:<subject id>:<recipient id>:<yyyy-mm-dd>`; a second insert of the same fact on the same day is skipped |
| created_at | timestamp | |
| read_at | timestamp | set by `mark_notifications_read` (the app inbox) |
| delivered_at | timestamp | set by `deliver_notification` |
| channel | string | the channel that delivered it: `app` now; `email`, `sms` later |
| attempts, last_error | int, string | workflow bookkeeping for a channel that can fail |

No update of a notification except read_at and the delivery columns; no delete except by the
admin. API entity: read (own rows), no insert/update/delete; `mark_notifications_read` writes.

### One function writes them: `lib/notify.rhai`
`notify(recipient, kind, subject, title, message, link)`: skips when the recipient is the actor
(`session.contact_id`; Fleetio's "by other users") — except for scheduled kinds, which have no
actor — and when the contact is archived; builds the dedup key and inserts unless it exists.
`recipients_for_vehicle(vehicle)`: the contacts of active `app_user`s with role admin or manager
(managers limited to a group only for vehicles of their group, by 02's group rule once it
exists). Every action below calls these; nothing else inserts notifications.

### The rules
| kind | when | to whom | written by |
|---|---|---|---|
| `issue_assigned` | a contact is added to an issue's assignees | that contact | `save_issue` (05) |
| `issue_resolved` | an issue is resolved (by hand or by a work order / service entry) | its reporter and assignees | `lib/issue.rhai resolve` (05, 06) |
| `issue_closed` | an issue is closed | its reporter and assignees | `close_issue` (05) |
| `work_order_assigned` | a work order's `assigned_to` changes | the new assignee | `save_work_order` (06) |
| `reminder_due_soon` / `reminder_overdue` | a reminder becomes due soon / overdue, and again every 7 days while it stays so | `recipients_for_vehicle` | `notify_reminder` via workflow `notify_due_reminders` |

All exclude the actor. Comments, mentions, status changes, "created" events and summaries are
not built (Q-07-5, "Around the request").

### The reminder scan
- `service_reminder.needs_notification` (expr): `active and notify and (snooze_until is none or
  snooze_until <= now) and status in [due_soon, overdue] and (notified_status != status or
  notified_at < now - 7 days)`.
- `workflow/notify_due_reminders.yaml`: source `service_reminder`, where
  `table.where("needs_notification", true)`, action `notify_reminder`, run_as the service
  account `worker@fleeto.local` (an `app_user`, role admin, no password sign-in), `start: auto`
  (it writes rows only; nothing leaves the app).
- Time passing and new meter readings don't write the reminder, so the live feed won't wake the
  listener: the server runs it once a day, `vantage-server run-workflow notify_due_reminders
  --once` at 07:00 (cron, `vantage-deploy`); the desktop's Services sheet "Run once" does the
  same by hand.
- `notify_reminder` (row action on `service_reminder`, `kind: script`, `atomic: true`): status =
  `lib/reminder.rhai status(row, now, vehicle current meter)`; when it is due_soon or overdue and
  not already notified for that status in the last 7 days: one `notify` per recipient (title
  "<task> overdue on <vehicle>" / "<task> due soon on <vehicle>", message with the due date
  and/or meter and how far off, link to the reminder); then always patches notified_status =
  status and notified_at = now, so the reminder leaves the set even when nothing was due (a race
  with a completion). Idempotent: a second run the same day writes nothing new (dedup key and the
  7-day check).
- A completion (`apply_service_entry`) clears notified_status, so the next cycle notifies afresh.

### Delivery: one pluggable step
- `workflow/deliver_notifications.yaml`: source `notification`, where `delivered_at` is none,
  action `deliver_notification`, columns `{ attempts: attempts, last_error: last_error }`,
  max_attempts 5, run_as the service account, `start: auto` while the channel is `app`.
- `deliver_notification` (row action on `notification`): calls `actions.send_notification(#{ id
  })` and stores its answer: delivered_at = now, channel = the returned channel. A failure
  throws; the workflow counts the attempt.
- `send_notification` (`kind: script`) is **the plug-in point**. Shipped: the "app" channel —
  returns `#{ channel: "app" }` and sends nothing (the web inbox is the delivery). An email or
  SMS channel replaces this one action (an `http_request` to the provider, or a script that
  chooses by the contact's email / mobile phone), with a `Message-ID` / idempotency key from the
  notification id; when that channel leaves the app, set the workflow to `start: manual` on the
  desktop and run it on the server (`vantage-actions/references/workflows.md`).

### Actions for the inbox
- `mark_notifications_read` (`kind: script`, param ids: list, empty = all of mine): sets read_at
  on the session's own unread rows.

### Who
Everyone reads and marks read only notifications whose recipient is `session.contact_id`
(datasource rule on `notification`). The desktop admin reads all (the outbox: undelivered,
failing). Access tests: a technician can't read the manager's notifications.

### Screens
- Web top bar: a **bell** with the unread count; its panel lists the latest 20 (title, time ago,
  unread dot), "Mark all as read", "See all". Clicking one marks it read and opens its link.
- **Notifications** page: Unread / All tabs, filter by kind, the same rows, paging.
- Desktop: Settings → Notifications (binder over `notification`: recipient, kind, title,
  created, read, delivered, channel, attempts, last error) and the two workflows on the
  Services sheet.

### Changes to earlier chunks
- 05: `save_issue`, `resolve_issue` (through `lib/issue.rhai resolve`), `close_issue` call
  `lib/notify.rhai` as in the table (05's issues.md already names the `issue_assigned` row).
  Q-05-5 (watchers) stays answered by "reporter and assignees, no watch list".
- 06: `save_work_order` writes `work_order_assigned`.

## Scenario
`tests/scenarios/notification.yaml` (fixture `service`): issue assigned (to another person: one
row; to oneself: none); issue resolved notifies the reporter, not the resolver; the reminder
scan writes one row per admin/manager for an overdue reminder, nothing on a second run the same
day, again a week later, and nothing for a snoozed one; delivery marks every row delivered by
the app channel; mark-all-read touches only my rows. Who reads which notification: access tests.

## Decisions during build (chunk 07, 2026-12-15)
- Built: `notification`, `lib/notify.rhai` (`notify`, `recipients_for_vehicle`,
  `issue_changed`, `path`), `notify_reminder`, `deliver_notification`, `send_notification` (the
  app channel; the one action to replace for email or SMS), `mark_notifications_read`, workflows
  `notify_due_reminders` (hourly poll on the desktop; `run-workflow --once` at 07:00 on the
  server) and `deliver_notifications`. The local profile got `local: true` so both start with
  the desktop. Scenarios `notification.yaml` green.
- 05's call point is wired: `lib/issue.rhai save` notifies each newly assigned person;
  `resolve_issue` now goes through the shared `lib/issue.rhai resolve()` (also used by
  completions), and `close_issue` notifies the reporter and assignees.
- Who reads: each person their own (`notification.recipient_key`, a plain-text copy of the
  recipient's key, since a rule's `where` on the reference compared text; FEEDBACK.md); an admin
  reads all (the outbox, and the worker account the workflows run as). Writes only through the
  actions listed as exceptions on the table's own rule; a person changes only `read_at` of their
  own rows. Access tests `tests/access/notification.yaml`.
- Links are web paths with full ids ("/issues/issue:f21072181"); the bell URL-encodes the id.
- The service account `worker@fleeto.local` (app_user, role admin, no password, no contact) is
  seeded by `tests/seed.surql`.
- Web: the bell in the top bar (unread count, latest 20, mark all read, See all) and the
  Notifications page (Unread / All). Desktop: Settings → Notifications (outbox with Deliver).
