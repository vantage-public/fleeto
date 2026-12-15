# 01 Vehicles: prototype round (design)

The first working version of chunk 01. Features are listed in `../features.md`; this note fixes
the names and choices for every chunk to follow. The user is away: anything this note doesn't
settle, decide in the spirit of `agents/README.md` "Decisions" and write the decision here.

## What Vantage already does
- Admin screens: a `binder` page per table on the desktop (add, edit, delete, search, filters,
  relation tabs). Nothing to build beyond the YAML.
- Sign-in: `session:` in `application.yaml` with an identity table and the stock sign-in action;
  the web app signs in through the API's `sign_in`. Roles come in chunk 02.
- Live updates: SurrealDB live queries; lists on the desktop and on the web refresh themselves.
- The API for the web and later mobile apps: one `api/fleeto.yaml` (WebSocket), entities and
  actions whitelisted.

## Conventions (all chunks)
- Datasource `fleeto` (SurrealDB). Schema in `tests/schema.surql`, `SCHEMAFULL`, one statement
  per line, `IF NOT EXISTS`. No database events or ASSERT rules: rules are Vantage hooks.
- Units are fixed metric, money fixed EUR, no settings: distances in km (`float`), volumes in
  litres, money as `float` EUR with the table's money formatting. Imports convert: mi → km
  ×1.609344, US gal → L ×3.785411784, `*_cents` → /100. Hour meters stay hours.
- Imported rows keep `fleetio_id` (int, unique index) and get the record key `f<fleetio_id>`
  (`vehicle:f6031766`), so links between imported rows are known before the target is loaded and
  a re-import updates instead of duplicating. Rows created in Fleeto get generated keys and no
  `fleetio_id`. Every imported table has `fleetio_synced_at` (datetime).
- Every table that can receive data from outside has `source` (string): `fleeto` (typed here),
  `fleetio` (imported), or `telematics:<provider>` later. This is the telematics plug-in point:
  a provider import writes rows with its own `source`, nothing else changes.
- Timestamps `created_at` / `updated_at` set by hooks, not by the database.
- No custom fields; Fleetio's `custom_fields`, `labels` (for now), `is_sample`, counts and
  `*_name` denormalised copies are not stored.

## Tables (chunk 01)
| table | fields (beyond id, fleetio_id, fleetio_synced_at, source, created_at, updated_at) |
|---|---|
| `vehicle_group` | name, parent → vehicle_group, path (text "Florida / Tampa", computed on save) |
| `vehicle_status` | name, color (one of the app's status colours), is_default |
| `vehicle_type` | name |
| `fuel_type` | name |
| `vehicle` | name, vin, license_plate, year, make, model, trim, color, registration_state, ownership (owned/leased/rented/customer), status → vehicle_status, vehicle_type → vehicle_type, group → vehicle_group, fuel_type → fuel_type, meter_unit (km/hr), current_meter (float), current_meter_date, secondary_meter_unit (hr or none), secondary_meter, in_service_date, in_service_meter, out_of_service_date, out_of_service_meter, estimated_service_months, estimated_replacement_meter, estimated_resale_price (EUR), image_url, archived_at |
| `meter_entry` | vehicle → vehicle, date, value (km or hr), is_secondary (bool), void (bool), note |
| `import_run` | area, scope (`all` or a vehicle id), started_at, finished_at, status (running/ok/partial/failed), fetched, created, updated, failed, message |
| `import_error` | run → import_run, area, fleetio_id, message (one row per record that failed) |
| `app_user` | email (unique), name, password_hash, role (text; admin only in 01, roles in 02) |

Saving a `meter_entry` that is not void and is the latest for its vehicle updates the
vehicle's `current_meter` / `current_meter_date` (hook). A reading lower than the vehicle's
latest one is refused unless `void` (Fleetio auto-voids; we refuse with a clear message).

## Import from Fleetio
- `datasource/fleetio.yaml` (`cmd`, `scripts/fleetio list|get|count`) with read-only tables
  `fleetio_vehicle`, `fleetio_vehicle_group`, `fleetio_vehicle_status`, `fleetio_vehicle_type`,
  `fleetio_fuel_type`, `fleetio_meter_entry` (conditions: `vehicle_id`, `updated_after`). These
  are the only things that call Fleetio. Fleeto works with them removed.
- One action per area, `import_<area>` (`kind: script`), shared code in `lib/fleetio_import.rhai`:
  open an `import_run`, read the fleetio table (incremental: `updated_after` = the area's last
  `ok` run's `started_at`, unless "full"), upsert by key `f<id>`, convert units, write
  `import_error` per failed record, close the run with counts. Parents before children: the
  vehicle import runs groups, statuses, types and fuel types first when they are empty.
- `import_all`: every area of chunk 01 in order. Later chunks append their areas.
- `pull_vehicle` (row action on `vehicle`, also on the web profile): refresh that vehicle and
  its meter entries, scope = the vehicle.
- Migration screen (`migration`): one row per area: Fleetio count (fetched on demand by a
  "Check Fleetio" button, not on page open: the API allows 50 requests a minute), rows here,
  last run, its status and counts, failures with their messages (the import health report),
  buttons "Import" / "Import all" / "Full re-import".

## Desktop (admin)
Binder pages for every table above, menu grouped like Fleetio: Vehicles (Vehicle List, Meter
History), Settings (Groups, Vehicle Statuses, Vehicle Types, Fuel Types, Users), Migration
(Import from Fleetio, Import runs). The migration actions are reachable from the desktop too.

## API and web
- `api/fleeto.yaml`, WebSocket, session sign-in against `app_user`; entities for every table
  above except `app_user` (no `password_hash` anywhere), actions `import_*`, `pull_vehicle`.
- `web/fleeto/`: React + Vite + shadcn/ui, Professional and compact. Shell like Fleetio's: a
  left sidebar with the same sections in the same order (only built ones enabled; the others
  absent, not greyed), a top bar with global search (vehicles for now; each chunk adds its
  area) and the user menu. Fleeto's own name and a simple mark, no Fleetio logo or wording.
- Screens: Sign in; Vehicle List (thumbnail, name, year make model, VIN/plate, status dot with
  its colour, type, group, current meter with unit, quick filters by status/type/group,
  search, tabs All / Archived; keyboard: ↑↓ moves, Enter opens, `/` focuses search); Vehicle
  profile (header with photo, name, status, meter; Overview card with details and lifecycle;
  Meter History tab with "Add meter entry"; "Pull from Fleetio" button); Meter History (all
  vehicles); Migration (as above, admin only). Phone width: the list becomes cards, the
  profile stacks.

## Decisions during build
- 2026-12-15: the vehicle's `current_meter`, `current_meter_date` and `secondary_meter` are
  computed columns (the latest non-void reading in `meter_entry`), not copies a hook writes.
  Same result as "the hook updates the vehicle", with no stale copy to repair after an edit,
  a void or a delete. The `meter_entry` hook only checks: a reading lower than an earlier one,
  or higher than a later one, is refused unless `void`. Imported Fleetio readings are taken as
  Fleetio recorded them (no check), since Fleetio already auto-voided its outliers.
- 2026-12-15: "Check Fleetio" keeps each area's count as an `import_run` with `scope: count`,
  so the Migration page reads Fleetio's count, its time and the last import from one table.
  Above 500, Fleetio's count is its own estimate.
- 2026-12-15: Fleetio's `vehicles/archived` endpoint refuses the `updated_at` filter, so the
  archived list is read whole on every vehicle import (it is short).
- 2026-12-15: roles are the native `session.role` (copied from `app_user.role`: admin,
  manager, technician, driver; new people default to driver). Chunk 01 declares them only;
  their rules come in chunk 02. Demo accounts per role are seeded by `tests/seed.surql`
  (`docs/demo-accounts.md`), with one shared demo password.
- 2026-12-15: Fleetio's registration month, VIN decode, specs, labels, usage per day and
  status-change history are not built in this round (`features.md`).
- 2026-12-15 (API/web): `api/fleeto.yaml` serves every entity read-only; all writes are
  actions that check the role in their body: `import_*`, `import_all`, `import_area`,
  `check_fleetio` admin only, `pull_vehicle` admin or manager, `add_meter_entry` (row action on
  `vehicles`) any signed-in person. The API lists only the actions the web app calls
  (`sign_in`, `sign_out`, `import_all`, `import_area`, `check_fleetio`; row actions
  `pull_vehicle`, `add_meter_entry`). No `app_user`, `session` or `fleetio_*` entity.
- 2026-12-15 (API/web): search over name, VIN and plate is one computed column
  `vehicle.search_text` (lower case) filtered with `like`; the Archived tab filters the
  computed `vehicle.is_archived`. Both keep filtering on the server.
- 2026-12-15 (API/web): the vehicle photo is not shown. Fleetio's `image_url` points at
  Fleetio's servers and the copy must not load anything from Fleetio at run time; a vehicle
  shows its initials until photos come in chunk 11 (documents and photos).
- 2026-12-15 (API/web): `sign_in` returns the person's own name, email and role with the
  token, for the user menu; the web app keeps them with the token in localStorage.
- 2026-12-15 (API/web): `add_meter_entry` touches the vehicle's `updated_at` after inserting,
  so the computed current meter reaches open lists and profiles live.
- 2026-12-15 (API/web): demo buttons on the sign-in page come from the environment's
  `/config/settings.json` (`demo: [...]`), which is git-ignored locally and absent in
  production; demo accounts exist only through the dev seed (`docs/demo-accounts.md`).
- 2026-12-15 (API/web): Settings lists (groups, statuses, types, fuel types) are read-only on
  the web; the admin edits them on the desktop. Migration is shown to admins only, and the
  server refuses its actions for anyone else.
