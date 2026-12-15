# Parts catalogue, categories, manufacturers, units and part locations

Covers "Parts list", "Add / edit part", "Archive / restore a part", "Part categories settings",
"Part manufacturers settings", "Measurement units settings", "Part locations", the location half
of "Stock per location" (aisle / row / bin, reorder point, max) and their import. Quantities,
adjustments and stock use are in `inventory.md`; purchase orders in `purchase-orders.md`.
Studied 2026-12-15: /part_locations, /parts/new, /parts/9679469, /parts (tabs per location), the
API before (no parts, no locations) and after creating the test records (agents/README.md, Test
records), and Fleetio's OpenAPI schema 2025-05-05 (`PartLocationDetail`).

**The trial is Fleetio's Professional plan: inventory quantities, adjustments, Bulk Manage Parts
and Purchase Orders are Premium.** The part page shows no quantity, every stock row has
`track_inventory: false`, and `available_quantity` stays null. Quantities are specced from the
public API schema, not from the screens.

## What the user sees
- **/part_locations** (Settings → Parts & Inventory): tabs Active / Archived, search, columns
  Name, Description, ⋯ (edit, archive). "Add Part Location" is a dialog with **Name \*** and
  Description only (no address).
- **/parts**: tabs **All**, one tab per part location (Fleeto Main Shop, Fleeto Van Stock),
  Archived, "Add Tab"; quick filter Part Category; columns Part (photo + number), Description,
  Category, Manufacturer, Manufacturer Part Number, Measurement Unit, Aisle/Row/Bin (filled on a
  location tab: "A1 / 2 / 3"), Unit Cost. Premium adds quantity columns.
- **/parts/new** "New Part": Details: **Part Number \*** ("Internal part identifier. Must be
  unique per part."), Description, Photo (pick or drop), Document (pick or drop), Category,
  Manufacturer, "Manufacturer Part #" ("Manufacturer specific part number that can differentiate
  the part from an internal part number."), UPC, Unit Cost ($), Measurement Unit. **Locations**:
  "Activate for any location to set Aisle/Row/Bin information. Locations are managed in Part
  Settings"; a multi-picker of locations; each chosen location shows "Active" with Aisle, Row, Bin.
  No quantity on the form. Buttons Cancel, Save & Add Another, Save Part.
- **/parts/9679469**: header with photo, number, Category, Manufacturer, Mfr. Part Number, UPC,
  "Unit Cost $8.50 / qt"; tabs Overview, Work Order Activity; Details card; "Work Order Activity"
  ("This part is not used on any Work Orders"); **Locations** card with **Manage** (dialog
  "Manage Locations": "A location cannot be disabled if the part is used on any incomplete Work
  Orders in any status.") and per location Watch, Aisle / Row / Bin; comments, photos, documents.
- Part categories: Belts, Brakes, Electrical, Filters, Fluids, Miscellaneous, Suspension, Tires
  (seeded per account). Measurement units: Each (ea), Foot (ft), Gallon (gal), Inch (in), Pound
  (lb), Quart (qt), Set (set), Tube (tube). Manufacturers: none seeded.

## What the API shows
- `parts` (list): id, number, description, part_category_id, part_manufacturer_id,
  manufacturer_part_number, upc, measurement_unit_id, unit_cost_cents (850),
  average_unit_cost_cents (null), archived_at, images_count, documents_count, default_image_url
  (Fleetio's CDN), custom_fields. `parts/{id}` adds `total_quantity` (0.0), `inventory_item`,
  `unit_cost` (8.5), `images`, `documents`, `comments` and **`part_locations`**: one
  part-location detail per activated location {id 214785457, part_location_id, aisle "A1", row
  "2", bin "3", active, track_inventory, available_quantity, reorder_point_enabled,
  reorder_point, reorder_quantity, max_quantity, quantity_allocated_to_work_orders,
  quantity_on_order, *_lead_time_days, part_location_archived_at}.
- `part_location_details` as a list endpoint answers 404: the details come only embedded in
  `parts/{id}` (one call per part).
- `part_locations`: id, name, description, archived_at, metadata. `part_categories`: id, name,
  description, default, tire_category. `part_manufacturers`: empty. `measurement_units`: id,
  name, symbol. `inventory_adjustment_reasons`: Used, Transferred, Stolen, Sold, Received,
  Miscellaneous, Lost, Found, Expired, Checked Inventory, Broken.

## Anti-patterns
- A list endpoint for stock rows that answers 404; stock only inside each part: the import pays
  one call per part. Nothing to copy; ours has a plain `part_stock` table.
- `reorder_point_enabled` beside `reorder_point`: two fields for one fact. Ours: an empty
  reorder point means "no reorder alert".
- `track_inventory` per part and location: Fleeto always counts what is booked in and out; a
  part nobody counts simply has no stock rows (or stays at 0 and never alerts).
- Lead times, reorder quantity, FIFO/LIFO inventory sets: unused knobs; left out (questions).
- Measurement units as an editable settings list in US units: ours is a fixed metric list
  (decision: metric fixed).
- "Add Tab" saved views per location: ours has the location tabs from the data, no saved views.

## What Vantage already does
- Lists, tabs as filters, search, quick filters, record pages, live updates: binder pages on the
  desktop, web screens over the API; nothing to build beyond the YAML.
- Unique part number: a unique index in `tests/schema.surql` plus a `validate` hook with the
  message (a duplicate shows "Part number FLT-OIL-5W30 is already used").
- Photos and documents of a part: chunk 11's `attachment` table (`part` column); the part photo
  is `part.photo` like the vehicle's (an `expr:`: the part's attachment with `is_main`).
- Comments: 05's `comment` table gains a `part` column.

## Our design

### Tables
| table | columns (beyond conventions: fleetio_id, fleetio_synced_at, source, created_at, updated_at) |
|---|---|
| `part_category` | name (required, unique, title), description |
| `part_manufacturer` | name (required, unique, title) |
| `part_location` | name (required, unique, title), description, archived_at, `is_archived` (expr) |
| `part` | below |
| `part_stock` | below (one row per part and location: Fleetio's "part location detail") |

`part`:

| column | type | notes |
|---|---|---|
| number | string, required, unique, title, searchable | "FLT-OIL-5W30" |
| description | string, searchable | |
| category | → part_category | |
| manufacturer | → part_manufacturer | |
| manufacturer_part_number | string, searchable | "M-5W30-1" |
| upc | string | |
| unit | enum, required, default `each` | `each`, `set`, `pair`, `litre`, `metre`, `kg`, `tube`, `box`; labels Each (ea), Set, Pair, Litre (L), Metre (m), Kilogram (kg), Tube, Box. Quantities in this unit |
| unit_cost | float EUR, ≥ 0 | per unit; the default cost on work orders and purchase orders |
| notes | string | |
| photo | expr → attachment | chunk 11: the part's photo with `is_main`; shown in lists and the header |
| archived_at | timestamp | |
| is_archived | expr | archived_at != NONE |
| on_hand | rollup sum `quantity` over `inventory_entries` (has_many inventory_entry by `part`) | all locations; `inventory.md` |
| inventory_value | expr | on_hand × unit_cost |
| search_text | expr | number, description, manufacturer part number, lower case (01's pattern) |

`part_stock` (id from the pair: `part_stock:<part key>_<location key>`, so an import and a save
never make two rows for one part at one location):

| column | type | notes |
|---|---|---|
| part | → part, required | |
| location | → part_location, required | |
| aisle, row, bin | string | shown "A1 / 2 / 3" (expr `place_label`) |
| reorder_point | float, optional | empty = no reorder alert |
| max_quantity | float, optional | "Max" for the reorder suggestion |
| active | bool, default true | false = "disabled at this location" (Fleetio's Manage Locations) |
| on_hand, allocated, available, needs_reorder | rollups / exprs | `inventory.md` |
| title | expr | "FLT-OIL-5W30 @ Fleeto Main Shop" |

Hooks: `part` validate "Enter a part number", "Part number FLT-OIL-5W30 is already used", "The
unit cost can't be negative"; `part_stock` validate "Reorder point and max can't be negative",
"Max must be at least the reorder point"; deactivating a stock row that open work orders use
(allocated > 0) is refused "FLT-OIL-5W30 is on open work orders at Fleeto Main Shop", as Fleetio;
`part_location` archive refused while any active stock row there has on_hand ≠ 0 ("Move or count
out the 4 parts at Van Stock first"); deleting a part or location that has inventory entries is
refused ("Archive it instead: it has stock history").

### Actions (`kind: script`, writes `atomic: true`)
- `save_part` (new and edit; params id, number, description, category, manufacturer,
  manufacturer_part_number, upc, unit, unit_cost, notes, locations: list of {location, aisle,
  row, bin, reorder_point, max_quantity, active}; `returns: { part: string }`): upserts the part
  and one `part_stock` per location given (key from the pair); a location left out of the list
  is set `active: false` (never deleted: it may have history). Refusals as the hooks; "Fleeto Van
  Stock is archived". Changing `unit` on a part with inventory entries is refused ("FLT-OIL-5W30
  already has stock in litres; make a new part for another unit").
- `archive_part` / `restore_part` (row actions, confirm "Archive FLT-OIL-5W30? It stays on old
  work orders."): set / clear archived_at. Archived parts are left out of pickers.
- `save_part_location`, `archive_part_location`, `restore_part_location`: plain; on the web for
  admins and managers.
- Categories and manufacturers: desktop binders (admin), read-only lists on the web, picked in the
  part form; "Create 'Bosch'" in the manufacturer picker calls `add_part_manufacturer(name)`
  (returns the id; finds an existing one with the same name).

### Who (add to `datasource/fleeto.yaml`)
| table | admin | manager | technician | driver |
|---|---|---|---|---|
| part_category, part_manufacturer | all | all | read; insert manufacturer | none |
| part_location | all | all | read | none |
| part, part_stock | all | all | read, insert, update (no delete) | none |

Fleetio's Operator has no parts access, its Technician manages parts: so drivers see nothing of
chunk 10 (the web hides the Parts section for them). Limited managers are not limited on parts
(parts belong to the company, not a region; as contacts, vendors and places in 02).

### Import (`import_part_settings`, `import_parts`)
- `table/fleetio_part_category.yaml`, `fleetio_part_manufacturer.yaml`,
  `fleetio_part_location.yaml`, `fleetio_measurement_unit.yaml` (small lists, read whole),
  `fleetio_part.yaml` (list `parts` + `parts/archived` with `updated_after`; then `get parts/{id}`
  for `part_locations` and `images` — one call per part, as 09's submissions; the run says how many
  are left when rate-limited).
- `import_part_settings` (migration row "Part settings"): categories → `part_category:f<id>`
  (matched to an existing same-name row first), manufacturers → `part_manufacturer:f<id>`,
  locations → `part_location:f<id>` (name, description, archived_at).
- `import_parts` (migration row "Parts"; runs settings first when empty) → `part:f<id>`: number,
  description, category / manufacturer by key, manufacturer_part_number, upc, unit_cost =
  unit_cost_cents / 100, archived_at. **Unit mapping** (metric fixed): Each → each, Set → set,
  Tube → tube, Quart → litre (× 0.946353), Gallon → litre (× 3.785411784), Foot → metre (× 0.3048),
  Inch → metre (× 0.0254), Pound → kg (× 0.45359237), an account's own unit → each with an
  `import_error` "Unit 'Box of 12' kept as Each". Quantities (stock, journal, work order and
  purchase order lines) are multiplied by the factor and unit costs divided by it, so totals stay
  the same. Stock rows → `part_stock:<f part id>_<f location id>` (aisle, row, bin, active,
  reorder_point only when reorder_point_enabled, max_quantity). Quantities: `inventory.md`,
  "Import". Photos: chunk 11's import marks the part's main photo.
- `pull_vehicle` is not concerned. 06's work order import links Part sub-lines to `part:f<item_id>`
  and `part_stock` by `part_location_detail_id` (inventory.md).

### Screens (web)
- **Parts** list: tabs All, one per active location (on a location tab the Aisle/Row/Bin, On hand,
  Available and Reorder point columns are that location's), Low stock, Archived; quick filters
  category, manufacturer; search number / description / manufacturer number. Columns: photo,
  Part, Description, Category, Manufacturer, Mfr. part #, Unit, Unit cost, On hand (with unit),
  Value. Keyboard as 01.
- **Part** page: header (photo, number, category, manufacturer, mfr. part #, UPC, "€8.50 / L");
  Details card; **Locations** card (location, aisle / row / bin, on hand, allocated, available,
  reorder point, max; row actions Adjust, Transfer; "Manage locations"); tabs **Inventory
  history** (the journal, `inventory.md`), **Work orders** (lines that used it), **Purchase
  orders**; photos, documents, comments.
- **New / edit part**: Fleetio's form and help texts; the locations picker with aisle / row / bin,
  reorder point and max per location.
- Settings: **Part locations**, **Part categories**, **Part manufacturers** (lists; edit for admin
  and manager).
- Vendor page tab **Purchase orders** (`purchase-orders.md`).
- Desktop: Parts → Parts (binder, actions), Part Locations; Settings → Part Categories, Part
  Manufacturers.

## Scenario
Catalogue saves are plain CRUD plus three refusals; they are covered in
`tests/scenarios/parts.yaml`, scenario `parts`, first step (save_part with two locations; what-if
`duplicate-number`). Who sees parts: `access_test_run` (a driver reads no part; a technician adds
one but can't delete it).

## Decisions during build (chunk 10, 2026-12-15)
- Built: `part_category`, `part_manufacturer`, `part_location`, `part`, `part_stock` (schema in
  `tests/schema.surql`), `lib/parts.rhai`, actions `save_part`, `archive_part` / `restore_part`,
  `add_part_manufacturer`, `save_part_location`; desktop Parts → Parts, Stock, Part Locations;
  Settings → Part Categories, Part Manufacturers; role rule in `datasource/fleeto.yaml`
  (`parts_ref`, `parts`): drivers nothing, technicians add and edit parts and stock rows but
  never delete, categories / locations / reasons are the office's; parts aren't group-limited.
- Uniqueness (number, names) is checked in the hooks on insert and on a rename, plus a unique
  index (a hook's `record.id` isn't reliable on update).
- Import: areas `part_settings` (categories, manufacturers, locations; Fleetio's adjustment
  reasons matched onto the seeded `inventory_reason` rows by name) and `parts` (one `parts/{id}`
  call per part for the stock rows). One `table/fleetio_part_setting.yaml` reads the five small
  settings lists (`where("list", …)`) instead of five tables. `part.fleetio_unit_factor` keeps
  Fleetio's unit in ours (quart → 0.946353 L) so work order, journal and PO quantities convert
  the same way. Imported live: 8 categories, 0 manufacturers, 2 locations, 1 part (FLT-OIL-5W30,
  8.98 €/L) with 2 stock rows (A1 / 2 / 3); 06's work order #104 now links its part line
  (1.893 L from Fleeto Main Shop, allocated, not consumed).
- `contact.photo` is removed for technicians and drivers with the personal columns (contact files
  are the office's); vehicle, contact and part `photo` are expressions over the main attachment.
