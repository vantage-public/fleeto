# 01 Vehicles: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Sign in to the web app (stock Vantage sign-in, one admin account) | /users/sign_in | users/me | app_user | not yet | | minimum only; roles come in 02 |
| Vehicle list: name, image, year/make/model, VIN, status, type, group, current meter, operator | /vehicles | vehicles | vehicle | not yet | | 20 in sample; operator column fills in 02 |
| Vehicle list filters: status, type, group, ownership, archived; search by name/VIN/plate | /vehicles | vehicles/search, vehicles/archived | vehicle | not yet | | |
| Vehicle list saved tabs (All, Assigned, Unassigned, Archived) | /vehicles | vehicles | vehicle | not yet | | Fleetio "saved views"; we offer fixed tabs |
| Add / edit vehicle: details (name, VIN, plate, year, make, model, trim, colour, registration state/month, ownership) | /vehicles/new, /vehicles/:id/edit | vehicles/{id} | vehicle | not yet | | |
| VIN decode on add (fills year/make/model) | /vehicles/new | none (Fleetio-internal) | vehicle | not yet | | needs an outside VIN service; ask |
| Vehicle lifecycle: in-service date and meter, estimated service life (months, meter), resale price, out-of-service date and meter | /vehicles/:id/edit | vehicles/{id} | vehicle | not yet | | estimated_resale_price_cents |
| Vehicle specifications (dimensions, weight, engine, transmission, wheels, fuel capacity) | /vehicles/:id/specs | vehicles/{id} (`specs`) | vehicle_spec | not yet | | empty in sample |
| Vehicle settings: system of measurement, primary/secondary meter unit, fuel volume units | /vehicles/:id/edit | vehicles/{id} | vehicle | not yet | | |
| Vehicle profile overview: details, status, current meter, open issues/reminders counts, cost summary | /vehicles/:id | vehicles/{id} | vehicle | not yet | | counts link to later chunks |
| Vehicle profile tabs shell (meter history now; fuel, service, issues, inspections, reminders, renewals, assignments, expenses, documents added by later chunks) | /vehicles/:id | vehicles/{id}/… | (relations) | not yet | | |
| Vehicle photo (default image) | /vehicles/:id | vehicles/{id} (`default_image_url_small`) | vehicle.image | not yet | | full photos in 11 |
| Archive / restore a vehicle | /vehicles/:id | vehicles/{id}/archive, /restore | vehicle.archived_at | not yet | | |
| Change vehicle status with history | /vehicles/:id | vehicle_status_changes | vehicle_status_change | not yet | | |
| Vehicle statuses settings (name, colour, default) | /vehicles/statuses | vehicle_statuses | vehicle_status | not yet | | ~6 in sample |
| Vehicle types settings | /vehicles/types | vehicle_types | vehicle_type | not yet | | ~26 in sample |
| Groups and subgroups (tree, ancestry path) | /groups | groups | vehicle_group | not yet | | 10 in sample; also used by contacts |
| Fuel types settings (needed by the vehicle form) | /account/fuel_types | fuel_types | fuel_type | not yet | | ~12; reused in 04 |
| Labels on vehicles | /labels | labels | label | not yet | | 0 in sample; shared table, see 05 |
| Meter history list (all vehicles): date, vehicle, value, primary/secondary, source, void | /meter_entries | meter_entries | meter_entry | not yet | | 500+ in sample, mostly GpsMeterEntry (geotab) |
| Add meter entry; vehicle's current meter updates | /meter_entries/new | meter_entries | meter_entry, vehicle | not yet | | |
| Meter entry checks: lower than previous reading warns / voids; void an entry | /meter_entries | meter_entries/{id} | meter_entry | not yet | | rules to ask: Fleetio auto-voids outliers |
| Usage per day (primary/secondary) computed from meter history | /vehicles/:id | vehicles (`primary_meter_usage_per_day`) | vehicle (computed) | not yet | | |
| Meter history tab on vehicle profile | /vehicles/:id/meter_entries | vehicles/{id}/meter_entries | meter_entry | not yet | | |
| Migration page skeleton: one row per area, counts in Fleetio vs here, run, last run, errors | (ours) | all list endpoints | import_run, import_map | not yet | | ours; each later chunk adds its area |
| Import vehicles, groups, statuses, types, fuel types, meter entries from Fleetio | (ours) | vehicles, groups, vehicle_statuses, vehicle_types, fuel_types, meter_entries | import_map (fleetio_id per row) | not yet | | incremental by `filter[updated_at][gt]` |
| "Pull from Fleetio" on one vehicle (refresh it and its meter history) | (ours) /vehicles/:id | vehicles/{id}, vehicles/{id}/meter_entries | vehicle, meter_entry | not yet | | later chunks add their per-vehicle pulls |
