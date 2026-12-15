# Service programs: one schedule for many vehicles

Covers "Service programs", "Add vehicles to a program; program changes flow to their
reminders" and "Service programs import". Studied 2026-12-15: /service_programs (empty on the
trial), /service_programs/new, the reminder form's hint; the API has no endpoint (404) and every
reminder's `service_program_line_item` is `{}`.

## What the user sees
- **/service_programs**: "Preventative Maintenance for Transportation"; columns Service Program,
  Vehicles, Schedules, Primary Meter, Secondary Meter; "No results to show"; Add Service Program.
- **/service_programs/new**: Name *, Template (Fleetio's ready-made programs), Photo, **Primary
  Meter *** ("Select how you measure utilization for this service program": Miles, Kilometers,
  Hours), Secondary Meter switch. After saving (from Fleetio's help): Schedules (a service task
  with time and meter intervals and due-soon thresholds, like a reminder) and Vehicles; every
  vehicle in the program gets a reminder per schedule, and editing a schedule changes those
  reminders.
- The reminder form: "Do multiple vehicles of the same Make/Model or Type need the same service
  schedule? Use a Service Program instead!" A reminder from a program shows "Service Program".

## What the API shows
Nothing: `service_programs` → 404; `service_program_line_item` is empty on all 100 reminders.
Programs can't be imported (decided: Q-07-1).

## Anti-patterns
- Templates, photos and translations of program names: not needed.
- Hidden propagation (a schedule edit silently rewrites many reminders): ours applies the
  program in one visible step ("Apply to N vehicles") inside the save, and the toast says how
  many reminders were added, changed or switched off.

## What Vantage already does
- List, form, link-table pickers for vehicles and tasks; one atomic action writes the program
  and its reminders together.

## Our design

### Tables
- `service_program`: name (required, unique, title), description, meter_unit (`km` / `hr`,
  required: the vehicles' unit), archived_at, conventions.
- `service_program_task`: program (required), service_task (required, unique per program: "Tire
  Rotation is in this program already"), time_interval, time_unit, time_due_soon,
  time_due_soon_unit, meter_interval, meter_due_soon (as on `service_reminder`, same validation
  through the shared `lib/reminder.rhai` check), conventions.
- `service_program_vehicle` (link, id from the pair): program, vehicle.
- `service_reminder` gains `program` and `program_task` (service-reminders.md).

### Action `save_service_program` (`kind: script`, `atomic: true`)
Params id, name, description, meter_unit, tasks [{id?, service_task, intervals…}], vehicles
[ids]; `returns: { added: int, changed: int, switched_off: int }`. Saves the program, its tasks
and vehicle links, then applies it:
- refuses "BSA103TRNS counts hours; this program counts km" (vehicle meter unit differs),
  "BSA103TRNS gets Tire Rotation from program Vans already" (another active program gives the
  same vehicle the same task), "This vehicle is archived";
- for each vehicle × task: the vehicle's active reminder for the task (any source) becomes the
  program's (program, program_task set, intervals and thresholds copied; base, history, snooze
  kept) → changed; none → a new reminder (base today and the current meter) → added;
- reminders of this program whose vehicle or task left the program → `active = false`, program
  kept for the record → switched off.
- Toast "Applied to 12 vehicles: 30 reminders added, 6 changed, 2 switched off".
- `delete_service_program` (admin, manager; confirm): switches its reminders off, deletes tasks,
  links and the program. Archive: `archived_at`; an archived program is not applied again.

A reminder of a program shows its intervals read-only on the web form with "From program Vans —
change the program" (the API's `writable:` for `service_reminder` excludes the intervals when
`program_task` is set; the desktop admin can still change them, and the next program save puts
them back).

### Who
admin, manager. Technicians and drivers: none (they see reminders, which name the program).

### Screens (web)
- **Service Programs** list: Name, Vehicles (count), Schedules (count), Meter (km / hours).
- **Program** page: schedules table (task, "every 6 months or 15,000 km", due soon), vehicles
  table (vehicle, group, the reminder's status), "Edit"; the edit form has the schedules grid and a
  vehicle multi-picker (search, filter by type and group, "Add all vans").
- Desktop: Reminders → Service Programs (binders; the action from the form).

## Scenario
`tests/scenarios/service_reminder.yaml`, scenario `program`: a program with one task applied to
two vehicles adds one reminder and takes over the existing one (keeping its base); removing a
vehicle switches its reminder off; a second program giving the same task is refused.
