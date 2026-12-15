# 01 Vehicles: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Sign in to the web app (stock Vantage sign-in, one admin account) | /users/sign_in | users/me | app_user | built |  | web sign-in with demo buttons from /config/settings.json (dev only) |
| Vehicle list: name, image, year/make/model, VIN, status, type, group, current meter, operator | /vehicles | vehicles | vehicle | built |  | web list: initials mark instead of photo, status dot, meter; operator column in 02 |
| Vehicle list filters: status, type, group, ownership, archived; search by name/VIN/plate | /vehicles | vehicles/search, vehicles/archived | vehicle | partly |  | web quick filters status/type/group, search name/VIN/plate, Archived tab; ownership filter on desktop only |
| Vehicle list saved tabs (All, Assigned, Unassigned, Archived) | /vehicles | vehicles | vehicle | partly |  | All and Archived built; Assigned/Unassigned need assignments (02) |
| Add / edit vehicle: details (name, VIN, plate, year, make, model, trim, colour, registration state/month, ownership) | /vehicles/new, /vehicles/:id/edit | vehicles/{id} | vehicle | partly |  | desktop form done; registration month not stored (not in the note's table) |
| VIN decode on add (fills year/make/model) | /vehicles/new | none (Fleetio-internal) | vehicle | not yet | | needs an outside VIN service; ask |
| Vehicle lifecycle: in-service date and meter, estimated service life (months, meter), resale price, out-of-service date and meter | /vehicles/:id/edit | vehicles/{id} | vehicle | built |  | estimated_resale_price_cents |
| Vehicle specifications (dimensions, weight, engine, transmission, wheels, fuel capacity) | /vehicles/:id/specs | vehicles/{id} (`specs`) | vehicle_spec | not yet | | empty in sample |
| Vehicle settings: system of measurement, primary/secondary meter unit, fuel volume units | /vehicles/:id/edit | vehicles/{id} | vehicle | built |  | units fixed metric (README decision): only meter_unit and secondary_meter_unit |
| Vehicle profile overview: details, status, current meter, open issues/reminders counts, cost summary | /vehicles/:id | vehicles/{id} | vehicle | partly |  | web header, details, meter, lifecycle; issue/reminder counts and costs come with their chunks |
| Vehicle profile tabs shell (meter history now; fuel, service, issues, inspections, reminders, renewals, assignments, expenses, documents added by later chunks) | /vehicles/:id | vehicles/{id}/… | (relations) | built |  | web tabs Overview and Meter History; later chunks add theirs |
| Vehicle photo (default image) | /vehicles/:id | vehicles/{id} (`default_image_url_small`) | vehicle.image | partly |  | full photos in 11; image_url imported; shown on the web profile in the follow-up |
| Archive / restore a vehicle | /vehicles/:id | vehicles/{id}/archive, /restore | vehicle.archived_at | built |  | row actions Archive / Restore on the Vehicle List |
| Change vehicle status with history | /vehicles/:id | vehicle_status_changes | vehicle_status_change | partly |  | status editable; no status-change history table yet |
| Vehicle statuses settings (name, colour, default) | /vehicles/statuses | vehicle_statuses | vehicle_status | built |  | ~6 in sample |
| Vehicle types settings | /vehicles/types | vehicle_types | vehicle_type | built |  | ~26 in sample |
| Groups and subgroups (tree, ancestry path) | /groups | groups | vehicle_group | built | groups.yaml | 10 in sample; also used by contacts |
| Fuel types settings (needed by the vehicle form) | /account/fuel_types | fuel_types | fuel_type | built |  | ~12; reused in 04 |
| Labels on vehicles | /labels | labels | label | not yet | | 0 in sample; shared table, see 05 |
| Meter history list (all vehicles): date, vehicle, value, primary/secondary, source, void | /meter_entries | meter_entries | meter_entry | built |  | web Meter History with source and void filters |
| Add meter entry; vehicle's current meter updates | /meter_entries/new | meter_entries | meter_entry, vehicle | built | meter.yaml | current meter is computed from history (see note, Decisions during build) |
| Meter entry checks: lower than previous reading warns / voids; void an entry | /meter_entries | meter_entries/{id} | meter_entry | built | meter.yaml | rules to ask: Fleetio auto-voids outliers; lower/backdated-higher refused unless void |
| Usage per day (primary/secondary) computed from meter history | /vehicles/:id | vehicles (`primary_meter_usage_per_day`) | vehicle (computed) | not yet | | |
| Meter history tab on vehicle profile | /vehicles/:id/meter_entries | vehicles/{id}/meter_entries | meter_entry | built |  | with Add meter entry |
| Migration page skeleton: one row per area, counts in Fleetio vs here, run, last run, errors | (ours) | all list endpoints | import_run, import_map | built | fleetio-import.yaml | ours; each later chunk adds its area; page `migration`, health from `import_area_status` |
| Import vehicles, groups, statuses, types, fuel types, meter entries from Fleetio | (ours) | vehicles, groups, vehicle_statuses, vehicle_types, fuel_types, meter_entries | import_map (fleetio_id per row) | built | fleetio-import.yaml | incremental by `filter[updated_at][gt]`; import_all run for real, re-run without duplicates |
| "Pull from Fleetio" on one vehicle (refresh it and its meter history) | (ours) /vehicles/:id | vehicles/{id}, vehicles/{id}/meter_entries | vehicle, meter_entry | built |  | later chunks add their per-vehicle pulls |
