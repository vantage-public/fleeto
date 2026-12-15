# Completing a work order: the service entry, resolved issues, reset reminders

Covers "Complete a work order: creates the service entry, resolves issues, updates reminders" and
"Resolve issues from a work order line; issue closes when the work order completes" (chunk 06),
and "Completing a service entry with the reminder's task resets the reminder" (chunk 07, the
schedule rule itself is in 07's `service-reminders.md`). Studied 2026-12-15 by completing test
work order #103 (agents/README.md, Test records) and comparing the API before and after.

## What the user sees
- On /work_orders/103 the status button's menu Open / Pending / **Completed**. Choosing Completed
  saves at once, no dialog: the status shows Completed, "Actual Completion Date 12/15/2026
  1:38pm" (now), "Duration 13 hours, 39 minutes" (from the actual start), "Completion Odometer
  4,120 mi" (= the start odometer, because "Use start odometer for completion meter" was
  checked), and a new Details row **Service Entry #59930871** (a link).
- The issue #4 "Brake light" listed under Resolved Issues is now Resolved.
- The reminder "Diesel Emissions Fluid Fill" on the vehicle moved on (next due in a month and
  4,000 mi from the completion).

## What the API shows (before → after)
- Work order 22928822: state active → completed, completed_at set; nothing else changed.
- **Service entry 59930871** created: vehicle, work_order_id 22928822, work_order_number 103,
  status completed, started_at (the work order's actual start, at midnight), completed_at = date
  = the completion time, labor_time_in_seconds 3600 (the labour hours), discount_percentage 10,
  tax_1_percentage 21, labor_subtotal 59, parts_subtotal 20, subtotal 79, discount 7.9, tax_1
  14.93, total_amount 86.03 (copied), its own **meter entry** 4,120 mi (meterable ServiceEntry;
  the work order's starting entry at the same value stays), `issues` [#4 Resolved].
  Lines: one ServiceEntryServiceTaskLineItem (task, labor_cost 59, parts_cost 20, subtotal 79,
  **service_reminder_id 17982545**) and one ServiceEntryLaborLineItem child (labour 59,
  parent = the task line).
- **Issue 21072181** (#4): Open → Resolved, resolved_at = the completion time,
  linked_work_orders [#103]. No resolve note or comment was added.
- **Service reminder 17982545**: latest_occurrence → the new service entry; next_due_at
  2026-12-24 → **2027-01-15** (completion date + 1 month, at midnight), due_soon_at → 2027-01-01
  (− 2 weeks), next_due_meter_value 4030 → **8120** (completion meter 4,120 + 4,000),
  due_soon_meter_value → 8118 (− 2).
- Fleetio's sample service entry lines all carry `service_reminder_id`: the line is the
  reminder's occurrence (its History tab: "Due Nov 17, 4,003 mi · Completed 11/22/2026, 16 mi ·
  Late, 4 days 17 hours behind").

## Anti-patterns
- Completing by picking a status from a menu, with no confirmation and no chance to give the
  completion date or odometer: a mis-click writes a service entry, resolves issues and moves
  reminders. Ours: choosing a completed status opens a small dialog "Complete work order #103"
  with Completion date (default now) and Completion odometer (default the start odometer, "Last
  reading: 4,120 km"), then completes.
- A resolved issue with no note saying why: ours writes the note "Resolved by work order #103"
  and a timeline event, so the issue page explains itself.
- Labour duplicated as child line items on the service entry: ours keeps the hours on the work
  order (the service entry line has the amounts and links back).

## What Vantage already does
- One atomic action does every write or none (`atomic: true`).
- Live updates: the issue, the reminder list and the vehicle's service history update on every
  open screen.

## Our design
`complete_work_order` (row action on `work_order`, label "Complete", `kind: script`, `atomic:
true`; params completed_at (default now), completion_meter (default `start_meter`), meter_void;
form "Complete work order #103"; `returns: { service_entry: string }`). Also reached from
`set_work_order_status` when the chosen status has `is_completed`.

1. Refusals: "Work order #103 is already completed"; "Add at least one service task before
   completing"; "The completion date can't be before the start" (when started_at is later);
   01's reading rule on the completion meter ("is lower than 4,200").
2. The work order: status = the chosen completed status (else the first `is_completed` one by
   position), completed_at, completion_meter, event comment "completed this work order".
3. A `service_entry` (`service-entries.md`): vehicle, work_order, vendor, repair_priority,
   started_at, completed_at, meter = completion_meter, reference = invoice_number, general_notes
   = description, discount_type/value, tax_type/value copied. One `service_entry_line` per work
   order line: service_task, description, vmrs codes, service_reminder, and the **amounts frozen**
   as numbers: labor_cost, parts_cost (the line's rollups at this moment). Issue links copied to
   `service_entry_issue`. The work order's `service_entry` is set.
4. Then the shared step **`apply_service_entry(entry)`** (`lib/service.rhai`, also run by
   `save_service_entry` for an entry typed directly):
   - a meter entry at `meter` with `service_entry` set, unless the vehicle already has a
     non-void reading of the same value at the same date (the work order's start reading), so
     #103's case writes one reading, not two;
   - each linked issue still open → resolved through the shared `lib/issue.rhai`
     `resolve(issue, note, when)` (05's `resolve_issue` calls the same function): status
     resolved, resolved_at = completed_at, resolved_by = session.contact_id, resolution_note
     "Resolved by work order #103" (or "Resolved by service entry of 15 Dec 2026"),
     resolved_meter = meter, event "resolved this issue with work order #103", linked faults →
     resolved, linked recall → resolved; and `issue.resolved_by_service_entry` = the entry;
     notifications `issue_resolved` to the reporter and assignees except the actor (07);
   - each line's reminder: the line's `service_reminder`, else the vehicle's active reminder for
     the same task (and the line gets that link). When the entry's completed_at is not before the
     reminder's `base_date` (an older entry typed late doesn't pull a reminder back): the line
     records the due point it answered (`reminder_due_date`, `reminder_due_meter` = the
     reminder's next due before the reset, for the History tab's on-time/late), then the reminder
     is patched: base_date = date of completed_at, base_meter = meter (when given), last
     service entry = this entry, snooze_until, next-due overrides and notified_status cleared.
     The reminder's hook recomputes the next due (07, `service-reminders.md`).
5. Reopening a completed work order is refused (Q-06-4): to correct a completed job, edit or
   delete its service entry; deleting the service entry puts the work order back to the default
   status and clears its `service_entry` and `completed_at`.

`issue` (05) gains `resolved_by_service_entry` (→ service_entry); `issue.yaml` relation
`work_orders` (through `work_order_issue`). The issue page's "Resolution details" card shows
"Work order #103" / "Service entry 15 Dec 2026" as a link when set.

## Scenario
`tests/scenarios/work_order.yaml`, scenario `work-order`, step "the technician completes it":
service entry with copied amounts and discount/tax, the line linked to the reminder with the due
point it answered, issue resolved with the note, the reminder reset (next due 2027-01-15 and
56,500 km from 15 Dec 2026 and 50,100 km), one meter reading not two; what-ifs complete twice,
complete without lines, edit after completion. Scenario `service-entry` covers the same step
from a directly typed service entry, and an older entry that leaves the reminder alone.
