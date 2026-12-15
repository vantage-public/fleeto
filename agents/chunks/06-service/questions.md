# 06 Service: questions

## Open
- none

## Answered (by default, user away)
Decided 2026-12-15 from `agents/README.md` decisions ("keep things simple") and Fleetio's
behaviour. Review and overrule any of them.

- Q-06-1 (VMRS codes): /work_orders/new, a line's "Maintenance Categorization". Fleetio has a
  four-level system/assembly/component tree, reason-for-repair codes and priority classes. →
  **One flat `vmrs_code` table** (reasons and systems, imported, editable by the admin), one
  picker each on a line; the repair priority class is a three-value enum. No code maintenance.
- Q-06-2 (Task groups / subtasks): /service_tasks/new "Subtasks". The sample has none. → **Not
  built**; a Fleetio group imports as a plain task. Merge of tasks not built (rename or archive).
- Q-06-3 (Labour clock in / out): `labor_time_entries`, empty in the sample. → **Not built**;
  the technician types hours on the labour item ("15m … 4h" chips).
- Q-06-4 (Reopen a completed work order): not seen in Fleetio. → **Refused**: a completed work
  order is read-only; correct its service entry, or delete the service entry, which puts the
  work order back to Open.
- Q-06-5 (Taxes and money knobs): Fleetio has discount, tax 1, tax 2, warranty credits, labour
  and parts markups, fees, tax-free labour; the sample uses none. → **One discount and one tax
  (VAT)**, each % or fixed; tax applies after the discount (as Fleetio). The import folds the
  others in and logs a total mismatch.
- Q-06-6 (Print / PDF): → **the browser prints the work order page** (print stylesheet); no PDF
  engine.
- Q-06-7 (Completing by status menu): Fleetio completes at once from the status menu, no
  confirmation. → **A small dialog** asks for the completion date and odometer (defaults now and
  the start odometer), then completes. Ours is safer; the same two clicks plus Enter.
- Q-06-8 (Who): → admin and manager everything; technician creates, edits, changes status and
  completes work orders and adds service entries (no deletes); driver no access to work orders or
  service history.
- Q-06-9 (Auto Integrate repair orders): a third-party integration. → **Left out**; added to
  "Around the request".
- Q-06-10 (Linking issues): Fleetio lists Open / Resolved / Closed issues on the form. → only
  **open issues of the same vehicle** can be linked; completion resolves them with the note
  "Resolved by work order #N".
- Q-06-11 (Scheduled start reminder, "Users to Notify", "Alert Time"): → **not built**; the
  assignee gets a `work_order_assigned` notification (07).
- Q-06-12 (Parts before chunk 10): → parts on work orders are free text (description, quantity,
  unit cost) until chunk 10 adds the `part` link and stock movements.
- Q-06-13 (AI Assessment card on work orders): → **left out** ("Around the request").

## Postponed
- none
