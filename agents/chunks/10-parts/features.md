# 10 Parts and inventory: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

The sample account has no parts, locations or stock, and purchase orders answer 403 (plan). The
analyst needs the user to add a part and a location in the original, and to say whether they
use purchase orders.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Parts list: number, description, category, manufacturer, unit cost, quantity on hand, locations, photo | /parts | parts | part | not yet | | 0 in sample |
| Add / edit part: number, description, category, manufacturer and its part number, UPC, unit cost, measurement unit, notes | /parts/new | parts/{id} | part | not yet | | `unit_cost_cents` |
| Archive / restore a part | /parts/:id | parts/{id}/archive, /restore, parts/archived | part.archived_at | not yet | | |
| Part categories settings | /part_categories | part_categories | part_category | not yet | | ~8 in sample |
| Part manufacturers settings | /part_manufacturers | part_manufacturers | part_manufacturer | not yet | | 0 in sample |
| Measurement units settings | /measurement_units | none found | measurement_unit | not yet | | |
| Part locations (warehouses, shops) | /part_locations | part_locations | part_location | not yet | | 0 in sample |
| Stock per location: on hand, reorder point, max, aisle/row/bin | /parts/:id | part_location_details, part_location_details/{id}/inventory_sets | part_stock | not yet | | part_location_details 404 at list level |
| Inventory adjustments with reason (count, damage, transfer between locations) | /parts/:id | inventory_journal_entries, inventory_adjustment_reasons | inventory_entry, inventory_reason | not yet | | 0 in sample |
| Parts used on a work order reduce stock | /work_orders/:id | inventory_journal_entries | inventory_entry | not yet | | depends on 06 |
| Average unit cost and inventory value | /parts | parts (`average_unit_cost_cents`, `total_inventory_value_cents`) | part (computed) | not yet | | |
| Low stock list (below reorder point) | /parts | | (query table) | not yet | | |
| Purchase order list: number, vendor, status, location, total, dates | /purchase_orders | purchase_orders (403 on trial) | purchase_order | not yet | | |
| Create / edit PO: vendor, ship-to location, line items (part, qty, unit cost), discount, tax, shipping | /purchase_orders/new | purchase_orders, purchase_orders/{number}/purchase_order_line_items | purchase_order, purchase_order_line | not yet | | cents |
| PO workflow: draft, submit for approval, approve / reject, purchase, undo, close | /purchase_orders/:id | purchase_orders/{number}/submit_for_approval, /approve, /reject, /purchase, /undo_purchase, /close | purchase_order | not yet | | who may approve (roles, 02) |
| Receive a PO (fully or partly) into stock | /purchase_orders/:id | purchase_orders (receive) | inventory_entry | not yet | | |
| Vendor's parts and POs tabs | /vendors/:id | | part, purchase_order | not yet | | |
| Print / PDF a PO | /purchase_orders/:id | none | | not yet | | ask |
| Import parts, categories, manufacturers, locations, stock | (ours) | parts, parts/archived, part_categories, part_manufacturers, part_locations, part_location_details | part, part_category, part_manufacturer, part_location, part_stock | not yet | | |
| Import inventory history | (ours) | inventory_journal_entries | inventory_entry | not yet | | |
| Import purchase orders with lines | (ours) | purchase_orders, purchase_orders/{number}/purchase_order_line_items | purchase_order, purchase_order_line | not yet | | 403 on trial; test on their real plan |
