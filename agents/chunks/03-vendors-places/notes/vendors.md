# Vendors

Covers "Vendor list", "Vendor filters", "Add / edit vendor", "Vendor location on a map",
"Vendor profile", "Archive / restore a vendor" and "Import vendors". Studied 2026-12-15; test
vendor 15248078 "Fleeto Test Garage" created in the trial account.

## What the user sees
- **/vendors**: title "Vendors", buttons "Find Shops" (Fleetio's shop network) and "Add Vendor".
  Tabs All, Charging, Fuel, Service, Vehicle, Archived, "Add Tab" (saved views). Quick filter
  Classification (Charging, Fuel, Service, Vehicle), Filters drawer, Save View, search.
  Columns: Name ("Sample" tag), Full Address ("4340 Fulton Industrial Blvd SW Atlanta, GA 30336,
  US"), Phone, Website, Contact Name, Contact Email, Labels, Rating, Archived At, Watchers. Row
  menu: View, Edit, Merge, Archive.
- **/vendors/new** form: Details: Name *, Phone, Website, Labels; Address *, Address Line 2, City
  *, State/Province/Region *, Zip/Postal Code *, Country * (select); Notes. Contact Person:
  Contact Name, Phone ("Contact person's direct line or mobile number"), Email. Classification
  checkboxes with help: Charging "allows vendor to be listed on Charging Entries", Fuel "…on Fuel
  Entries", Service "…on Service Entries and Work Orders", Vehicle "…on Vehicle Acquisitions".
  Buttons Cancel, Save & Add Another, Save Vendor. Saving with only a name: toast "Vendor could
  not be created", "can't be blank" under Address, City, State/Province/Region, Zip, Country.
- **/vendors/:id**: header name, Watch/Unwatch, Edit, Edit Labels. Tabs Overview plus one per
  classification (a fuel vendor has "Fuel Entries"). Details card: Network Status "Invite",
  Phone, Website, Contact Name, Contact Phone, Contact Email, Notes, Fuel/Service/Vehicle/Charging
  Vendor Yes/No; All Fields. Location card: a Google map with a pin, "Columbia, SC", full
  address. Footer "Created by Fleeto Admin a few seconds ago". Comments and documents on the side
  (Inbox / Archived tabs).

## What the API shows
- `vendors`: id, name, phone, website, street_address(_line_2), city, region, postal_code,
  country ("US", "LV": ISO alpha-2), latitude, longitude, contact_name, contact_email,
  contact_phone, notes, external_id, fuel, service, vehicle, parts (bools; no `charging` in the
  API, `parts` not on the form), archived_at, labels, custom_fields, created_at, updated_at.
- The test vendor typed with an address only came back with latitude 56.955…, longitude 24.118…:
  Fleetio geocodes the address on save (Google).
- `vendors/archived` lists archived ones (empty in the sample).

## Anti-patterns
- A full postal address required for every vendor: an online parts shop or a mobile mechanic
  has none. Ours requires only the name; the map shows when coordinates exist.
- Geocoding through an outside service on save: ours stores coordinates typed or imported, and
  the web form has "Pick on map" (click the map to set the pin). No geocoding service, no key.
- `parts` in the API but not on the form, `charging` on the form but not in the API: ours has all
  five classifications as plain columns.

## What Vantage already does
- Desktop binder over `vendor` with search and filters; later chunks add relation tabs (fuel
  entries 04, service entries and work orders 06, parts and purchase orders 10).
- Archive confirm dialog, live updates.

## Our design
Table `vendor`:

| column | type | notes |
|---|---|---|
| name | string, required | title column |
| phone, website, notes | string | |
| street_address, street_address_2, city, region, postal_code | string | |
| country | string | ISO alpha-2, a country-name picker on forms |
| latitude, longitude | float, optional | both or neither |
| contact_name, contact_phone, contact_email | string | |
| is_fuel, is_service, is_vehicle, is_charging, is_parts | bool, default false | classifications; pickers in later chunks list only vendors with the matching flag and no `archived_at` |
| full_address | expr | street, line 2, city, region, postal code, country joined, for lists |
| archived_at | datetime | |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

Labels (Fleetio's Edit Labels) wait for the shared `label` table in 05; Rating, Watchers, Network
Status, Find Shops and Merge are left out (see questions and chunks.md "Around the request").

Hook (`validate`, `lib/geo.rhai` shared with `place`):
- name not blank: "Enter the vendor's name".
- latitude in −90…90, longitude in −180…180, both or neither: "Latitude must be between −90 and
  90" / "Longitude must be between −180 and 180" / "Enter both latitude and longitude, or
  neither".
- archived vendor read-only (as contact): "This vendor is archived. Restore it to make changes."
- `before_delete`: only archived ("Archive the vendor before deleting it"); later chunks add
  "has fuel entries / service entries" refusals.

Actions: `archive_vendor`, `restore_vendor` (row actions; manager and admin; confirm "Archive
<name>? It stays in history but can't be picked on new entries.").

Import (`import_vendors`, area `vendors`): `table/fleetio_vendor.yaml` (cmd, read-only, param
`archived` switching to `vendors/archived`, condition `updated_after`). Upsert `vendor:f<id>`;
fuel/service/vehicle/parts → `is_*`; `is_charging` false; archived rows keep Fleetio's
`archived_at` (or the run time when empty). Labels dropped until 05. No dependencies; runs before
04's fuel entries. Migration screen row: "Vendors".

Web: **Vendors** list (tabs All, Fuel, Service, Vehicle, Charging, Parts, Archived; search;
columns Name, Full address, Phone, Website, Contact name, Contact email; "Add Vendor" for manager,
admin and technician), **vendor form** (Fleetio's sections and help texts; address not required;
"Pick on map" sets latitude/longitude), **vendor profile** (Details card, Location card with an
OpenStreetMap map when coordinates exist, otherwise the address only; tabs added by later
chunks; ⋯ Archive / Restore). Map: Leaflet with OpenStreetMap tiles (question Q-03-1).

## Scenario
`tests/scenarios/vendor_place.yaml`, scenario `vendor`: create with name only, coordinate checks,
archived read-only, delete only when archived. List tabs and filters are reads.

## Decisions during build (chunk 03, 2026-12-15)
- Shared checks in `lib/geo.rhai` (coordinates, radius, archived read-only, blank names) for
  `vendor` and `place` hooks and the `save_vendor` / `save_place` actions.
- A re-import may refresh an archived vendor or contact (a new `fleetio_synced_at`); any other
  edit of an archived row is refused.
- Fleetio's `vendors/archived` and `contacts/archived` are read whole on every import (short
  lists; incremental filters only on the active lists). Archived vendors keep Fleetio's
  `archived_at`, or the run time when it is empty.
- Web: Leaflet 1.9.4 with OpenStreetMap tiles (the only outside service), a pin as a circle
  marker (no image assets), the place geofence as a circle, Fleetio polygons (JSON text in
  `place.polygon`) drawn read-only. "Pick on map" = click the map in the vendor and place forms.
- Who: admin and manager edit and archive vendors and write places; technicians add vendors
  (`save_vendor` without `id`); drivers read. Enforced by the role rule, checked by access tests.
- Places have no web delete yet (desktop binder delete, admin/manager).
- Global search (top bar) now finds vehicles, then contacts (name/email) and vendors
  (name/city/contact), five each.

