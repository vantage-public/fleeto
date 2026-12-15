# Service history: service entries, their lines, vehicle and vendor tabs, service cost

Covers "Service history list", "Add / edit service entry directly", "Service entry line items",
"Vehicle service history and work orders tabs", "Vendor's service entries and work orders tabs",
"Service cost per vehicle", the service entry part of the import and "Pull a vehicle's service
entries". Studied 2026-12-15: the API's `service_entries` (sample and the entry created by
completing #103), the line items, the reminder's History tab.

## What the user sees
- **/service_entries** "Service History": columns Vehicle, Completion date, Repair priority,
  Meter, Service tasks, Issues, Vendor, Labels, Total; filters vehicle, vendor, service task,
  date. "Add Service Entry".
- **Add Service Entry**: the work order form without statuses and assignment: Vehicle *, Repair
  Priority Class, Completion Date * (and Start Date), Odometer (with Void), Vendor, Reference,
  Labels; Issues (the vehicle's open issues, "resolved as part of this service"); Line Items with
  "View Service Reminders", task lines with labour and parts amounts, Add Labor / Add Part; Cost
  Summary (discount, tax); General Notes; photos, documents, comments.
- An entry made by a work order shows "Work Order #103" and links back.
- Vehicle profile → Service History tab; Vendor → Service History tab.

## What the API shows
- `service_entries` (100 in the sample, all `status: completed`): vehicle_id, work_order_id and
  work_order_number (when from a work order), started_at, completed_at, `date` (= completed_at),
  reference, vendor_id, general_notes, vmrs_repair_priority_class_id, discount_type /
  percentage / discount, tax_1_*, tax_2_*, warranty_credits*, parts_markup*, labor_markup*, fees,
  tax_free_labor, labor_subtotal, parts_subtotal, subtotal, total_amount (decimals),
  labor_time_in_seconds, `meter_entry` (meterable ServiceEntry), `issues`, `service_tasks`
  (summary), `service_entry_line_items`.
- `service_entry_line_items`: type ServiceEntryServiceTaskLineItem (service_task,
  service_reminder_id, labor_cost, parts_cost, subtotal, description, VMRS codes) and children
  ServiceEntryLaborLineItem / ServiceEntryPartLineItem (`service_entry_line_item_id` = parent;
  their amounts are already inside the parent's labor_cost / parts_cost).
- A reminder's `latest_occurrence` is a service entry (cents fields there:
  `total_amount_cents`).

## Anti-patterns
- The same labour stored twice on an entry (task line and its labour child): ours keeps one
  amount per task line.
- Six money knobs (tax 2, warranty credits, markups, fees, tax-free labour): one discount and one
  tax, as on work orders (`work-orders.md`).

## What Vantage already does
- Lists, filters, the detail page, relation tabs on the vehicle and vendor pages (has_many
  `vehicle.service_entries`, `vendor.service_entries`, `vehicle.work_orders`,
  `vendor.work_orders`): binder tabs on the desktop, web tabs over the API, live updates.
- Totals: rollups and `expr:` columns, as on work orders.
- `vehicle_cost_month` (04) is a SurrealDB query table: its `service_cost` becomes the sum of
  `service_entry.total` per vehicle and month (by `completed_at`), replacing the 0 placeholder.

## Our design

### Tables
`service_entry`:

| column | type | notes |
|---|---|---|
| vehicle | → vehicle, required | |
| work_order | → work_order | unique when set; set only by completion |
| completed_at | timestamp, required | title column (date); default now |
| started_at | timestamp | |
| meter | float | the vehicle's unit; writes a `meter_entry` (column `service_entry`) |
| vendor | → vendor | |
| reference | string | invoice or reference number |
| repair_priority | enum | as on work orders |
| general_notes | string | |
| discount_type, discount_value, tax_type, tax_value | | as on work orders |
| labor_subtotal, parts_subtotal | rollup sums over `lines` (labor_cost, parts_cost) | |
| subtotal, discount_amount, tax_amount, total | expr | the formula in `work-orders.md` |
| task_names | expr | the line tasks joined, for lists |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

`service_entry_line`: service_entry (required), service_task (required), description,
vmrs_system, vmrs_reason, labor_cost (float ≥ 0, default 0), parts_cost (float ≥ 0, default 0),
subtotal (expr), service_reminder (→ service_reminder), reminder_due_date (date) and
reminder_due_meter (float): the due point the line answered, written by `apply_service_entry`;
`on_time` (bool, stored, written by `apply_service_entry`: completed on or before the due date
and at or below the due meter, true when the reminder had no due point; stored so the
reminder's compliance rollup can count it). Conventions.

`service_entry_issue` (link, id from the pair): service_entry, issue. `meter_entry` gains
`service_entry`; `comment` gains `service_entry`; `service_entry_label` (service_entry, label).

Hook `service_entry_line` `validate`: "Labour and parts can't be negative"; one line per task per
entry "<task> is on this service entry twice".

### Actions (`kind: script`, `atomic: true`)
- `save_service_entry` (new and edit; label "Save service entry"; params id, vehicle,
  completed_at, started_at, meter, meter_void, vendor, reference, repair_priority,
  general_notes, discount_type, discount_value, tax_type, tax_value, issues, lines [{id?,
  service_task, description, vmrs_system, vmrs_reason, service_reminder, labor_cost,
  parts_cost}]; `returns: { service_entry: string }`): refuses "This vehicle is archived",
  "Add at least one service task", "Issue #12 is on another vehicle"; replaces lines and issue
  links; then `apply_service_entry` (`work-order-completion.md`): meter reading, issue
  resolution, reminder reset. On edit the step runs again and is harmless: resolved issues stay
  resolved, a reminder whose base is already this entry's date is patched to the same values.
- `delete_service_entry` (row action, admin and manager, confirm "Delete the service entry of 15
  Dec 2026 on BSA103TRNS?"): deletes lines, links, comments, its meter entry; a work order that
  made it goes back to the default status with `completed_at` and `service_entry` cleared;
  reminders whose last service entry it was are recounted from the vehicle's previous entry with
  that task (`lib/service.rhai` `recount_reminder`), or keep their base when there is none.
  Resolved issues stay resolved (reopen them by hand).
- API entities `service_entry`, `service_entry_line`, `service_entry_issue`: `deny: { actions:
  [insert, update, delete] }`; writes through the actions.

### Who
admin, manager: all. technician: read; add and edit entries (Fleetio's technician records
service); no delete. driver: none. Access tests.

### Import (`import_service_entries`, area `service_entries`)
`table/fleetio_service_entry.yaml` (conditions `vehicle_id`, `updated_after`) →
`service_entry:f<id>`: completed_at, started_at, reference, general_notes, vendor, work_order
`work_order:f<work_order_id>` (and that work order's `service_entry` patched), repair_priority
from `vmrs_repair_priority_class_id`, discount/tax folded as for work orders, meter from
`meter_entry` (converted; the meter entry as `meter_entry:f<id>` with `service_entry` set). Task
lines → `service_entry_line:f<id>` (labor_cost, parts_cost as given; service_reminder
`service_reminder:f<id>`); child labour/part lines skipped (already in the parent's amounts).
`issues` → `service_entry_issue`. Total check as for work orders. No completion effects. Runs
after work orders; reminders may import before or after (keys `f<id>` are known in advance).
`pull_vehicle` adds `vehicles/{id}/service_entries`. Migration row "Service entries". Comments on
ServiceEntry join the comment import map.

### Screens (web)
- **Service History** list: quick filters vehicle, group, vendor, service task, repair priority,
  date range; columns Vehicle, Completed (date), Meter (km), Tasks, Issues (count), Vendor,
  Total, "Work order #103" link; totals line.
- **Service entry** page: Details, Resolved issues, Line items (task, labour, parts, subtotal,
  "On time" / "Late" chip when it answered a reminder), Cost summary, comments.
- **Add / Edit service entry**: the form above; "Add from reminders (N)" as on work orders; one
  row per task with Labour and Parts amounts.
- Vehicle profile tabs **Service History** and **Work Orders**; vendor page tabs likewise.
- The vehicle "Cost" card (04) now includes service.
- Desktop: Service → Service History (binder, actions).

## Scenario
`tests/scenarios/work_order.yaml`, scenario `service-entry`: a service entry typed directly
resets the tyre reminder (meter-only), clears its snooze and records the due point; an older
entry for the oil task leaves the oil reminder alone. `vehicle_cost_month.service_cost` is a
query table read: checked live with `run_data_script` against hand sums.
