# Inspection schedules: which vehicles use a form, how often, due / overdue, notices, import

Covers "Inspection schedules", "Overdue / missed inspections list" and "Import schedules".
Studied 2026-12-15 in the trial: the form's Vehicles & Schedules tab, "Add Vehicles" (rules,
manual override, Set Schedule), /inspection_schedules after scheduling BSA104TRNS daily and
submitting; the API before and after (agents/README.md, Test records).

## What the user sees
- Form → **Vehicles & Schedules** "Rules and Manual Overrides": Add Vehicles; filters Form
  Status, Add Via; columns Vehicle, Add Via ("Manual"), Form Status (Enabled), Schedule ("Daily
  with no reminder currently set"), Frequency (Daily), Group, Type.
- **Add Vehicles**: "Add a Rule to enable this form for ALL vehicles, or for a set of vehicles
  by attribute (e.g. Type, Group). Use a manual override to ignore rules for specific
  vehicles." All Vehicles / By Vehicle Attribute / Specific Vehicle (Vehicle picker). **Set
  Schedule** ("Enable a time-tracked Inspection Schedule for the above Vehicles. If unchecked,
  the form will still be available to these Vehicles on an "as needed" basis."): "How often
  should this schedule repeat?" Frequency **Daily / Weekly / Monthly / Yearly**, Every [1]
  [Day]; Advanced: Set Delayed Start ("Fleetio will pick the next due date after the chosen
  date"), Enable Reminder Notification ("Send a reminder notification to the currently assigned
  vehicle operator ahead of the inspection's due date…"). Summary "Daily with no reminder
  currently set". **Time only: no meter-based schedule** in the builder.
- **/inspection_schedules** "Inspection Schedules": tabs **All, Due Soon, Overdue, Skipped**;
  filters Form, Frequency; columns Vehicle, Inspection Form, Status (Upcoming), Next Due
  ("12/16/2026 · 1 day from now"), Last Inspected (12/15/2026), Schedule, Frequency, Manually
  Overridden.

## What the API shows
- `inspection_schedules`: one row per vehicle per form, created for **every** vehicle when the
  form was created (20 rows, `active: false`, "Disabled"); scheduling BSA104TRNS made its row
  active: relative_schedule true, next_due_at 2026-12-16T23:59:59 (end of the next day),
  recurring_rule_description "Daily with no reminder currently set", reminder_days_before /
  reminder_hour null, inspection_schedule_status `ok`, last_inspected_at, last_submission_id
  (set by our submissions), last_sent_at. The interval itself is only in the description text.
- After the 14:03 submission: last_inspected_at and last_submission_id changed; next_due_at
  stayed the end of 16 Dec (one day after the inspection day).

## Anti-patterns
- A schedule row for every vehicle × form, mostly "Disabled": ours stores only real schedules.
- The interval only as an English sentence in the API: ours stores `every` and `unit`.
- Rules, attribute rules and manual overrides that combine into "Form Status": ours: the form's
  optional type / group filter says who may use it (inspection-forms.md); a schedule is a plain
  row per vehicle, added for one vehicle or many at once.
- "Skipped" counts as a separate state needing a nightly job: ours shows "3 days overdue" on
  the overdue row (Q-09-5).

## What Vantage already does
- List, tabs on the `status` expr, binder on the desktop, live updates.
- Due dates: a hook on save, as 07's reminders; the date helpers of `lib/reminder.rhai`.
- Notices: 07's `lib/notify.rhai` and workflow pattern.

## Our design

### Table `inspection_schedule`
| column | type | notes |
|---|---|---|
| form | → inspection_form, required | |
| vehicle | → vehicle, required | one schedule per vehicle and form |
| every | int, required, default 1 | > 0 |
| unit | enum `days` / `weeks` / `months` / `years`, default `days` | labels Day(s), Week(s), Month(s), Year(s) (Fleetio's Daily / Weekly / Monthly / Yearly) |
| starts_on | date | Fleetio's "delayed start"; default today |
| last_inspection | → inspection | set by `submit_inspection` |
| last_inspected_on | date | set by `submit_inspection` |
| next_due_date | date | hook: `add(last_inspected_on ?? starts_on, every, unit)`; due by the end of that day |
| due_soon_days | int, default 0 | ours: warn N days before (0 = on the due day) |
| active | bool, default true | |
| notify | bool, default true | Fleetio's "Enable Reminder Notification" |
| notified_status, notified_at | string, timestamp | written by `notify_inspection_schedule` |
| status | expr | `inactive`; `overdue` when today > next_due_date; `due_soon` when today ≥ next_due_date − due_soon_days; else `ok`. Labels Inactive, Overdue (red), Due soon (amber, "Due today" when 0), Upcoming (green) |
| days_overdue | expr | today − next_due_date when overdue ("3 days overdue") |
| needs_notification | expr | as 07, on this status |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

Hook: `normalise` defaults and `next_due_date`; `validate` "Every must be at least 1",
"BSA104TRNS already has a Daily check schedule", "Daily check isn't used for Semi Trucks" (the
form's type / group filter), archived vehicle or form refused.

`lib/inspection.rhai schedule_status(s, today)` is the function the actions and tests use; the
`status` expr says the same in SurrealQL.

### Actions
- Add / edit one: plain writes (hook does the work).
- `schedule_inspections` (`kind: script`, `atomic: true`; params form, vehicles (list), every,
  unit, starts_on; `returns: { added: int, changed: int }`): one schedule per vehicle, updating
  the interval of an existing one. The web offers "All vehicles", "By type", "By group" as
  pickers that fill the vehicle list (no stored rule; new vehicles get a schedule when the
  manager adds one) (Q-09-5).
- `submit_inspection` (inspections.md) sets last_inspection, last_inspected_on = the submitted
  date, clears notified_status; the hook moves next_due_date. An inspection submitted before a
  schedule's due date still counts (Fleetio does the same: due one period after the last one).
- `notify_inspection_schedule` (row action) and `workflow/notify_due_inspections.yaml` (as 07:
  source `inspection_schedule` where `needs_notification`, daily 07:00 run): kinds
  `inspection_due_soon` / `inspection_overdue`, title "Daily check due today on BSA104TRNS" /
  "Daily check overdue on BSA104TRNS (3 days)", link to start the inspection; recipients: the
  vehicle's current assignee(s) (02's open `vehicle_assignment`) plus `recipients_for_vehicle`.
  `notification` (07) gains column `inspection_schedule`.

### Who (add to `datasource/fleeto.yaml`)
| table | admin | manager | technician | driver |
|---|---|---|---|---|
| inspection_schedule | all | all of their group's vehicles | read | read |

(`submit_inspection` updates the schedule for every role: add `submit_inspection` to the rule's
`exceptions:` for `inspection_schedule` writes, or let the rule allow an update that only
touches last_inspection / last_inspected_on / notified_* — the implementer picks the one the
rule engine supports.)

### Import (`import_inspection_schedules`, area `inspection_schedules`)
`table/fleetio_inspection_schedule.yaml` (cmd, `updated_after`) → only `active` rows →
`inspection_schedule:f<id>`: form `inspection_form:f<inspection_form_id>`, vehicle, every / unit
parsed from `recurring_rule_description` ("Daily…" → 1 days, "Weekly…" → 1 weeks, "Every 2
weeks…" → 2 weeks, "Monthly…", "Yearly…"); a description it can't read imports inactive and is
counted in the run message; last_inspected_on = date of last_inspected_at; when Fleetio's
next_due_at differs from ours, next_due_date follows ours (Fleetio's relative rule is the same).
last_inspection `inspection:f<last_submission_id>`. Runs after inspections. Migration row
"Inspection schedules".

### Screens (web)
- **Inspection Schedules**: tabs All, Due Soon, Overdue, Inactive; filters form, vehicle,
  group, frequency; columns Vehicle, Form, Status chip, Next due ("16 Dec 2026 · tomorrow",
  "3 days overdue" in red), Last inspected (date, link), Frequency ("Every day", "Every 2
  weeks"). Row actions Start inspection, Edit; toolbar "Schedule vehicles".
- **Schedule vehicles** dialog (from a form or the list): form, vehicles (All / By type / By
  group / pick), every [1] [days ▾], starts on, notify; preview "12 vehicles: 10 new, 2 change".
- Form page tab **Vehicles & schedules**; vehicle profile → Inspections tab shows its schedules
  above the history; driver home shows "Due today" cards.
- Desktop: Inspections → Schedules (binder).

## Scenario
`tests/scenarios/inspection.yaml`, scenarios `schedule` (next due from start and interval,
refusals, a submission moves it, `schedule_status` for upcoming / due today / overdue /
inactive), `schedule-many` (`schedule_inspections` adds and changes) and `inspection-notices`
(the assignee and the managers get one notice, none the same day again).
