# Service reminders: intervals, next due, due soon / overdue, snooze, reset, history

Covers "Service reminder list", "Reminder tabs and filters", "Add / edit reminder", "Due date and
due meter computed from the last completion and the interval", "Forecast due date", "Completing a
service entry with the reminder's task resets the reminder" (the reset step itself:
`../../06-service/notes/work-order-completion.md`), "Snooze a reminder; deactivate", "Reminder
users", "Vehicle reminders tab", "Service reminder settings", "Overdue / due soon counts" and
"Import service reminders". Studied 2026-12-15: /service_reminders, /service_reminders/new,
/service_reminders/17982545 (Overview and History), the work order's "View Service Reminders",
snoozing reminder 17982552 and resetting 17982545 by completing work order #103
(agents/README.md, Test records), the API before and after.

## What the user sees
- **/service_reminders** "Service Reminders": "Enable Forecasting", "Add Service Reminder"; tabs
  **All, Due Soon, Overdue, Snoozed**; filters Vehicle, Service Task, more; sorted by next due.
  Columns: Vehicle, Service Task, Status, Next Due, Incomplete Work Order, Last Completed,
  Compliance, Watchers, Assignee, Assigned At.
- **/service_reminders/new**: "Do multiple vehicles of the same Make/Model or Type need the same
  service schedule? Use a Service Program instead!" Vehicle *, Service Task *, **Time Interval**
  "Every [n] day(s) / week(s) / month(s) / year(s)", **Time Due Soon Threshold** [n] [unit],
  **Primary Meter Interval** "Every [n] mi", **Primary Meter Due Soon Threshold** [n] mi,
  "Manually set the due date and/or meter for the next reminder — Adjust the schedule by updating
  the next reminder's meter and/or date.", **Notifications** ("If ON, and the user has
  Notification Settings enabled for Service Reminders, the user will receive a notification at
  7:00 am once the reminder becomes Due Soon or Overdue, and then weekly until the Reminder is
  resolved."), Watchers, Schedule Preview.
- **/service_reminders/17982545** Overview: Vehicle (BSA103TRNS, 4,112 mi, Operator Unassigned),
  Status **Overdue**, Service Task, Service Program, **Next Due** "1 week from now · 82 miles
  overdue", Last Completed "11/22/2026 · 16 mi", Work Order, Time Interval "Every 1 month · Due
  soon threshold: 2 weeks", Meter Interval "Every 4,000 miles · Due soon threshold: 2 miles",
  Manually Set Next Due "No", Notifications Active; Scheduled Date "12/24/2026 · Due soon";
  Primary Meter "4,030 mi · 82 miles overdue". **History** tab: Completed 2, Late 1, On-Time
  Compliance 50 %; rows "Due Nov 17, 2026 · 4,003 mi | Completed 11/22/2026 · 16 mi | Late, 4
  days, 17 hours behind · 3,987 miles ahead".
- Header: Unwatch, **More Actions** (Snooze Service Reminder, Send Notifications, View Record
  History, Recalculate Compliance, Delete), Edit, **Resolve** (add to a work order or service
  entry).
- **Snooze** dialog "Snooze Service Reminders — 1 service reminder will be snoozed until the
  selected date and time. The reminder will return to its normal state after the snooze period is
  over." Snooze Until (default: now + 7 days, 12/22/2026 1:38pm), Cancel / Snooze.

## What the API shows
- `service_reminders` (100 in the sample: 92 ok, 6 due_soon, 2 overdue): vehicle_id,
  service_task_id, active, time_interval + time_frequency (`days`/`weeks`/`months`/`years`),
  due_soon_time_threshold_interval + _frequency, meter_interval, due_soon_meter_threshold,
  secondary_meter (false everywhere), next_due_at, due_soon_at, next_due_meter_value,
  due_soon_meter_value, meter_remaining_until_due, snooze_until,
  service_reminder_status_name (`ok`, `due_soon`, `overdue`; null on a single GET),
  forecasted_* (null: forecasting off), starting_* (first-due settings, all null),
  `latest_occurrence` (the last service entry), `users` (notified users, empty),
  `service_program_line_item` ({} everywhere: no programs), comments, is_watched.
- Common shapes in the sample: 1 month or 4,000 mi (due soon 2 weeks / 2 mi); 5 months or 45,000
  mi (2 weeks / 2,000 mi); 150,000 mi only (1,000 mi); 24 months or 700,000 mi.
- **Reset by completion** (reminder 17982545, completed 2026-12-15 13:38 at 4,120 mi):
  next_due_at 2026-12-24 → 2027-01-15T00:00 (completion **date** + 1 month), due_soon_at →
  2027-01-01 (− 2 weeks), next_due_meter_value 4030 → 8120 (+ 4,000), due_soon_meter_value →
  8118 (− 2), latest_occurrence → the new entry.
- **Snooze** (17982552): only `snooze_until` changed (2026-12-22T13:38:53).
- Status: Overdue when today ≥ next due date **or** the meter ≥ next due meter, whichever comes
  first (17982545: date still a week away, meter 82 mi past → Overdue); Due soon likewise against
  the due-soon date and meter.

## Anti-patterns
- Status computed by a nightly job and stored (`service_reminder_status_name`): stale between
  runs, null on a single GET. Ours: the status is an `expr:` over the stored due points, the
  vehicle's current meter and now; always current.
- Watchers per reminder plus per-user notification settings plus a reminder-level Notifications
  switch: three places decide who hears about a reminder. Ours: one rule (notifications.md) and
  the reminder's `notify` switch.
- "Recalculate Compliance" as a menu action: ours computes compliance on read.
- Secondary meter intervals: unused in the sample; not built (Q-07-4).
- Forecasting from usage per day: not built now (Q-07-3).

## What Vantage already does
- Lists, tabs as filters on the `status` expr, quick filters, search, live updates; binder on the
  desktop; the vehicle profile tab is the has_many `vehicle.service_reminders`.
- A hook recomputes the due points from the row's own fields on every save, for every caller.
- Counts for the dashboard: query table `service_reminder_status_count` (id `status`, `count`;
  active reminders grouped by the `status` expr), shown by chunk 12's tiles.

## Our design

### Table `service_reminder`
| column | type | notes |
|---|---|---|
| vehicle | → vehicle, required | |
| service_task | → service_task, required | one active reminder per vehicle and task |
| active | bool, default true | Fleetio "active"; inactive reminders never notify |
| time_interval | int | > 0 |
| time_unit | enum `days` / `weeks` / `months` / `years` | required with time_interval |
| time_due_soon | int | default 2 (form) |
| time_due_soon_unit | enum as time_unit | default `weeks` |
| meter_interval | float | > 0; in the vehicle's unit (km or hr) |
| meter_due_soon | float | default 500 (form; hours vehicles: 25) |
| base_date | date | "Counting from": the last completion date; on insert default today |
| base_meter | float | the meter at the last completion; on insert default the vehicle's current meter |
| last_service_entry | → service_entry | set by `apply_service_entry` |
| next_due_date_override, next_due_meter_override | date, float | "Manually set the next due"; cleared by a completion |
| next_due_date, due_soon_date | date | computed by the hook (below) |
| next_due_meter, due_soon_meter | float | computed by the hook |
| snooze_until | timestamp | |
| notify | bool, default true | Fleetio's "Notifications" switch |
| notified_status, notified_at | string, timestamp | written by `notify_reminder` (notifications.md) |
| program, program_task | → service_program, → service_program_task | service-programs.md |
| status | expr | below; labels Overdue (red), Due soon (amber), Upcoming (green, for `ok`), Snoozed (grey), Inactive (grey) |
| meter_remaining | expr | next_due_meter − vehicle.current_meter ("82 km overdue" when negative) |
| open_work_order | expr | the open work order with a line for this reminder (or this vehicle and task), for "Incomplete work order" |
| occurrences | rollup count over `lines` (service_entry_line.service_reminder) | |
| on_time_count | rollup count over `lines` where on_time | |
| compliance | expr | on_time_count / occurrences, empty when none |
| needs_notification | expr | notifications.md |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

`service_entry_line.on_time` is a stored bool written by `apply_service_entry` (completed date ≤
the due date and meter ≤ the due meter it answered; true when the reminder had no due point
yet), not an expr, so the rollup can count it.

### The schedule (one function, `lib/reminder.rhai`)
`schedule(r)` returns the four due points, from the row's own fields:
```
next_due_date  = r.next_due_date_override ?? (r.time_interval ? add(r.base_date, r.time_interval, r.time_unit) : ())
due_soon_date  = next_due_date ? sub(next_due_date, r.time_due_soon ?? 0, r.time_due_soon_unit) : ()
next_due_meter = r.next_due_meter_override ?? (r.meter_interval ? r.base_meter + r.meter_interval : ())
due_soon_meter = next_due_meter != () ? next_due_meter - (r.meter_due_soon ?? 0) : ()
```
`add` / `sub` on dates: days, weeks, months (the day clamped to the month's end: 31 Jan + 1 month
= 28 Feb), years (29 Feb + 1 year = 28 Feb). Dates are whole days (Fleetio's reset gave
midnight).

`status(r, now, meter)` (the `status` expr says the same in SurrealQL; the function is what
actions and tests use):
```
!r.active                                                    → "inactive"
r.snooze_until > now                                         → "snoozed"
today ≥ r.next_due_date  or meter ≥ r.next_due_meter          → "overdue"
today ≥ r.due_soon_date  or meter ≥ r.due_soon_meter          → "due_soon"
otherwise                                                    → "ok"
```
(a missing due point never matches; `meter` is the vehicle's current meter).

### Hook (`table/service_reminder.yaml`, imports `lib/reminder.rhai`)
- `normalise`: on insert base_date = today and base_meter = the vehicle's current meter when
  empty; units default; then the four due points from `schedule(record)`; stamps.
- `validate`: "Set a time interval, a meter interval, or both"; intervals above 0; "The due-soon
  threshold must be shorter than the interval" (time compared in days, months as 30); one active
  reminder per vehicle and task: "BSA103TRNS already has a reminder for Tire Rotation".

### Actions
- Add / edit: plain insert and update through the form (the hook does the work); API entity
  allows insert and update of the setting columns only (`writable:` vehicle, service_task,
  active, intervals, thresholds, overrides, notify), never the computed or notified columns.
- `snooze_reminder` (row action, label "Snooze", form: Snooze until, default now + 7 days):
  refuses "Pick a time in the future"; sets snooze_until; event comment "snoozed until 22 Dec
  2026". `unsnooze_reminder` (shown while snoozed): clears it.
- `notify_reminder`: notifications.md.
- Resolve ▾ on the reminder page: "Create work order" (new work order with the vehicle and this
  task, `service_reminder` set) and "Add service entry" (new entry with this task) — navigation
  only, no action of their own.
- Completion resets the reminder: `apply_service_entry` (06).

### Who
admin, manager: all. technician: read; snooze (they plan the work). driver: none.

### Import (`import_service_reminders`, area `service_reminders`)
`table/fleetio_service_reminder.yaml` (conditions `vehicle_id`, `updated_after`) →
`service_reminder:f<id>`: vehicle, task, active, time_interval / time_unit (time_frequency),
time_due_soon / unit, meter_interval and meter_due_soon converted mi → km when the vehicle's
Fleetio unit is miles, snooze_until, last_service_entry `service_entry:f<latest_occurrence.id>`.
The base is taken back from Fleetio's own due points so ours match: base_date = next_due_at −
time interval, base_meter = next_due_meter_value (converted) − meter interval; when Fleetio has
a due point but no interval for it, the due point becomes the override. A reminder with
`secondary_meter` true imports without its secondary interval and is counted in the run message.
`users` are not imported (notifications.md decides recipients). Runs after vehicles and service
tasks. `pull_vehicle` adds `service_reminders?filter[vehicle_id]`. Migration row "Service
reminders".

### Screens (web)
- **Service Reminders** list: tabs All, Due Soon, Overdue, Snoozed (filters on `status`), quick
  filters vehicle, group, service task, program; sorted overdue first then by next due. Columns:
  Vehicle, Service task, Status chip, Next due ("24 Dec 2026 · in 9 days" and "52,400 km · 2,400
  km left" / "82 km overdue" in red), Open work order (#103 link), Last completed (date, km),
  Compliance (%), Program.
- **Reminder** page: Overview (Fleetio's details, intervals in words "Every 1 month · due soon 2
  weeks before"), **History** tab: the service entry lines of this reminder (due date/meter,
  completed date/meter, On time / Late with "4 days late · 120 km early"), Completed N, Late N,
  On-time compliance %. Buttons Edit, Snooze / Unsnooze, Resolve ▾, ⋯ Delete.
- **New / Edit reminder**: Fleetio's fields and help texts (km instead of mi), defaults 2 weeks
  and 500 km, "Manually set the next due" folded, a **Schedule preview** line computed in the
  browser with the same rules ("Next due 15 Mar 2027 or 60,000 km, whichever comes first; due soon
  from 1 Mar 2027 or 59,500 km").
- Vehicle profile tab **Service Reminders** with the overdue count as a badge.
- Desktop: Reminders → Service Reminders (binder, actions).

## Scenario
`tests/scenarios/service_reminder.yaml` (fixture `service`): a new reminder gets its due points
from today and the current meter; month-end clamping; a manual next due; validation refusals;
`status()` for ok, due soon (by date), overdue (by meter) and snoozed; snooze default and the
past-time refusal. The reset on completion is in `work_order.yaml`. The `status`,
`meter_remaining`, `open_work_order` and `compliance` exprs are reads: checked live with
`run_data_script` (one reminder in each state).

## Decisions during build (chunk 07, 2026-12-15)
- Built: `service_reminder`, `service_program`, `service_program_task`,
  `service_program_vehicle`; `lib/reminder.rhai` (`schedule`, `status(r, meter)`, `problem`,
  `interval_problem`, `add`); actions `save_reminder`, `snooze_reminder`, `unsnooze_reminder`,
  `save_service_program`, `delete_service_program`. Scenarios `service_reminder.yaml` green (the
  harness needs `record: $def`, as in 05).
- The hook computes the due points in `normalise`; the base meter's default (the vehicle's
  latest reading) is read in `before_insert`, since `normalise` can't read tables. Due meters are
  rounded to 0.1.
- `vehicle_meter` (an expression) replaces the spec's `meter_remaining`; the web computes "km
  left / overdue" from it. `compliance` is a `lazy:` column over on-time / late roll-ups (lines
  without a recorded due point, such as all imported history, don't count).
- `open_work_order` / `_number`: the vehicle's work order without a service entry that has a line
  for the task.
- Technicians snooze and a completion resets their reminders; the role rule refuses any other
  change of a reminder's schedule by a technician, and inserts and deletes.
- Import: 100 reminders; the base is taken back from Fleetio's next due date and meter so our due
  points match (meter in km). Fleetio's statuses differ for some where its meter is older than
  ours.
- `service_reminder_status_count` (dashboard tile) is left to chunk 12.
- Web: Service Reminders (All / Due Soon / Overdue / Snoozed, overdue first, filters), reminder
  page (Overview, History, Edit, Snooze / Unsnooze, Create work order / Add service entry),
  reminder form with the schedule preview, Service Programs list / page / form ("Save and apply
  to N vehicles", shows added / changed / switched off), vehicle profile tab Service Reminders
  with the overdue count. Desktop: Reminders → Service Reminders (Snooze, Unsnooze, Send
  notifications), Service → Service Programs ("Apply to vehicles" after editing its tabs).
