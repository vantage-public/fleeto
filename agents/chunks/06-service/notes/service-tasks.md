# Service tasks, categories and VMRS codes

Covers "Service tasks list", "Add / edit service task, task groups, archive, merge", "Service task
categories", "VMRS codes" and their part of the import. Studied 2026-12-15: /service_tasks/new,
the work order form's "Maintenance Categorization", the API's `service_tasks`,
`vmrs_reason_for_repairs` and the VMRS objects embedded in tasks and lines.

## What the user sees
- **/service_tasks**: Fleetio's catalogue (~400 "standard" tasks seeded on every account, e.g.
  "Engine Oil & Filter Replacement", "Tire Rotation") plus the account's own ("custom").
- **/service_tasks/new** "New Custom Service Task", three steps: 1 Details — Name * ("A brief title
  for your unique task"), Description, Subtasks ("Select Service Tasks. Only Service Tasks without
  Subtasks can be added."); 2 Fleetio Recommendations; 3 Maintenance Categorization (category,
  system / assembly / component, reason for repair).
- On a work order or service entry line: "MAINTENANCE CATEGORIZATION — Reason for Repair (Select
  Reason for Repair); Category / System / Assembly: 4 - Engine / Motor Systems › 043 - Exhaust
  System › 007 - Selective Catalytic Reduction System (SCR)", defaulted from the task.
- Settings → Service: Reason For Repair Codes, Repair Priority Class Codes, System/Assembly/
  Component Codes (the VMRS lists). Repair Priority Class on the work order: "Repair Priority Class
  (VMRS Code Key 16) is a simple way to classify whether a service or repair was scheduled,
  non-scheduled, or an emergency."

## What the API shows
- `service_tasks` (~400): id, name, description, expected_duration_in_seconds,
  service_task_category_id + embedded `service_task_category` {id, name, parent_category_id,
  standard}, standard_service_task_id, `standard` (bool), `is_group`, `merged_service_task_id`,
  archived_at, `subtasks` [], default_vmrs_reason_for_repair, default_vmrs_system_group /
  _system / _assembly / _component (objects with system_group_code "4", system_code "043",
  assembly_code "001", component_code "005" and their names). The sample has no groups.
- `vmrs_reason_for_repairs` (59): id, code ("16"), name ("Worn Out"), repair_type
  ("Maintenance", "Outside Influence", "Management Decision"), enabled.
- `vmrs_system_assembly_components` and `vmrs_repair_priority_classes`: 404. Priority classes come
  embedded on work orders: {id 1, code "1", "Scheduled", #28A466}, {2, "Non-Scheduled", #F2AA2A},
  {3, "Emergency", #EA352B}.

## Anti-patterns
- A four-level VMRS hierarchy (group › system › assembly › component) as four pickers and four
  link columns on every task and line: heavy for a small EU fleet that mostly never uses VMRS.
  Ours: one flat `vmrs_code` reference table (imported from Fleetio, editable by the admin), one
  picker per line; no code maintenance machinery (the user's rule: keep codes simple).
- Repair priority class as a maintained table of three fixed values: ours is an enum.
- "Merge" of two tasks and Fleetio's standard-task translations: not needed; the admin renames or
  archives a task on the desktop.

## What Vantage already does
- Lists, search, add, edit, archive filter: binder pages over `service_task`, `vmrs_code`,
  `service_task_category` on the desktop; nothing to build.
- Pickers on the web forms: reference columns with search; archived tasks hidden by a condition.

## Our design

### Tables
`service_task_category`: name (required, title), parent (→ service_task_category), conventions
columns. Imported only from the categories embedded in tasks; editable on the desktop.

`vmrs_code`:

| column | type | notes |
|---|---|---|
| kind | string `reason` / `system`, required | labels "Reason for repair", "System / assembly / component" |
| code | string, required | reasons: "16"; systems: the codes joined, "4-043-001-005" (trailing "000" parts dropped) |
| name | string, required | reasons: "Worn Out"; systems: names joined "Engine / Motor Systems › Air Intake System › Air Cleaner" |
| repair_type | string | reasons only ("Maintenance") |
| title | expr | `code + " " + name` (title column) |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

Unique (kind, code): hook `validate` "VMRS code 16 exists already".

`service_task`:

| column | type | notes |
|---|---|---|
| name | string, required, unique (case-insensitive), title, searchable | "Tire Rotation is already a service task" |
| description | string | |
| category | → service_task_category | |
| vmrs_system | → vmrs_code (kind system) | default for new lines |
| vmrs_reason | → vmrs_code (kind reason) | default for new lines |
| is_standard | bool | true for Fleetio's catalogue rows (import); a list filter "Custom only" |
| archived_at | datetime | archived tasks are hidden from pickers, kept on old lines |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

Hook: `normalise` trims the name, stamps; `validate` unique name; `before_delete` refuses "Tire
Rotation is used by N work order lines, service entry lines or reminders; archive it instead".

Repair priority class is an enum column `repair_priority` on `work_order` and `service_entry`:
`scheduled` (green), `non_scheduled` (orange), `emergency` (red), labels "Scheduled",
"Non-scheduled", "Emergency".

Task groups (subtasks) are **not built** (Q-06-2): the sample has none; a Fleetio group imports as
a plain task. Expected duration is not kept.

### Actions
- `archive_service_task` / `restore_service_task` (row actions, admin and manager): set / clear
  `archived_at`.

### Who
Everyone signed in reads tasks and codes (pickers). Admin and manager add, edit, archive.
Technicians may add a task (Fleetio lets a technician type a new task on a work order line);
delete: admin. Checked with access tests.

### Import (`import_service_tasks`, `import_vmrs_codes`)
- `import_vmrs_codes` (area `vmrs_codes`, `table/fleetio_vmrs_reason.yaml` over
  `vmrs_reason_for_repairs`): `vmrs_code:fr<id>` kind reason. Systems are collected by the task
  and line imports from the embedded objects: the deepest level present (component, else assembly,
  else system, else group) becomes `vmrs_code:fs<id>` kind system with the joined code and name.
- `import_service_tasks` (area `service_tasks`, `table/fleetio_service_task.yaml`, condition
  `updated_after`): `service_task:f<id>`; category `service_task_category:f<id>` upserted from
  the embedded object (parent by `parent_category_id`); `is_standard` = `standard`;
  `merged_service_task_id` set → skipped and counted ("3 merged tasks skipped"); archived_at as
  given. Runs first in the service areas. Migration rows "VMRS codes", "Service tasks".

### Screens
- Web: **Service Tasks** (Settings-like list: name, category, VMRS system, standard/custom chip,
  archived tab; search). Add / edit for admin and manager in a side sheet.
- Desktop: Service → Service Tasks, Settings → VMRS Codes, Settings → Service Task Categories.

## Scenario
None: plain reference data. The unique-name and delete refusals are hooks checked live once with
`run_data_script` (insert a duplicate name; delete a used task). Role limits: access tests.
