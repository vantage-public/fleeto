# 10 Parts and inventory: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our SurrealDB table.

The trial is Fleetio's Professional plan: inventory quantities, adjustments, Bulk Manage Parts
and Purchase Orders are Premium (screens show "Upgrade to Premium", `purchase_orders` answers
403). Those rows are specced from Fleetio's API schema 2025-05-05. Test records: agents/README.md.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Parts list: number, description, category, manufacturer, unit cost, quantity on hand, locations, photo | /parts | parts | part | built | | parts-and-locations.md |
| Add / edit part: number, description, category, manufacturer and its part number, UPC, unit cost, measurement unit, notes | /parts/new | parts/{id} | part, part_stock | built | parts.yaml#parts (save_part, duplicate-number) | parts-and-locations.md |
| Archive / restore a part | /parts/:id | parts/{id}/archive, /restore, parts/archived | part.archived_at | built | | parts-and-locations.md |
| Part categories settings | /part_categories | part_categories | part_category | built | | parts-and-locations.md |
| Part manufacturers settings | /part_manufacturers | part_manufacturers | part_manufacturer | built | | parts-and-locations.md |
| Measurement units settings | /measurement_units | measurement_units | part.unit (fixed metric enum) | built | | Q-10-7 |
| Part locations (warehouses, shops) | /part_locations | part_locations | part_location | built | | parts-and-locations.md |
| Stock per location: on hand, reorder point, max, aisle/row/bin | /parts/:id Locations | parts/{id} `part_locations` (no list endpoint) | part_stock | built | parts.yaml#parts | parts-and-locations.md, inventory.md |
| Inventory adjustments with reason (count, damage, transfer between locations) | Premium | inventory_journal_entries, inventory_adjustment_reasons | inventory_entry, inventory_reason | built | parts.yaml#parts (count, change, transfer) | inventory.md |
| Parts used on a work order reduce stock | /work_orders/:id Add Part | work_order_sub_line_items (Part, part_location_detail_id), journal `work_order` | work_order_item.stock / consumed, inventory_entry | built | parts.yaml#parts (allocate, complete) | inventory.md, Q-10-2 |
| Average unit cost and inventory value | Premium | parts.average_unit_cost_cents | part.inventory_value | built | | Q-10-3 |
| Low stock list (below reorder point) | Premium | | part_stock.needs_reorder | partly | | inventory.md |
| Reorder point notification (ours) | | | notification `part_low_stock` | built | parts.yaml#parts (crossing) | inventory.md, Q-10-8 |
| Purchase order list: number, vendor, status, location, total, dates | /purchase_orders | purchase_orders (403 on trial) | purchase_order | built | | purchase-orders.md |
| Create / edit PO: vendor, ship-to location, line items (part, qty, unit cost), discount, tax, shipping | Premium | purchase_orders, …/purchase_order_line_items | purchase_order, purchase_order_line | built | parts.yaml#purchase-order | purchase-orders.md |
| PO workflow: draft, ordered, partly received, received, closed, cancelled | Premium | submit_for_approval, approve, reject, purchase, undo_purchase, close | purchase_order.status | built | parts.yaml#purchase-order | Q-10-4 (no approval step) |
| Receive a PO (fully or partly) into stock | Premium | (not in the API; journal `purchase_order`) | inventory_entry | built | parts.yaml#purchase-order | purchase-orders.md |
| Vendor's parts and POs tabs | /vendors/:id | | part, purchase_order | partly | | purchase-orders.md |
| Print / PDF a PO | Premium | none | | built | | Q-10-6 print stylesheet |
| Bulk Manage Parts | /multiple/part_updates (Premium) | | | postponed | | Q-10-10: not built, desktop binder |
| Import parts, categories, manufacturers, locations, stock | (ours) | parts, parts/archived, parts/{id}, part_categories, part_manufacturers, part_locations, measurement_units | part, part_category, part_manufacturer, part_location, part_stock | built | | parts-and-locations.md |
| Import inventory history | (ours) | inventory_journal_entries | inventory_entry (+ opening balance) | partly | | inventory.md |
| Import purchase orders with lines (see below) | (ours) | purchase_orders, …/purchase_order_line_items | purchase_order, purchase_order_line | partly | | 403 on trial; Q-10-5 |

Partly / postponed (2026-12-15): Low stock has no "vendor's last PO" column and no search or
category filters on the location tabs; the vendor page has a Purchase orders card but no Parts
tab; no comments on part and PO pages; Bulk Manage Parts not built (Q-10-10: the desktop binder
edits many parts); inventory history and purchase order imports are written but untested on real
data (the trial has neither, Q-10-5).
