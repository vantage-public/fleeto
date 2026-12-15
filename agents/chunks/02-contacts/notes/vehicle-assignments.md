# Vehicle assignments

Covers "Vehicle assignments list", "Assign / unassign a vehicle", "Current operator on vehicle
list and profile", "Assignment overlap rule", the assignment half of "Import contacts and vehicle
assignments" and "Pull a vehicle's assignments". Studied 2026-12-15 by creating assignments
12929415, 12929425 and 12929472 in the trial account and reading them back from the API.

## What the user sees
- **/vehicle_assignments**: a scheduler, not a list. Title "Vehicle Assignments", "Add
  Assignment", Filters; date picker with Today and Day / Week / Month; one row per vehicle
  (name, "Active · Semi Truck · Nashville"), sorted A–Z, with the assignment bars on a time axis.
- **Add Assignment** dialog: Assigned Vehicle * (picker showing status, type, group, VIN),
  Operator * (picker of contacts; offers `Create "<typed name>"`), Start Date/Time ("When
  assignment starts. Leave blank if assignment has always existed."), Starting Odometer (appears
  once a vehicle is picked: "Odometer reading when assignment started."), End Date/Time ("When
  does this assignment end? Can be past or future."), Ending Odometer, an optional comment;
  Cancel / Save Assignment (disabled until vehicle and operator are set). Toasts "Vehicle
  Assignment was successfully created" / "Vehicle Assignment could not be created".
- Overlap: a second assignment of BSA100TRNS while Jacob Silva's was open failed with "can't
  overlap existing assignments" under both Start and End. The same operator on a second vehicle
  at the same time was accepted.
- Vehicle profile: header shows the current operator (link to the contact); Details field
  "Operator". Tab Vehicle Assignments: columns Contact, Start ("Current" badge), End, Duration
  ("13h 3m"), Start Meter, End Meter; row menu View, Edit, View Record History, Unassign Vehicle,
  Delete. Contact profile tab Vehicle Assignments: Vehicle, Start, End, Duration, Start Meter,
  End Meter; Overview card "Current Vehicle Assignments".
- **Unassign** dialog "Unassign Operator From BSA100TRNS": "This will immediately end the current
  vehicle assignment and remove the current operator as a watcher of the vehicle." Shows vehicle,
  current operator, start, starting odometer ("No starting odometer entered"); End Date/Time
  (default now), Ending Odometer (placeholder = current meter 4082.0), comment; Cancel /
  Unassign → "Vehicle Assignment was successfully updated".

## What the API shows
- `vehicle_assignments`: id, vehicle_id, contact_id, started_at (null = "always"), ended_at
  (null = open), starting_meter_entry_value, ending_meter_entry_value (strings, vehicle's unit),
  `current`, `future` (computed), comments_count, embedded `contact` and `vehicle` summaries.
- Unassign with ending odometer 4000 set `ended_at` and `ending_meter_entry_value: "4000.0"` and
  created a meter entry 4000 on that date, although the vehicle's latest reading was 4082: Fleetio
  accepts a lower reading here.
- Archiving a contact set `ended_at` on its open assignment to the archive time.
- An assignment added from the contact profile with Start left blank got `started_at` = now; the
  scheduler dialog left blank stored null.

## Anti-patterns
- Ending odometer below the vehicle's latest reading is accepted and written as a meter entry: a
  silent bad reading. Ours goes through the 01 meter rule and refuses with its message.
- Blank start means "always" in one dialog and "now" in another: ours treats blank start as
  "always" (null) everywhere and shows "Since always".
- The operator is added as a vehicle "watcher" row on assign and removed on unassign: a value
  kept in sync by code. Our notifications (07) find a vehicle's driver from its current
  assignment; no watcher rows.

## What Vantage already does
- Desktop admin: binder over `vehicle_assignment`; relation tabs "Assignments" on `vehicle` and
  `contact`.
- Live updates on the scheduler and profiles.
- `atomic: true` for unassign (assignment and meter entry land together).

## Our design
Table `vehicle_assignment`:

| column | type | notes |
|---|---|---|
| vehicle | → vehicle, required | |
| contact | → contact, required | the operator |
| started_at | datetime, optional | null = since always |
| ended_at | datetime, optional | null = open |
| start_meter, end_meter | float, optional | km (or hours for hour-meter vehicles), as entered |
| comment | string | the dialog's optional comment; the shared comment thread comes in 05 |
| is_current | expr (not stored) | `(started_at is null or started_at <= now) and (ended_at is null or ended_at > now)` |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

Hook (`validate`), in `lib/assignment.rhai` so the actions and the binder share it:
- contact must be an operator: "<name> isn't an operator. Tick Operator on the contact first."
- contact and vehicle not archived: "<name> is archived" / "<vehicle> is archived".
- `ended_at` after `started_at`: "The end must be after the start".
- No overlap with another assignment of the same vehicle (null start = −∞, null end = +∞;
  touching ends are allowed: one ends 10:00, the next starts 10:00): "<vehicle> is already
  assigned to <name> from <start> to <end|now on>". Same operator on several vehicles is fine.
- Imported rows (`source = fleetio`) skip the overlap check: Fleetio history is taken as it is
  (as 01 does for meter readings).

Actions (manager and admin; refused for technician and driver by the role rule):
- `assign_vehicle` (toolbar on the assignments page, row action on `vehicle` and `contact`;
  args vehicle, contact, started_at, start_meter, ended_at, end_meter, comment,
  `end_current` bool): when `end_current` and the vehicle has an open assignment that started
  before the new one, ends it at the new start first (our improvement: the dialog offers "End
  <name>'s assignment at this start" instead of failing). Writes a `meter_entry` (source
  `fleeto`, note "Assignment start" / "Assignment end") for each meter value given, through the
  01 meter rule. `atomic: true`.
- `unassign_vehicle` (row action on a current `vehicle_assignment`, and "Unassign" on the vehicle
  profile; args ended_at default now, end_meter, comment appended): refuses "This assignment has
  already ended". Sets `ended_at`, `end_meter`, writes the meter entry. `atomic: true`.
- Edit and delete through the binder / the web row menu (manager, admin); the hook applies.

Current operator: `vehicle.current_operator` (lazy/expr column: the contact of the vehicle's
assignment with `is_current`, the latest `started_at` if several historic rows match) and
`contact.current_vehicles` (names of current assignments' vehicles). Shown on the 01 vehicle list
("Operator" column), vehicle profile header and Details, contacts list "Assigned vehicles". Not
stored.

Import (`import_vehicle_assignments`, area `vehicle_assignments`): `table/fleetio_vehicle_assignment.yaml`
(cmd, read-only, conditions `vehicle_id`, `updated_after`). Upsert `vehicle_assignment:f<id>`,
`vehicle:f<vehicle_id>`, `contact:f<contact_id>`; meter values converted by the vehicle's Fleetio
unit (mi → km ×1.609344; hr unchanged; read from `fleetio_vehicle` of that vehicle, or the
imported vehicle's meter unit); no meter entries written (01 imports them). Runs after
`vehicles` and `contacts`. `pull_vehicle` (01) also pulls that vehicle's assignments (and their
contacts when missing). Migration screen row: "Vehicle assignments".

Web:
- **Vehicle Assignments** page: Fleetio's scheduler (rows = vehicles A–Z with status · type ·
  group, bars = assignments labelled with the operator; Day / Week / Month and Today; click a bar
  for View / Edit / Unassign / Delete) plus a "List" toggle (our addition: a plain sortable table
  Vehicle, Operator, Start, End, Duration, Start meter, End meter; filters vehicle, operator,
  current only). "Add Assignment" opens the dialog with Fleetio's fields and help texts; when the
  vehicle has an open assignment, the dialog says so and shows the "End … at this start" checkbox.
- Vehicle profile and contact profile: "Vehicle Assignments" tab (columns as Fleetio), "Current
  operator" in the header with Unassign.
- Drivers: "My vehicles" on their home (current assignments), read-only.

## Scenario
`tests/scenarios/vehicle_assignment.yaml`: assign, overlap refused, same operator on two vehicles,
end-current replacement, unassign with meter, unassign with a lower reading refused, already
ended, non-operator refused. The scheduler and current-operator columns are reads
(`run_data_script` on `vehicle.current_operator`).

## Decisions during build (2026-12-15)
- `vehicle.current_operator` (contact id), `current_operator_name` and `is_assigned`, and
  `vehicle_assignment.is_current` / `contact_name`, are SurrealDB `expr:` columns. Scenario tests
  can't compute them in memory, so `vehicle_assignment.yaml` asserts on the latest meter reading
  instead of `bsa100.current_meter`.
- The overlap check, operator and archived checks live in `lib/assignment.rhai`, used by the
  hook and by `assign_vehicle` (which checks first so the web gets the plain message). Archived
  contacts/vehicles may still get a closed (historical) assignment.
- `unassign_vehicle` takes the row on the web, or `assignment` in args on the desktop (a form
  can't hand a row and args to one action).
- Desktop: "Add assignment" toolbar, "Assign vehicle" row entries on vehicles and contacts,
  "Unassign" row entry, each through `assignment_form` / `unassign_form` (times as
  YYYY-MM-DD HH:MM).

