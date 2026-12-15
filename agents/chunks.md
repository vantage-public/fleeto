# Chunks

Fleetio is closed SaaS: no source and no database. Survey sources: the sidebar and settings menu
snapshots in `refs/`, Fleetio's REST API through `./scripts/fleetio` (trial account, sample data
switched on), and the public OpenAPI schema (developer.fleetio.com, version 2025-05-05).

Sizes are estimates of what we write after what Vantage already gives (sign-in, binder pages,
forms, filters, access rules): screens = web screens (each also gets plain desktop admin pages),
tables = SurrealDB tables, lines = YAML/Rhai (tables, actions, hooks, api, import) + web frontend
(React/TS). Every chunk includes its own import from Fleetio: an entry on the migration page plus
the endpoints listed in its `features.md`.

| # | chunk | status | features | depends on | size (screens / tables / lines yaml+rhai, web) | PR |
|---|---|---|---|---|---|---|
| 01 | vehicles (list, profile, groups, statuses, types, meter history; sign-in at minimum; migration page and "Pull from Fleetio") | not started | 0/27 | | 6 / 9 / 1,700 + 2,300 | |
| 02 | contacts, users and vehicle assignments (operators, technicians, basic roles) | specced | 0/18 (17 specced, 1 postponed) | 01 | 4 / 4 / 900 + 1,400 | |
| 03 | vendors and places | specced | 0/12 (11 specced, 1 postponed) | 01 | 4 / 2 / 500 + 900 | |
| 04 | fuel, charging and expenses (fuel types, expense types, cost per mile) | specced | 0/18 (18 specced; charging import postponed inside one row) | 01, 03 | 5 / 5 / 1,100 + 1,600 | |
| 05 | issues, faults and recalls (priorities, assignees, comments, labels) | specced | 0/20 (16 specced, 4 postponed) | 01, 02 | 5 / 9 / 1,300 + 1,900 | |
| 06 | service: work orders, service history, service tasks (VMRS codes, labor and parts lines, totals) | specced | 0/23 (23 specced) | 01-03, 05 | 6 / 14 / 2,200 + 3,000 | |
| 07 | service reminders and service programs (time/meter intervals, due soon, overdue, snooze), and the `notification` table | specced | 0/20 (19 specced, 1 postponed) | 01, 06 | 5 / 5 / 1,300 + 1,600 | |
| 08 | renewals: vehicle renewal reminders and contact renewal reminders, their types | specced | 0/12 (12 specced; one `renewal` + one `renewal_type` table) | 01, 02, 04 | 3 / 2 / 600 + 900 | |
| 09 | inspections: forms builder, submissions, item failures, schedules | specced | 0/20 (19 specced, 1 postponed) | 01, 02, 05, 07 | 6 / 5 / 1,800 + 2,800 | |
| 10 | parts and inventory: parts, locations, stock, adjustments, purchase orders | specced | 0/23 (23 specced; Premium features specced from Fleetio's API schema) | 03, 06, 07 | 6 / 10 (`part_category`, `part_manufacturer`, `part_location`, `part`, `part_stock`, `inventory_reason`, `inventory_entry`, `purchase_order`, `purchase_order_line`; 06's `work_order_item` gains `stock`) / 2,000 + 2,600 | |
| 11 | documents and photos on any record | specced | 0/11 (11 specced; one `attachment` table, files in the database) | 01-10 | 2 / 1 (+ `file_scratch`) / 700 + 1,100 | |
| 12 | dashboard (role-aware home: fleet overview, technician "My work", driver "My vehicles") and the import cut-over check | specced | 0/14 (13 specced, 1 postponed) | 01-09 (10-11 optional) | 3 / 0 (2 query tables: `fleet_status_count`, `group_cost_month`; `import_run.full`) / 500 + 1,000 | |
| 13 | standard reports: ten summaries (operating costs, cost trend, expenses by type, fuel, utilisation, service history, service by vehicle, reminder compliance, issues, inspections), one `run_report` action, CSV export and print; Export CSV on list screens | specced | 0/21 (18 specced, 3 postponed) | 01-09, 12 (shared query-table rule) | 2 / 0 (10 `report_*` query tables + `vehicle_cost_month` args) / 1,100 + 1,800 | |

Chunk 13's reports (specced 2026-12-15, user away, defaults in its questions.md): R1 Operating
costs, R2 Cost trend (total / per km by month), R3 Expenses by type, R4 Fuel summary, R5
Utilisation, R6 Service history, R7 Service by vehicle, R8 Service reminder compliance, R9
Issues summary, R10 Inspections summary and failures. All admin and manager only, read through
`run_report`; the other 29 Fleetio reports postponed (list-type ones become Export CSV on list
screens). Notifications delivery moved out of 13 (postponed, no channel chosen).

Added 2026-12-15 by the user's choice: chunk 13 (reports); global search goes in 01's web shell;
the `notification` table (channel-neutral) is built in 07 with the first reminders that need it.

Total: about 53 web screens, 64 tables, 15,000 lines YAML/Rhai and 21,000 lines web.

Order: 01 is what the user asked to see first. Then by dependency and daily use: people (who
drives, who repairs) before anything that names them; vendors before fuel and service; fuel and
issues are what drivers log daily; service and reminders are the fleet manager's core loop;
renewals and inspections next; parts after work orders (they consume parts); documents cut across
every record, so they come once the records exist; the dashboard last, over all areas.

Comments (Fleetio's comment thread on any record) are built once in 05 as a shared `comment`
table and reused by later chunks. Labels likewise (05).

## Around the request

Fleetio platform and neighbouring features, not in any chunk. The user picks from this list;
the recommendation is "leave it out" unless marked otherwise.

- **Standard Reports** (/reports): cost, fuel economy, service history, utilisation reports.
  Likely core to a fleet manager's monthly work; recommend asking which reports they use and
  adding them as a chunk after 12.
- **Global search** ("Search Fleetio" across vehicles, contacts, entries): core to daily use;
  recommend a simple cross-area search in the web header (small).
- **Notifications and emails**: reminder due/overdue emails, issue assignment, watchers
  (/notifications/settings, `watchers` endpoints). Reminders (07, 08) lose much of their value
  without a "due soon" email; recommend a small outbox workflow after 08.
- Roles editor and Record Sets (/roles, /record_sets): Fleetio's fine-grained role builder and
  group-scoped access. Chunk 02 ships fixed roles (admin, manager, technician, driver); a role
  editor or per-group restriction is extra.
- User administration beyond the desktop (/contacts/users, invites, Security password rules,
  SAML connectors, Login & Password, User Profile).
- ROI Overview (/dashboard/roi).
- Fleet Map and telematics (/map, vehicle location entries, GPS meter entries, Geotab faults):
  decided not built now; tables keep a `source` column so a provider can plug in later.
- Get Started onboarding (0/6 goals), Take a Tour, Fleetio Academy, Help & Support, Sample Data
  toggle.
- Integrations marketplace and directory, Integration Links, Webhooks, External Connections,
  Fleetio MCP (our own `api/` can offer MCP), External Vehicle IDs.
- Advanced Analytics, Custom Dashboards, Custom Widgets, Saved Views / My Saved Views, Saved
  Reports.
- Custom Records (/co, custom objects) and Field Management (custom fields on standard
  records). Imported `custom_fields` values could be kept as a JSON column; say if wanted.
- Tools / equipment (/equipment, tool service entries, tool reminders; 403 on the trial plan).
- Tires and tire readings (/tire_readings, `tires` endpoint; 403 on the trial plan, an add-on).
- Warranties (/warranties, `vehicles/{id}/warranties`).
- Replacement Analysis (/vehicles/replacement_analysis; uses estimated life and resale fields we
  import in 01).
- Vehicle financials: acquisitions, purchase details, loans/leases (`acquisitions`,
  `purchase_details`).
- Bulk Manage Parts (/multiple/part_updates).
- Merge two records (contacts, vendors) and "View Record History" on every record (Vantage's
  `log_changes:` audit log could give one shared history; found in 02 and 03).
- Vendor shop network: Find Shops, Network Status / Invite, Rating (03).
- Watchers on vehicles and vendors (Watch / Unwatch); notifications reach a vehicle's current
  operator through the assignment instead (02).
- Geofence alert policies on places (needs telematics location entries) (03).
- Fuel cards: Fuel Card flag, Alerts, Capacity Exception Volume, Location Exception Distance on
  fuel entries (a fuel-card integration can write fuel entries with its own `source`) (04).
- Fleetio's AI "Auto-assign" issue priority and the Automations builder ("Create a work order
  when an issue is created") (05). Vantage can run a model from a workflow if wanted.
- Recall feeds by VIN (Fleetio uses the US NHTSA database; EU has no VIN feed) (05).
- Auto Integrate repair orders and the AI "Assessment" card on work orders (06).
- Notification preferences and watch lists, comment / @mention / status-change / "created"
  notices, daily and weekly summary emails (Overdue Issues Summary, Vehicle Summary), the
  inbox's Archived folder; the email and SMS channels themselves plug into 07's
  `send_notification` (07).
- Reminder forecasting from usage per day (07, postponed Q-07-3).
- User invitations by email, Language per user, Login Count, user statuses Invited / Dormant (02).
- Motor pool reservations (`motor_pool_reservations`), accidents (`accidents`), linked vehicles
  (trailers, `vehicles/{id}/linked_vehicles`).
- AI Service Advisor, Appearance & Theme, Billing & Subscriptions, Export Account Data,
  Sandboxes, Manage API Keys (Vantage machine tokens cover this), Fleetio "Buy Now".
- Settings pages that only tune behaviour we can fix as defaults: Inspection Settings,
  Maintenance Settings, Service Reminder Settings, Expense Settings, Fuel & Energy Settings,
  General Settings (units, currency, time zone). Each chunk will ask which settings matter.

## Fleetio API notes

- Base `https://secure.fleetio.com/api/v1/<resource>`, headers `Authorization: Token <key>`,
  `Account-Token`, `X-Api-Version: 2025-05-05`. Rate limit 50 requests/minute per key (shown on
  the API key page); the wrapper spaces requests and waits on 429. 503s happen; retry.
- Paging: cursor. Response `{records, next_cursor, estimated_remaining_count, filtered_by,
  sorted_by}`; pass `start_cursor`, `per_page` (max 100). `estimated_remaining_count` is capped
  at 500, so counts from `./scripts/fleetio count` are approximate (often +1 over the real
  number: vehicles reported 21, listing gives 20) and "501" means "500 or more".
- Filters: `filter[<field>][eq|gt|lt]=…`, e.g. `filter[vehicle_id][eq]=…`,
  `filter[updated_at][gt]=…` (incremental imports). Sort: `sort[<field>]=asc|desc`.
- Ids: integers (Fleetio-wide, e.g. vehicle 6031766). Each imported row keeps `fleetio_id` so a
  re-import updates instead of duplicating; references resolve through it.
- Field naming: snake_case; references as `<thing>_id` plus a denormalised `<thing>_name`
  (`group_name`, `vehicle_status_name`, `vehicle_status_color`), sometimes an embedded summary
  object (`vehicle: {id,name,…}`, `meter_entry: {…}`, `contact: {…}`). Timestamps ISO-8601 with
  offset; some dates plain `YYYY-MM-DD` (meter entry `date`).
- Money is mixed: `*_cents` integers on fuel entries (`total_amount_cents`), expense entries,
  vehicles (`estimated_resale_price_cents`, `purchase_price_cents`), parts (`unit_cost_cents`),
  purchase orders, charging (`price_per_kwh_cents`); but decimal amounts on service entries and
  work orders (`total_amount`, `labor_subtotal`, `parts_subtotal`, `tax_1`, `discount`). No
  currency per record except `currency` on reminder occurrences; account currency comes from
  General Settings.
- Units: per-vehicle `system_of_measurement` (imperial/metric), `primary_meter_unit` (mi/km/hr),
  `fuel_volume_units`; fuel entries carry every unit variant (`us_gallons`, `liters`, `mpg_us`,
  `lp100k`, …). We store one canonical unit plus the vehicle's preference.
- `custom_fields`: an object on most records (empty in the sample); definitions at
  `custom_fields`.
- Nested children come inline: `service_entry_line_items`, `work_order_line_items`,
  `labor_time_entries`, `comments`, `documents`, `images`, `labels`, `issues`. Separate child
  endpoints exist too (`work_orders/{id}/work_order_line_items`).
- `is_sample: true` marks Fleetio's demo rows; real accounts have none.
- Meter entries have `type` (`GpsMeterEntry` with `gps_provider: geotab` in the sample), `void`,
  `auto_voided_at`; faults have `source: geotab` and `fault_rule_id`: telematics data arrives as
  ordinary rows we can import with `source`.
- Not in the public API (404): `recalls`, `service_programs` (only `service_program_line_item`
  inside a reminder), `charging_entries` on the trial account (the schema has it; probably needs
  an EV-enabled account), documents/images index (only per-record arrays and `uploads/policies`),
  tire readings, inspection item failures (inside submitted forms), users list (only `users/me`).
- 403 on the trial plan: `purchase_orders`, `equipment`, `tires`.
- `inspection_forms` answers on `/api/v2/` too (count 0); `submitted_inspection_forms` on v1
  only.

Sample account counts (approximate, see paging): vehicles 20, groups 10, vehicle_statuses ~6,
vehicle_types ~26, fuel_types ~12, meter_entries 500+, vehicle_assignments 0, contacts ~47,
vendors 15, places 0, fuel_entries ~240, charging_entries n/a (404), expense_entries ~41,
expense_entry_types ~18, issues 11, issue_priorities ~6, faults ~6, comments ~6, labels 0,
service_entries ~95, work_orders ~95, work_order_statuses ~4, service_tasks ~400,
service_reminders ~100, vehicle_renewal_reminders ~21, vehicle_renewal_types ~5,
contact_renewal_reminders ~81, contact_renewal_types ~3, inspection_forms 0,
submitted_inspection_forms 0, inspection_schedules 0, parts 0, part_categories ~8,
part_manufacturers 0, part_locations 0, inventory_journal_entries 0, purchase_orders n/a (403),
images 0.
