# Renewals: vehicle and contact renewal reminders, their types, due states, renew, import

Covers every feature of chunk 08: the two lists, add / edit, renew, the two type settings, the
vehicle and contact profile tabs, the computed status, and the import. Studied 2026-12-15 in the
trial: /vehicle_renewal_reminders (list, row menu, new, detail, edit), /contact_renewal_reminders
(list, new), Settings → Contact Renewal Types (added "Medical Card"); created vehicle renewal
3623082 (BSA104TRNS, Insurance) and renewed it by editing its due date, created contact renewal
for Jacob Silva (Medical Card, overdue); API before and after (`agents/README.md`, Test records).

## What the user sees
- **/vehicle_renewal_reminders** "Vehicle Renewal Reminders": "Add Vehicle Renewal Reminder";
  tabs **All, Due Soon (n), Overdue (n)**; quick filters Vehicle, Type; Filters; "Group: None";
  sorted by due date. Columns: Vehicle (thumbnail, name, "Sample"), Renewal Type, Status (dot +
  **Overdue** / **Due Soon** / **Upcoming**), Due Date ("12/29/2026" over "2 weeks from now"),
  Watchers. Row menu: View, Edit, Send Notifications, View Record History, Delete. Help card:
  "Keep your Vehicles current on non-maintenance activities such as emission tests,
  registration, insurance, and more."
- **New / Edit** (same fields for contacts, "Contact *" instead of "Vehicle *"): Vehicle *,
  Vehicle Renewal Type * (a type the vehicle already has is disabled: "Registration - the
  selected vehicle already has a reminder of this type"), Due Date * (default today), Due Soon
  Threshold [3] [week(s)], "Enable Notifications" (on; "When enabled, notifications may be sent
  according to each Watcher's User Notification Settings."), Watchers (default me), Comment.
  Cancel, Save & Add Another, Save.
- **Detail** "Vehicle Renewal BSA104TRNS - Insurance": Unwatch, Edit. Details: Vehicle, Renewal
  Type, Status, Due Date ("12/29/2026 · 2 weeks from now"), Due Soon Threshold "3 weeks",
  Notifications "Active". Comments.
- **There is no Renew button.** Renewing = Edit, type the next due date, Save. Nothing records
  that a renewal happened (no history, no cost, no date renewed).
- Settings → **Vehicle Renewal Types** / **Contact Renewal Types**: Name and Usage ("0 contact
  renewal reminders" — wrong, the sample has 80); "Add … Renewal Type" dialog with Name only.
  Sample: vehicle Registration, Insurance, Inspection, Emission Test; contact License Renewal,
  Certification.
- Contact renewals list: the same columns with Contact; sample: 81 (License Renewal,
  Certification), three overdue, three due soon.

## What the API shows
- `vehicle_renewal_reminders` / `contact_renewal_reminders`: id, active, vehicle_id /
  contact_id, vehicle_renewal_type_id / contact_renewal_type_id, next_due_at (timestamp; the UI
  date at noon UTC for ours, sample rows carry random times), due_soon_at (= next_due_at −
  threshold), due_soon_time_threshold_interval + _frequency (3 weeks everywhere),
  `*_reminder_status` (`ok` / `due_soon` / `overdue`), last_sent_at (null), *_archived_at,
  comments_count, custom_fields. No interval, no last renewed date, no cost.
- `vehicle_renewal_types` / `contact_renewal_types`: id, name. The two id spaces are separate.
- Creating 3623082 with due 12/29/2026: next_due_at 2026-12-29T12:00, due_soon_at 2026-12-08,
  status `due_soon`. Renewing (edit to 12/29/2027): only next_due_at, due_soon_at, status and
  updated_at changed.

## Anti-patterns
- Renewing by editing a date: the previous due date is lost, nobody can see when the insurance
  was last renewed or what it cost. Ours: a **Renew** action that records the renewal as a
  timeline event, rolls the due date forward by the type's period, and can book the cost as an
  expense.
- Two copies of everything (vehicle and contact reminders, vehicle and contact types, two lists,
  two settings pages) that differ only in the subject. Ours: one `renewal` table and one
  `renewal_type` table with a subject column; two web lists over it.
- A stored status refreshed by a job (`*_reminder_status`); ours is an `expr:` (as 07).
- Watchers plus per-user settings decide who hears about it; ours: one fixed rule (below).
- Usage counts that are wrong; ours: a rollup.

## What Vantage already does
- Lists, tabs as filters on the `status` expr, quick filters, the form, binder pages on the
  desktop, live updates. The profile tabs are has_many relations `vehicle.renewals`,
  `contact.renewals`.
- The due-soon date and the checks: a table hook on every save.
- Status: `lib/reminder.rhai status()` from 07 works unchanged (a renewal has `active`,
  `next_due_date`, `due_soon_date`, no meter and no snooze).
- Notices: 07's `lib/notify.rhai` and the workflow pattern of `notify_due_reminders`.
- Renew dialog: a `kind: form` feeding a `kind: script` (`atomic: true`).

## Our design

### Table `renewal_type`
| column | type | notes |
|---|---|---|
| name | string, required, title | unique per `applies_to` |
| applies_to | string `vehicle` / `contact`, required | labels Vehicle, Contact |
| interval_months | int | ours: "Renews every N months"; the Renew dialog suggests the next due date from it; empty = ask |
| expense_type | → expense_type | ours, vehicle types only: the expense a renewal cost is booked as |
| renewal_count | rollup count of `renewal` | "Usage" |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions; `fleetio_id` unique together with `applies_to` (Fleetio's two id spaces) |

Hook: name not blank, unique "<name> already exists for vehicles"; `expense_type` only when
applies_to is vehicle; interval_months > 0; `before_delete` "<name> is used by N renewals".
Seed (`tests/seed.surql`, Fleeto's own installs): vehicle Registration (12, expense type
"Vehicle Registration and Taxes"), Insurance (12, "Insurance"), Inspection (12), Emission Test
(24); contact Driving Licence (120), Medical Card (24), Certification (36).

### Table `renewal`
| column | type | notes |
|---|---|---|
| renewal_type | → renewal_type, required | |
| vehicle | → vehicle | set when the type applies to vehicles |
| contact | → contact | set when the type applies to contacts |
| next_due_date | date, required | Fleetio "Due Date" (named as 07's so `status()` reads it) |
| due_soon | int, default 3 | Fleetio's threshold, default 3 weeks |
| due_soon_unit | enum `days` / `weeks` / `months`, default `weeks` | |
| due_soon_date | date | hook: `sub(next_due_date, due_soon, due_soon_unit)` (07's date helper) |
| active | bool, default true | |
| notify | bool, default true | "Enable notifications" |
| last_renewed_on | date | set by `renew` |
| notified_status, notified_at | string, timestamp | written by `notify_renewal` |
| subject_name | expr | the vehicle's or the contact's name, for one list column |
| status | expr | as 07: `inactive`, `overdue`, `due_soon`, `ok`; labels Inactive (grey), Overdue (red), Due soon (amber), Upcoming (green) |
| days_left | expr | next_due_date − today ("in 14 days", "5 days overdue") |
| needs_notification | expr | as 07: `active and notify and status in [due_soon, overdue] and (notified_status != status or notified_at < now − 7 days)` |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions; `fleetio_id` unique with the type's `applies_to` |

Hook (`table/renewal.yaml`, imports `lib/reminder.rhai`):
- `normalise`: stamps; due_soon defaults; `due_soon_date` from the due date and threshold.
- `validate`: exactly one of vehicle / contact, and the one the type asks for: "Insurance is a
  vehicle renewal: pick a vehicle"; "Pick a due date"; due_soon ≥ 0; one active renewal per
  subject and type: "BSA104TRNS already has an Insurance renewal" (Fleetio disables the type in
  the picker; the web form does the same from a list read, the hook is the rule); an archived
  vehicle or contact can't get a new one: "BSA104TRNS is archived".
- Edits keep working as in Fleetio (changing the due date by hand is allowed); a change of
  `next_due_date` by an edit clears `notified_status`.

### Actions
- Add / edit: plain insert and update (the hook does the work). API entity `renewal`:
  `writable:` renewal_type, vehicle, contact, next_due_date, due_soon, due_soon_unit, active,
  notify.
- `renew` (row action on `renewal`, label "Renew", `kind: script`, `atomic: true`, opened through
  form `renew_form`; params `renewed_on` (date, default today), `next_due_date` (date; default the
  old due date + the type's `interval_months`, or empty when the type has none), `cost` (EUR,
  optional, vehicle renewals only), `vendor` (optional), `note`; `returns: { next_due_date:
  string, expense: string (required: false) }`). Refuses "This renewal is switched off" when
  inactive; "Pick the next due date" when empty; "The next due date must be after the renewal
  date". Writes: next_due_date, last_renewed_on = renewed_on, notified_status and notified_at
  cleared (the hook recomputes due_soon_date); one event `comment` on the renewal ("renewed on
  15 Dec 2026; next due 29 Dec 2027, was 29 Dec 2026" + the note); when `cost` is given, one
  `expense_entry` {vehicle, expense_type = the type's expense_type, vendor, amount = cost, date =
  renewed_on, notes "Insurance renewal"} — refused "Set an expense type on Insurance to book its
  cost" when the type has none, and "Costs are booked for vehicle renewals only" for a contact.
  The renewal history is the renewal's timeline (its event comments); no history table.
- `notify_renewal` (row action, `kind: script`, `atomic: true`) and
  `workflow/notify_due_renewals.yaml` (source `renewal`, where `needs_notification`, run_as the
  service account, `start: auto`, the same daily 07:00 run as reminders): status by
  `lib/reminder.rhai status(row, ())`; one `notify` per recipient, kind `renewal_due_soon` /
  `renewal_overdue`, title "Insurance due soon on BSA104TRNS" / "Medical Card overdue for Jacob
  Silva", message "Due 29 Dec 2026 (in 14 days)", link "/renewals/<id>"; then notified_status /
  notified_at, as 07.
- `notification` (07) gains column `renewal` (→ renewal) and the two kinds. Recipients: vehicle
  renewals `recipients_for_vehicle(vehicle)`; contact renewals the new
  `lib/notify.rhai recipients_for_contact(contact)`: the contact (if they have an active sign-in)
  plus every admin and the managers whose group is the contact's group (or who have no group).
- `comment` (05) gains column `renewal`.

### Who (add to `datasource/fleeto.yaml`)
| table | admin | manager | technician | driver |
|---|---|---|---|---|
| renewal_type | all | read, insert, update; no delete ("can't delete settings") | read | read |
| renewal | all | all, limited to their group: `vehicle.group` or `contact.group` in group_ids | read | read vehicle renewals and their own contact renewals (`contact = session.contact_id` or `vehicle` set); no writes |

`renew` and `notify_renewal` are writes on `renewal` and `expense_entry`, so the same rules
refuse them for technicians and drivers ("Your role (technician) can't change renewals"). Fleetio
lets its Technician manage renewal reminders; ours keeps renewals with the office (Q-08-3).

### Import (`import_renewal_types`, `import_renewals`)
- `table/fleetio_vehicle_renewal_type.yaml`, `table/fleetio_contact_renewal_type.yaml` (cmd,
  read-only) → `renewal_type:fv<id>` / `renewal_type:fc<id>` with applies_to, name. A type whose
  name matches a seeded one (case-insensitive; "License Renewal" matches "Driving Licence" only
  by name, so it stays separate) takes over the seeded row's interval and expense type.
- `table/fleetio_vehicle_renewal.yaml`, `table/fleetio_contact_renewal.yaml` (conditions
  `vehicle_id` / `contact_id`, `updated_after`) → `renewal:fv<id>` / `renewal:fc<id>`:
  renewal_type, vehicle `vehicle:f<vehicle_id>` or contact `contact:f<contact_id>`,
  next_due_date = the date part of `next_due_at` as written (its own offset), due_soon +
  due_soon_unit from the threshold fields, active, notify true. last_sent_at is not kept.
  `contact.license_expiration` is not turned into a renewal (Fleetio already moved it to contact
  renewals; Q-08-4).
- Runs after vehicles, contacts and the types. Migration rows "Renewal types", "Renewals".
  `pull_vehicle` adds `vehicle_renewal_reminders?filter[vehicle_id]`.

### Screens (web)
- **Vehicle Renewals** and **Contact Renewals** (sidebar Reminders, after Service Reminders, as
  Fleetio): one list component over `renewal` filtered by `applies_to`; tabs All, Due Soon,
  Overdue (counts), Inactive; quick filters vehicle or contact, type, group; sorted by due date.
  Columns: Vehicle / Contact, Renewal type, Status chip, Due date ("29 Dec 2026 · in 14 days",
  red when overdue), Last renewed. Row actions Renew, Edit.
- **Renewal** page: Details as Fleetio's (Vehicle, Type, Status, Due date, Due soon threshold "3
  weeks before", Notifications On/Off, Last renewed) with Renew, Edit, ⋯ Delete; the timeline
  (renewals and comments).
- **Renew** dialog: "Renew Insurance for BSA104TRNS" — Renewed on, Next due date (suggested,
  with "(+12 months)" hint), Cost (EUR) and Vendor (vehicle renewals), Note; button "Renew".
- **New / Edit renewal**: Fleetio's fields minus Watchers; the type picker greys out types the
  subject already has, with Fleetio's text.
- Vehicle profile tab **Renewals** and contact profile tab **Renewals**, with the overdue count.
- Desktop: Reminders → Renewals (binder, `renew` row action), Settings → Renewal Types.

## Scenario
`tests/scenarios/renewal.yaml` (fixture `renewals`): due-soon date from the threshold; the type /
subject mismatch and duplicate refusals; renew sets the next due date (the suggestion from
`interval_months` is the form's default, not the action's), last renewed, clears the
notification marks, writes the event and books the cost as an expense;
renew refusals (inactive, next due before the renewal date, cost without expense type); `status()`
for overdue, due soon, upcoming and inactive; the notice scan writes `renewal_overdue` rows for
admins / managers and the contact. Lists, tabs and who reads which renewal: `run_data_script` and
`access_test_run` (a driver reads their own Medical Card renewal, not another driver's).

## Decisions during build (chunk 08, 2026-12-15)
- Built: `renewal_type`, `renewal` (status, days_left, subject_name, needs_notification as
  expressions; `contact_key` stored by the hook for the role rule), `lib/renewal.rhai` (problem,
  subject name, day / days text); actions `save_renewal` (web add / edit), `renew` (+ desktop
  `renew_form`), `notify_renewal`; `workflow/notify_due_renewals.yaml`; imports
  `import_renewal_types`, `import_renewals` (areas `renewal_types`, `renewals`, also in
  `pull_vehicle`); desktop pages Reminders → Renewals, Settings → Renewal Types; web Vehicle
  Renewals, Contact Renewals, renewal page with timeline, add / edit form, Renew dialog, vehicle and
  contact profile tabs.
- Fleetio's types matching a seeded type by name (same subject) **become the seeded row** (it gets
  the Fleetio id, keeps our interval and expense type), as issue priorities do; no duplicate
  "Insurance" types. "License Renewal" stays its own type (`renewal_type:fc692921`).
- Imported renewals skip the duplicate-subject-and-type check and the archived check (taken as
  Fleetio has them). The renewal endpoints are cursor endpoints: they filter with `filter[...]`.
- Drivers read vehicle renewals and their own contact renewals through a plain-text
  `contact_key` ("" for vehicle renewals), not `surreal::expr`, so the condition also runs in
  scenario tests. Drivers don't read renewal or inspection timelines (comments) at all.
- The scenario file's `record: "renewal:x"` forms became `$vars` (the runner wants a variable).
- `notification.renewal` and `comment.renewal` added; `lib/notify.rhai` gained
  `recipients_for_contact` and keys its dedup on the renewal.
- Imported counts: 7 types (6 matched seeded rows, 1 new), 102 renewals (21 vehicle, 81 contact).
