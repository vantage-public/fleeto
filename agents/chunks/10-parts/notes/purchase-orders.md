# Purchase orders: draft, ordered, received into stock

Covers "Purchase order list", "Create / edit PO", "PO workflow", "Receive a PO (fully or
partly) into stock", "Vendor's parts and POs tabs", "Print / PDF a PO" and "Import purchase
orders with lines". Studied 2026-12-15: /purchase_orders (Premium: the page shows its tabs and
columns over an "Upgrade to Premium" panel; the API answers 403), Fleetio's public API reference
(Purchase Orders section, "Purchase Order Lifecycle" guide) and OpenAPI schema 2025-05-05
(`PurchaseOrder`, `PurchaseOrderState`, `PurchaseOrderLineItem`). No PO could be created on the
trial, so this spec is from the list screen and the API docs only.

## What the user sees
- **/purchase_orders**: tabs **All, Draft, Pending Approval, Rejected, Approved, Purchased, More**
  (Received Partial, Received, Closed behind More); quick filters Parts, Vendor, Part Locations;
  columns PO Number, Status, Part Location, Vendor, Parts, Description, Labels, Created By, Created
  On, Total, Watchers.

## What the API shows (docs and schema)
- States: `draft` (editable) → `submitted_for_approval` / `pending_approval` (not editable) →
  `approved` or `rejected` (editable again, resubmit) → `purchased` (`undo_purchase` goes back to
  approved) → `received_partial` → `received_full` → `closed` (only description and labels
  editable). Draft can be approved directly. Transitions are `PATCH
  /purchase_orders/:number/{submit_for_approval, approve, reject, purchase, undo_purchase,
  close}`; an impossible one answers 422. **Receiving is not in the API** ("receiving inventory
  is not supported"); receipts show up as inventory journal entries with
  `purchase_order_line_item_id` (`inventory.md`).
- `PurchaseOrder`: number, description, state, status_name / status_color (account-configured
  statuses), part_location_id (ship-to), vendor_id, discount_type, discount_cents, tax_1_* and
  tax_2_* (type, percentage, cents), shipping_cents, subtotal_cents, total_amount_cents, a
  timestamp and a user id per transition (submitted_for_approval_at/by, approved, rejected,
  purchased, received_partial, received_full, closed), created_by_id, labels, documents,
  comments, watchers, custom_fields.
- `PurchaseOrderLineItem` (`/purchase_orders/{number}/purchase_order_line_items`): part_id,
  part_number, quantity, **total_quantity_received**, unit_cost, subtotal.

## Anti-patterns
- An approval workflow (submit, approve, reject, undo purchase) with eight states and a user
  and time per transition: a single company with four fixed roles doesn't need it. Ours: three
  steps, **draft → ordered → received**, plus partly received, closed and cancelled. Ordering is
  the approval: only admins and managers may order (Q-10-4).
- Account-configurable PO statuses with colours (`purchase_order_status_id`) beside the state:
  two status fields. Ours: one status enum with fixed colours.
- Two tax lines: ours one discount and one tax as 06's work orders, plus shipping.
- Receiving outside the API: ours is one action every client calls.

## What Vantage already does
- List with status tabs, quick filters, search, the record page, live updates: binder and web
  screens. Totals: rollup of line amounts plus `expr:` columns with 06's formula.
- Print / PDF: the browser prints the PO page with a print stylesheet (as 06's work orders); no
  PDF engine (Q-10-6).
- Comments and documents: 05's `comment` and 11's `attachment` gain a `purchase_order` column.

## Our design

### Tables
`purchase_order`:

| column | type | notes |
|---|---|---|
| number | int, unique, required | shown "PO-12"; new = highest + 1 (imported numbers kept) |
| vendor | → vendor, required | vendors with `is_parts`, not archived |
| location | → part_location, required | ship-to: where the parts are booked in |
| status | enum, required, default `draft` | `draft` Draft (grey), `ordered` Ordered (blue), `partial` Partly received (amber), `received` Received (green), `closed` Closed (grey), `cancelled` Cancelled (red) |
| description | string | |
| reference | string | the vendor's order or invoice number |
| expected_at | date | |
| ordered_at, received_at, closed_at | timestamp | set by the actions |
| ordered_by, created_by | → contact | |
| discount_type, tax_type | enum `percent` / `fixed`, default percent | as 06 |
| discount_value, tax_value, shipping | float, default 0 | EUR or percent |
| subtotal | rollup sum `amount` over `lines` | |
| discount_amount, tax_amount, total | expr | 06's formula, then total = subtotal − discount_amount + tax_amount + shipping |
| title | expr | "PO-12 · Riga Auto Parts" |
| conventions | | fleetio_id, fleetio_synced_at, source, created_at, updated_at |

`purchase_order_line`:

| column | type | notes |
|---|---|---|
| purchase_order | → purchase_order, required | |
| part | → part, required | not archived on insert |
| quantity | float, required, > 0 | in the part's unit |
| unit_cost | float EUR, ≥ 0 | default the part's unit cost |
| amount | float | normalise: round(quantity × unit_cost, 2) |
| received_quantity | rollup sum `quantity` over `receipts` (inventory_entry by `purchase_order_line`) | |
| open_quantity | expr | quantity − received_quantity |
| position | int | |

Hooks: lines of a PO that is not a draft can't be changed: "PO-12 is ordered; only drafts can be
changed"; `purchase_order` validate: discount/tax ranges as 06, "Shipping can't be negative";
fields other than description, reference and expected_at are read-only once ordered.

### Actions (`kind: script`, `atomic: true`)
- `save_purchase_order` (new and edit draft; params id, vendor, location, description,
  reference, expected_at, discount_type/value, tax_type/value, shipping, lines: [{id?, part,
  quantity, unit_cost}]; `returns: { purchase_order: string, number: int }`): replaces the lines;
  refuses "Pick a parts vendor" (vendor without is_parts or archived), "FLT-OIL-5W30 is on this
  order twice", "Enter a quantity above 0", and the hook's "only drafts can be changed".
  "Create purchase order" from the Low stock tab calls it with one line per selected stock row
  (quantity = suggested_order, the row's location; rows of several locations → refused "Pick rows
  of one location").
- `order_purchase_order` (row action, label "Mark as ordered", confirm "Mark PO-12 as ordered
  with Riga Auto Parts?"): draft only ("PO-12 is already ordered"), at least one line ("Add at
  least one part"); status ordered, ordered_at, ordered_by. Admin and manager only.
- `receive_purchase_order` (row action, label "Receive"; params lines: [{part, quantity}] (a
  part is on a PO once, so the part names the line), omitted = everything still open; note;
  `returns: { status: string }`): refuses "Order PO-12
  before receiving it" (draft), "PO-12 is closed" (closed / cancelled / received), "Only 4 L of
  FLT-OIL-5W30 are still to receive" (above open_quantity), "Enter a quantity above 0"; for each
  line received: `post_entry(stock of (part, PO location) — created active when missing, +q,
  "purchase_order", { reason: received, unit_cost, purchase_order, purchase_order_line, note:
  "PO-12" })`; sets `part.unit_cost` = the line's unit cost (last price paid, Q-10-3); then
  status = `received` when every line's open quantity is 0 (received_at now), else `partial`.
- `close_purchase_order` (row action, partial only, confirm "Close PO-12? 4 L of FLT-OIL-5W30
  will not be received."): status closed, closed_at.
- `cancel_purchase_order` (row action, draft or ordered, confirm): status cancelled.
- `delete_purchase_order` (draft only, admin and manager).

### Who (add to `datasource/fleeto.yaml`)
| table | admin | manager | technician | driver |
|---|---|---|---|---|
| purchase_order, purchase_order_line | all | all | read; receive | none |

Technicians receive at the shop (`receive_purchase_order` checks role admin / manager /
technician); creating, ordering, closing and cancelling: admin and manager.

### Import (`import_purchase_orders`, migration row "Purchase orders")
`table/fleetio_purchase_order.yaml` (list `purchase_orders`, `updated_after`; lines from
`purchase_orders/{number}/purchase_order_line_items`, one call per PO) → `purchase_order:f<id>`:
number = digits of `number`; vendor `vendor:f<id>`; location `part_location:f<id>`; status:
draft / submitted_for_approval / pending_approval / rejected / approved → draft, purchased →
ordered, received_partial → partial, received_full → received, closed → closed; ordered_at =
purchased_at, received_at = received_full_at, closed_at; discount and tax as 06's import (tax_2
folded into a fixed tax); shipping = shipping_cents / 100. Lines → `purchase_order_line:f<id>`
(part, quantity and unit_cost converted by the part's unit factor). Received quantities come from
the inventory history import (journal entries with `purchase_order_line_item_id`); a line whose
`total_quantity_received` differs from what the journal gives gets an `import_error` "PO-12
FLT-OIL-5W30: Fleetio received 10, journal shows 6". When the account's plan refuses (403, as on
the trial) the run ends `ok` with the message "Purchase orders are not available on this Fleetio
plan" and imports nothing. Untested against real data (Q-10-5).

### Screens (web)
- **Purchase Orders** list: tabs All, Draft, Ordered, Partly received, Received, Closed,
  Cancelled with counts; quick filters vendor, location, part; search number, reference,
  description. Columns PO number, Status chip, Location, Vendor, Parts ("FLT-OIL-5W30 +1"),
  Description, Created by, Created, Expected, Total.
- **Purchase order** page: header "PO-12", status chip, buttons by status (Edit, Mark as ordered,
  Receive, Close, Cancel, ⋯ Print, Delete); details; lines (part, quantity, received, open, unit
  cost, amount); cost summary (subtotal, discount, tax, shipping, total); receipts (the inventory
  entries); documents, comments.
- **New / edit purchase order**: vendor, ship-to location, expected date, reference,
  description, lines with a part picker (unit cost filled from the part), live cost summary.
- **Receive** dialog: one row per open line with "Receiving" prefilled with the open quantity.
- Vendor page tabs **Parts** (parts on its POs) and **Purchase orders**; part page tab
  **Purchase orders**.
- Desktop: Parts → Purchase Orders (binder, actions).

## Scenario
`tests/scenarios/parts.yaml`, scenario `purchase-order` (fixture `parts`): a draft with two lines,
shipping and 21 % tax (130.00 + 27.30 + 5.00 = 162.30), ordered, received partly (status partial,
stock +6, the line's received quantity, unit cost updated), then the rest (status received);
what-ifs: receive a draft, receive more than ordered, change an ordered PO. Who may order or
receive: `access_test_run`.

## Decisions during build (chunk 10, 2026-12-15)
- Built: `purchase_order`, `purchase_order_line`, actions `save_purchase_order`,
  `order_purchase_order`, `receive_purchase_order`, `close_purchase_order`,
  `cancel_purchase_order`, `delete_purchase_order`; desktop Parts → Purchase Orders (new draft
  with its first line, Add line, order, receive everything, close, cancel, delete).
- Numbers: Fleeto's own purchase orders count up from 10001 (agents/README.md, as work orders and
  issues); the scenario expects 10001 and "Order PO-10001 before receiving it".
- Both tables have their own rule refusing every direct write; the actions and the import are
  the exceptions.
- Import `purchase_orders`: the trial answers 403; the run ends `ok` with "Purchase orders are not
  available on this Fleetio plan". Written from the API schema, untested on real orders (Q-10-5).
- Scenario fixes: receive-draft / edit-ordered / over-receive moved one step later (a what-if
  replaces its step); edit-ordered runs as the manager.
