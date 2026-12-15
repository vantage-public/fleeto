# Inventory: stock per location, the journal, adjustments, transfers, work order use, reorder alerts

Covers the quantity half of "Stock per location", "Inventory adjustments with reason", "Parts used
on a work order reduce stock", "Average unit cost and inventory value", "Low stock list", the
reorder notification and "Import inventory history". Catalogue and locations:
`parts-and-locations.md`. Studied 2026-12-15: the trial (Professional plan: **no quantities, no
adjustments; Premium only**), work order #104 (id 22930178) with 2 qt of FLT-OIL-5W30 from
Fleeto Main Shop, the API before and after, and Fleetio's OpenAPI schema 2025-05-05
(`InventoryJournalEntry`, `InventoryJournalEntryCreateParameters`, `PartLocationDetail`).

## What the user sees
- The work order form, line item **Add Part** dialog: **Part \*** ("Search Parts…", each option
  "FLT-OIL-5W30 · M-5W30-1 · Fleeto test engine oil 5W-30", plus `Create "FLT"`), then **Part
  Location** (appears once a part is picked; the part's active locations), Quantity (default 1,
  with the part's unit "qt"), Unit Cost (filled from the part: 8.50), Service Task (the line's),
  Note, "Subtotal 1.0 x $8.50/qt". The line then lists PARTS (1): number, description, QTY 2.00,
  UNIT COST $8.50, AMOUNT $17.00.
- Premium screens not visible on the trial: quantities on the parts list and part page, the
  adjustment dialog, Bulk Manage Parts ("Upgrade to Premium to get access to Bulk Manage Parts").

## What the API shows
- After saving open work order #104: the Part sub-line `{item_type: "Part", item_id: 9679469,
  part_location_detail_id: 214785457, quantity: 2.0, unit_cost: 8.5, item_name, direct_purchase:
  false}`; the stock row's **`quantity_allocated_to_work_orders` went from null to 2.0**;
  `inventory_journal_entries` stayed empty and `total_quantity` 0.0. So an open work order
  *allocates*; stock is taken out later (on completion: journal `adjustment_type: work_order`,
  with `work_order_id` and `work_order_part_line_item_id`).
- `InventoryJournalEntry` (schema): part_id, part_location_detail_id, **previous_quantity,
  current_quantity, adjustment_quantity**, inventory_adjustment_reason_id, **adjustment_type**
  (`initial`, `manual`, `work_order`, `purchase_order`, `bulk_update`, `transfer`,
  `inspection_submission`, `inspection_shortfall`), transfer_part_location_id, work_order_id,
  work_order_part_line_item_id, purchase_order_line_item_id, vendor_id, user_id, unit cost and
  inventory value in cents, comments_count. Create takes either `adjustment_quantity` or
  `current_quantity` (a count), plus reason, part and stock row (all required).
- `PartLocationDetail`: available_quantity, quantity_allocated_to_work_orders,
  quantity_on_order, reorder_point(+_enabled), reorder_quantity, max_quantity, track_inventory,
  average_unit_cost, inventory sets (FIFO/LIFO accounts only).

## Anti-patterns
- `previous_quantity` / `current_quantity` beside `available_quantity`: the stock stored three
  ways. Ours: the journal is the only truth; on hand is a rollup over it. Each entry keeps the
  `balance_after` it produced, written once (entries are never edited), for the history view.
- `track_inventory` switches and FIFO/LIFO inventory sets: dropped (one cost per part).
- Average unit cost recomputed per location: dropped; inventory value = on hand × the part's
  unit cost, and receiving a purchase order updates the unit cost to the last price paid (Q-10-3).
- An adjustment dialog that needs a reason from an account-editable list even for a count: ours
  defaults a count's reason to "Checked Inventory".

## What Vantage already does
- Stock as a rollup: `rollup: { relation: entries, op: sum, column: quantity }` on `part_stock`
  and on `part` (SurrealDB computes it; sortable and filterable; no stored copy).
- Allocation as a rollup over open work order items with `where: { consumed: false }`.
- Live updates: a technician's completion lowers the stock on every open parts list at once.
- One transaction per action (`atomic: true`): a completion that would take stock below zero
  writes nothing at all.
- Notifications: 07's `notification` table and `lib/notify.rhai`.

## Our design

### Tables
`inventory_reason`: name (required, unique, title), description, conventions. Seeded with
Fleetio's eleven (Used, Transferred, Stolen, Sold, Received, Miscellaneous, Lost, Found, Expired,
Checked Inventory, Broken) with keys `inventory_reason:used`, `:transferred`, `:checked`,
`:received`, … so actions name them without a lookup. Edited by the admin on the desktop.

`inventory_entry` (the journal; insert only):

| column | type | notes |
|---|---|---|
| stock | → part_stock, required | |
| part | → part, required | set from the stock by `normalise` |
| location | → part_location, required | set from the stock |
| occurred_at | timestamp, required | default now |
| kind | enum, required | `initial` Opening stock, `count` Stock count, `adjustment` Adjustment, `transfer` Transfer, `work_order` Work order, `purchase_order` Purchase order |
| quantity | float, required, ≠ 0 | signed: + in, − out; in the part's unit |
| balance_after | float | on hand at this stock row after the entry; written by `post_entry` |
| reason | → inventory_reason | required for `adjustment` |
| unit_cost | float EUR | the cost at the time (part's, the work order item's, the PO line's) |
| note | string | |
| transfer_location | → part_location | the other side of a transfer |
| work_order, work_order_item | → each | for `work_order` entries |
| purchase_order, purchase_order_line | → each | for `purchase_order` entries |
| created_by | → contact | session.contact_id |

Hooks: `inventory_entry` `validate` "Enter a quantity other than 0"; update and delete refused
for everyone but the desktop session: "Inventory history can't be changed; record a correction
instead". (Rule-level `deny` for update/delete on the API entity as well.)

Columns added to `part_stock` (and `part` for on_hand):

| column | type | notes |
|---|---|---|
| on_hand | rollup sum `quantity` over `entries` (inventory_entry by `stock`) | |
| allocated | rollup sum `quantity` over `wo_items` (work_order_item by `stock`) where `consumed: false` | parts on open work orders |
| available | expr | on_hand − allocated |
| needs_reorder | expr | active and reorder_point != NONE and on_hand <= reorder_point |
| suggested_order | expr | when needs_reorder: (max_quantity ?? reorder_point) − on_hand, else 0 |
| fleetio_available | float | Fleetio's available_quantity at the last import (import only) |

Changes to 06's `work_order_item`: `stock` (→ part_stock; the location a part comes from;
optional), `consumed` (bool, default false), `inventory_entry` (→ inventory_entry, the entry that
took it out). The `part` column (already named in 06) is now a real reference.

### One library: `lib/parts.rhai`
`post_entry(stock_id, quantity, kind, fields)`: reads the stock row (refuses "Fleeto Van Stock
no longer stocks FLT-OIL-5W30" when inactive, except for `work_order` returns); `before =
stock.on_hand`, `after = before + quantity`; **refuses when after < 0**: "Only 3 L of
FLT-OIL-5W30 at Fleeto Main Shop" (the one stock rule, Q-10-1); inserts the entry with part,
location, balance_after = after, created_by, occurred_at now, and `fields` (reason, note,
unit_cost, links); then, when the stock has a reorder point and `before > reorder_point >= after`
(it just crossed), calls `notify` for every `recipients_for_parts()` with kind `part_low_stock`,
title "FLT-OIL-5W30 is low at Fleeto Main Shop", message "5 L on hand, reorder point 5 L. Order
15 L to reach the max of 20 L.", link "/parts/<part id>", `part_stock` set. Returns the entry id.
Every stock change goes through it; nothing else inserts `inventory_entry` (except the import).

`lib/notify.rhai` gains `recipients_for_parts()`: contacts of active `app_user`s with role admin
or manager (no group limit). `notification` gains column `part_stock` (→ part_stock) and kind
`part_low_stock` ("Part low on stock"). The actor is skipped as for every kind (07).

### Actions (`kind: script`, `atomic: true`)
- `adjust_stock` (row action on `part_stock`, label "Adjust stock"; params mode `count` /
  `change` (default count), counted (count: ≥ 0), quantity (change: signed, ≠ 0), reason (change:
  required; count: default Checked Inventory), unit_cost (optional), note; `returns: { entry:
  string, on_hand: float }`): count → quantity = counted − on_hand, kind `count`; refuses "The
  count matches the stock (12 L); nothing to record". change → kind `adjustment`, refuses "Pick a
  reason". Then `post_entry`. Receiving parts without a purchase order is a change with reason
  Received.
- `transfer_stock` (row action on `part_stock`, label "Transfer"; params to_location, quantity >
  0, note; `returns: { from_entry, to_entry }`): refuses "Pick another location", "Fleeto Van
  Stock is archived"; the target stock row is created active when missing (key from the pair);
  two entries, kind `transfer`, reason Transferred, `transfer_location` set to the other side:
  −q here (through the negative-stock rule), +q there.
- 06's `save_work_order`: part items take `stock`; checks "Pick a part for the location" (stock
  without part), "Fleeto Van Stock doesn't stock FLT-OIL-5W30" (stock.part ≠ part), "FLT-OIL-5W30
  is archived" (new items only); defaults unit_cost = part.unit_cost and description = "<number>
  <description>". Saving only allocates (the rollup); no entry is written. A part item without a
  stock row is a direct purchase: it costs money and moves no stock (Fleetio's
  `direct_purchase`).
- 06's `complete_work_order`, new step after the work order is set completed: for each item with
  a stock and `consumed: false`: `post_entry(stock, −quantity, "work_order", { reason: used,
  unit_cost, work_order, work_order_item, note: "Work order #104" })`, then the item gets
  `consumed: true` and `inventory_entry`. Not enough stock refuses the whole completion: "Only 1 L
  of FLT-OIL-5W30 at Fleeto Main Shop. Count the stock or take it from another location."
- 06's "delete the service entry of a completed work order" (puts it back to open): for each
  consumed item, `post_entry(stock, +quantity, "work_order", { reason: found, note: "Returned:
  work order #104 reopened", … })`, `consumed: false`. Deleting an open work order needs nothing
  (its allocation disappears with its items).

### Who (add to `datasource/fleeto.yaml`)
| table | admin | manager | technician | driver |
|---|---|---|---|---|
| inventory_reason | all | read | read | none |
| inventory_entry | read, insert (through actions); no update / delete | same | same | none |
| work_order_item.stock / consumed | as 06 | as 06 | as 06 | none |

`adjust_stock` and `transfer_stock`: admin, manager, technician (Fleetio's Technician manages
parts). The rule refuses a driver's insert: "Your role (driver) can't change stock".

### Import (`import_inventory`, migration row "Inventory history")
- `table/fleetio_inventory_entry.yaml` (list `inventory_journal_entries`, `updated_after`).
- Each → `inventory_entry:f<id>`: stock = the `part_stock` whose `fleetio_id` is
  part_location_detail_id (the stock row import stores it); kind: initial → initial, manual →
  adjustment (count when the reason is Checked Inventory), bulk_update → count, transfer →
  transfer (transfer_location `part_location:f<transfer_part_location_id>`), work_order →
  work_order (work_order `work_order:f<work_order_id>`, work_order_item
  `work_order_item:f<work_order_part_line_item_id>`, which also gets consumed true and the entry),
  purchase_order → purchase_order (`purchase_order_line:f<id>`), inspection_* → adjustment;
  quantity = adjustment_quantity and balance_after = current_quantity, both × the unit factor
  (`parts-and-locations.md`); reason `inventory_reason:f<id>` (Fleetio's names matched to the
  seeded rows first); unit_cost from cents ÷ factor; occurred_at = created_at; created_by empty
  (Fleetio users can't be mapped). Imported entries skip the negative-stock rule and alerts.
- **Opening balance**: after parts and journal, each touched stock row gets
  `inventory_entry:fb<detail id>` (kind initial, note "Opening stock from Fleetio") with quantity =
  fleetio_available − the sum of its other entries, so on hand equals Fleetio's; written again on
  every import (upsert), removed when the difference is 0. Accounts without inventory tracking
  (like the trial: available null) get no opening entries.
- Open work order Part sub-lines (06's import) get `stock` from part_location_detail_id and
  consumed false, so allocations match Fleetio's quantity_allocated_to_work_orders; completed ones
  get consumed true.
- Order: part settings, parts, work orders (06), inventory history, purchase orders.

### Screens (web)
- Part page **Locations** card: on hand, allocated, available, reorder point, max, a "Low" chip
  when needs_reorder; row actions **Adjust** (dialog: "Count" | "Add / remove" tabs; count shows
  "On hand 12 L → counted [ ] → difference −2"; reason picker; note) and **Transfer** (to
  location, quantity, note; shows both new balances).
- Part page tab **Inventory history**: date, location, kind chip, reason, quantity (+ green / −
  red), balance after, work order / PO link, note, by.
- Parts list tab **Low stock**: stock rows with needs_reorder: part, location, on hand, reorder
  point, max, suggested order, vendor's last PO; toolbar "Create purchase order" from the selected
  rows (`purchase-orders.md`).
- Work order form "Add part": part picker shows "12 L at Main Shop, 2 L at Van Stock"; location
  picker shows available per location; a warning (not a refusal) when the quantity is above what
  is available.
- Bell: `part_low_stock` notifications (07's inbox).
- Desktop: Parts → Inventory History (binder over `inventory_entry`), Low Stock; Settings →
  Inventory Reasons.

## Scenario
`tests/scenarios/parts.yaml` (fixture `parts`), scenario `parts`: a stock count, an adjustment
with a reason, the crossing of the reorder point (one notification to the admin, none to the
acting manager, none on a further decrease), a transfer between locations, a work order that
allocates on save and takes stock out on completion; what-ifs: below zero refused, not enough
stock at completion, a count that changes nothing, a location that doesn't stock the part. The
rollups (`on_hand`, `allocated`) are computed by the test runner (as 06's subtotals); the
SurrealDB exprs `available` / `needs_reorder` are restated by the scenario's `db:` callback (as
06's totals) and checked live once with `run_data_script`. Who may
adjust: `access_test_run`.

## Decisions during build (chunk 10, 2026-12-15)
- Built as specced: `inventory_reason` (seeded in `tests/schema.surql` with fixed keys),
  `inventory_entry` (insert only), `part_stock` roll-ups `on_hand` / `allocated` and expressions
  `available`, `needs_reorder`, `suggested_order`; `post_entry()` in `lib/parts.rhai` is the one
  writer; `adjust_stock`, `transfer_stock`; 06's `save_work_order` (part + stock on part items,
  defaults from the part, archived refused on new items), `complete_work_order` (books out before
  the work order is marked completed, so a shortfall writes nothing) and `delete_service_entry`
  (books back in: "Returned: work order #N reopened"). Desktop: Stock (Adjust stock, Transfer
  dialogs), Inventory History, Settings → Inventory Reasons; the desktop work order form gained a
  catalogue part, its location and quantity.
- `post_entry` sums the stock row's entries itself (not the roll-up), so the balance is right
  inside the action's transaction.
- The journal is server-owned: `table/inventory_entry.yaml` has its own rule (on `kind`) refusing
  every direct insert, update and delete, admins included; the stock actions, the work order
  actions and the import are its exceptions. `part` / `location` are filled in `before_insert`.
- Low-stock recipients: a technician's action can't read `app_user`, so
  `recipients_for_parts(contacts)` reads `contact.user_role` (an expression over `app_user`).
  The fixture `tests/fixtures/parts.json` states `user_role` (scenario tests don't compute
  expressions). FEEDBACK.md.
- Scenario fixes: each what-if moved to the step after the state it needs (a what-if replaces the
  step that names it): count-unchanged / below-zero on the "3 L spilled" step,
  not-enough-at-completion on the completion step; the `db:` restatement is repeated (YAML anchor)
  on each step that reads `available` / `needs_reorder` (callbacks last one step).
- Imported live: `inventory_journal_entries` is empty on the trial, so no journal and no opening
  balances; `opening_balances()` writes `inventory_entry:fb<detail id>` when Fleetio reports an
  `available_quantity`.
