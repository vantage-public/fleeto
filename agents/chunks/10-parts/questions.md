# 10 Parts and inventory: questions

## Open
- none

## Answered (by default, user away)
Decided 2026-12-15 from `agents/README.md` decisions ("keep things simple", fixed roles, metric
and EUR fixed) and what the trial and Fleetio's API reference show. The trial is the Professional
plan: inventory quantities, adjustments, Bulk Manage Parts and Purchase Orders are Premium, so
those parts are specced from the API schema. Review and overrule any of them.

- Q-10-1 (Negative stock): can stock go below zero? → **No, one rule everywhere**: an adjustment,
  a transfer or a work order completion that would take a location below zero is refused ("Only
  1 L of FLT-OIL-5W30 at Fleeto Main Shop. Count the stock or take it from another location.").
  Saving an open work order only allocates and may exceed what is there (the form warns). Imports
  are taken as Fleetio has them.
- Q-10-2 (When a work order takes stock): Fleetio allocates on save
  (`quantity_allocated_to_work_orders` went 0 → 2 on open work order #104) and books out on
  completion. → **The same**: allocated while open, one "Work order" journal entry per part item
  on completion; reopening (deleting the service entry) books it back in.
- Q-10-3 (Cost): Fleetio keeps an average unit cost per location (and FIFO/LIFO sets on some
  accounts). → **One unit cost per part**; receiving a purchase order sets it to the last price
  paid; inventory value = on hand × unit cost; the journal keeps the cost of each movement.
- Q-10-4 (PO approval): Fleetio's PO has eight states with submit / approve / reject / purchase /
  undo. → **Draft → Ordered → Partly received → Received**, plus Closed and Cancelled. Only admins
  and managers create and order; technicians receive. No approval step.
- Q-10-5 (PO import): `purchase_orders` answers 403 on the trial. → The import is written from the
  API schema and ends with "Purchase orders are not available on this Fleetio plan" on a 403;
  to be tested against the company's real account before the switch.
- Q-10-6 (Print a PO): → a print stylesheet on the PO page (browser print / save as PDF), as 06.
- Q-10-7 (Measurement units): Fleetio's editable list in US units. → **A fixed metric list** (each,
  set, pair, litre, metre, kg, tube, box); the import converts quarts and gallons to litres, feet
  and inches to metres, pounds to kg, and divides unit costs by the same factor.
- Q-10-8 (Reorder alerts): → a `part_low_stock` notification to admins and managers when a
  location's on hand falls to or below its reorder point (once per crossing); a Low stock tab with
  a suggested quantity (up to max) and "Create purchase order". No reorder quantity, lead times or
  automatic purchase orders.
- Q-10-9 (Who): → admin and manager everything; technician reads, adds and edits parts, adjusts
  and transfers stock, receives purchase orders, can't delete or order; driver nothing (Fleetio's
  Operator has no parts access).
- Q-10-10 (Bulk Manage Parts, Premium): → not built; the desktop binder edits many parts, and a
  stock count per location is one adjustment per row.
- Q-10-11 (Inventory sets, FIFO/LIFO, tire categories, cross-reference groups, inspection-driven
  stock changes): unused in the sample and Premium. → not built.

## Postponed
- none
