# Fuel entries: history, add/edit, fuel economy, cost per km, vehicle tab, import

Covers "Fuel history list", "Fuel list filters", "Add / edit fuel entry", "Fuel economy computed",
"Cost per mile/km/hour", "Units per vehicle", "Fuel entry vehicle tab", "Flag out-of-range
entries", "Import fuel entries" and "Pull a vehicle's fuel entries". Studied 2026-12-15 in the
trial account: five test entries on BSA104TRNS (see `agents/README.md`, Test records), one edit,
and the API before and after.

## What the user sees
- **/fuel_entries** "Fuel History": button "Add Fuel Entry"; quick filters Date (default: the last
  30 days) and Vehicle; "Filters" drawer; "Group: None"; paging "1 - 50 of 53"; sorted by date,
  newest first. Columns: Vehicle ("Sample" tag), Date ("Tue, Dec 15, 2026 11:05pm"), Vendor,
  Meter Entry ("160 mi"), Usage ("96.0 miles"), Volume ("137.203 gallons"), Total ("$791.39" with
  "$5.77 / gallon" under it), Fuel Economy ("0.70 mpg (US)"), Cost per Meter ("$8.24 / mile"),
  Alerts, Capacity Exception Volume, Location Exception Distance (the last three come from fuel
  cards and telematics: empty without them).
- **/fuel_entries/new** "New Fuel Entry", one card "Details":
  - Vehicle * (picker); after picking, "Odometer * [mi]" with "Last updated: 4,140 mi (Today)" and
    a "Void" checkbox; Fuel Entry Date * (date and time, default now).
  - "Gallons (US) *" (e.g. 16.796), "Price/Gallon (US) $" (e.g. 3.989). No total field: the total
    is volume × price.
  - Fuel Type/Grade, Vendor Name (fuel vendors), Reference ("e.g. invoice number, transaction ID,
    etc.").
  - Flags: "Enable the options below to flag transactions for personal use, to ensure accurate
    metrics for partial fill-ups, or to reset usage after a missed entry." Checkboxes Personal,
    Partial fuel-up, Reset usage.
  - Photos and Documents (drop zones), Comments ("Add an optional comment").
  - Buttons Cancel, Save & Add Another, Save Fuel Entry.
- **/fuel_entries/:id** "Fuel Entry #234026033": Watch, Edit. Details: Vehicle, Date, Odometer,
  Vendor, Fuel Type, Fuel Card (Yes/No), Reference, Previous Entry (date, a link). Banners:
  "Partial Fuel-up. Fuel tank was not filled up to full.", "Usage Reset. Reset flag is set.
  Fleetio will start calculating usage again on the next fuel entry.", "This Fuel Entry was
  marked as Personal." Figures, each with a comparison line under it ("$0.77 (16.1%)",
  "6.00 (60.0%)"): Volume, Fuel Price (/ gallon), Total, Usage (miles), Fuel Economy (mpg),
  Cost (/ mile). A partial or reset entry shows "—" for economy and cost. Location card
  ("Location is unknown or not available"). Right side: comments, photos, documents.

## What the API shows
- `fuel_entries`: id, vehicle_id, date (timestamp with offset), fuel_type_id, vendor_id,
  reference, partial, reset, personal (true/false; null on Fleetio's sample rows), region,
  external_id, `us_gallons` / `uk_gallons` / `liters` (only the vehicle's unit is filled on
  sample rows; typed rows fill gallons and litres), price_per_volume_unit,
  `total_amount_cents` (null on the rows we typed: total = volume × price), the computed
  `usage_in_mi` / `usage_in_km` / `usage_in_hr`, `mpg_us`, `mpg_uk`, `lp100k`, `kpl`,
  `cost_per_mi` / `cost_per_km` / `cost_per_hr`, and an embedded `meter_entry` {id, value, date,
  void, meterable_type "FuelEntry"}: the odometer is a meter entry owned by the fuel entry.
- Test rows (BSA104TRNS, imperial; previous fuel entry at 160 mi, vehicle meter 4,140 mi):

  | # | meter | gal | $/gal | flags | usage | mpg | $/mi |
  |---|---|---|---|---|---|---|---|
  | T1 | 4,240 | 10 | 4 | | 4,080 | 408.0 | 0.01 |
  | T2 | 4,300 | 4 | 4 | partial | 60 | — | — |
  | T3 | 4,400 | 6 | 5 | | 100 | 16.0 | 0.288 |
  | T4 | 4,600 | 8 | 4 | reset | — | — | — |
  | T5 | 4,700 | 5 | 4 | personal | 100 | 20.0 | 0.20 |

  So: usage is the distance since the previous **fuel entry** (T1: from the fuel entry at 160 mi,
  not from the 4,140 mi meter reading). Economy is computed on a full fill-up only, over the
  distance since the previous full fill-up, with the litres of the partial fills in between
  added in: T3 = (4,400 − 4,240) / (4 + 6) = 16 mpg; cost per mile over the same window =
  ($16 + $30) / 160 = $0.2875. A reset entry has no usage and no economy and becomes the new
  starting point: T5 = 100 / 5 = 20 mpg. Personal does not change the economy.
- Editing T2's volume from 4 to 2 changed T3 to 20 mpg and $0.238/mi at once, while T3's
  `updated_at` stayed the same: Fleetio recomputes later entries (computed on read).
- The UI showed "Usage N/A" on T5 while the API says 100; the UI hides usage after a reset.
- Charging entries are separate (`charging.md`).

## Anti-patterns
- Every unit variant on every row (`us_gallons`, `uk_gallons`, `liters`, `mpg_us`, `mpg_uk`,
  `lp100k`, `kpl`, `cost_per_mi`, `cost_per_km`, `cost_per_hr`): the same value stored many
  times. Ours: litres, km and EUR only (decision: fixed metric), economy as L/100 km.
- No total on the form: a receipt shows the total, and the driver has to work out the price per
  unit. Ours takes any two of volume, price per litre and total and computes the third.
- The first entry after a gap gets an absurd economy (T1: 408 mpg, because the last fuel entry
  was 4,000 miles earlier). Ours: no economy when the previous full fill-up is more than
  2,000 km back (default, Q-04-3) — the driver should have ticked "Reset"; the entry shows
  "No economy: more than 2,000 km since the last full tank. Missed an entry?".
- The comparison lines ("$0.77 (16.1%)") don't say what they compare with (sometimes the previous
  entry, sometimes an average). Ours says it: "vs. vehicle average 8.4 L/100 km".

## What Vantage already does
- Desktop: a binder over `fuel_entry` (search, filters, relation tab on `vehicle` and
  `vendor`); its writes go through our actions (below).
- Live updates: the list and the vehicle tab refresh when someone adds an entry.
- Money and units on screen: column `unit:` (EUR) and precision in the table YAML.
- Photos on an entry: chunk 11 (documents on any record); `vantage-actions/references/files.md`
  is the mechanism (a `binary` column or a bucket, upload links). Nothing in 04.
- Comments on an entry: the shared `comment` table of chunk 05 (a nullable `fuel_entry`
  reference is added there); the web shows the thread on the entry page.

## Our design

### Table `fuel_entry`
| column | type | notes |
|---|---|---|
| vehicle | → vehicle, required | |
| date | timestamp, required | default now; title column |
| meter | float | odometer (km) or hours, in the vehicle's `meter_unit`; optional only when the vehicle has no meter |
| meter_void | bool, default false | Fleetio "Void": the reading is wrong; no usage or economy for this entry |
| volume | float, required, > 0 | litres |
| price_per_litre | float, EUR, 3 decimals | |
| total | float, EUR | |
| fuel_type | → fuel_type | defaults to the vehicle's fuel type |
| vendor | → vendor | picker: `is_fuel` and not archived |
| reference | string | |
| is_partial, is_reset, is_personal | bool, default false | the three flags |
| recorded_by | → contact | who typed it (session.contact_id on insert) |
| usage | float | computed by `recalc_fuel_economy`: distance (or hours) since the previous entry |
| economy | float | computed: L/100 km (L/h for hour-meter vehicles) |
| cost_per_usage | float, EUR | computed: EUR per km (per hour for hour meters); label "Cost per km" |
| economy_note | string | computed: why there is no economy ("Partial fill-up", "Usage reset", "Meter void", "First entry", "More than 2,000 km since the last full tank") |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

`meter_entry` (01) gains `fuel_entry` (→ fuel_entry, optional): the meter reading this entry
wrote. References: `vehicle.fuel_entries` and `vendor.fuel_entries` (has_many).

Stored computed values: Fleetio computes on read. A SurrealDB `expr:` can't walk back over
partial fills cleanly, and scenario tests don't compute `expr:`, so ours stores `usage`,
`economy`, `cost_per_usage`, `economy_note`, written only by `recalc_fuel_economy`, which every
write path calls (below). This is the "value stored twice" case on purpose; one function owns it.

### The rule (`lib/fuel.rhai`, `fn economy_chain(entries, unit)`)
Pure: takes one vehicle's entries (list of maps) and returns, per id, `usage`, `economy`,
`cost_per_usage`, `economy_note`. Order: `date` ascending, then `meter` ascending.
1. `usage` = this meter − the previous entry's meter, when neither is void, neither is empty,
   this entry is not `is_reset`, and there is a previous entry. Else empty.
2. `economy` and `cost_per_usage` only for an entry that is not partial, not reset, and whose
   meter is not void. Walk back from it, adding each earlier entry's `volume` and `total`,
   through partial fills and void-meter entries, until an entry that is a full fill-up (not
   partial, meter not void) or a reset: that one is the baseline (its own litres are not added).
   litres = this volume + the added volumes; cost = this total + the added totals;
   distance = this meter − baseline meter.
   - no baseline (first entry): empty, note "First entry";
   - distance ≤ 0: empty, note "Meter didn't advance";
   - distance > 2,000 km (km vehicles only): empty, note "More than 2,000 km since the last full
     tank";
   - else economy = litres / distance × 100 (km) or litres / distance (hr); cost_per_usage =
     cost / distance.
3. Personal entries count like any other.

### Hook (`table/fuel_entry.yaml`)
- `normalise`: stamps; flags default false; `source` default `fleeto`; of volume, price and
  total, when exactly two are set the third is computed (total = volume × price rounded to
  cents; price = total / volume rounded to 3 decimals); when all three are set and
  |volume × price − total| > 0.05: throw "Volume × price (€X) doesn't match the total (€Y).
  Leave one of them empty."
- `validate`: volume > 0: "Enter the litres"; total ≥ 0; meter ≥ 0; `is_partial` and `is_reset`
  may both be set (a reset partial is fine).
- `before_delete`: nothing (the delete action removes the meter entry).

### Actions
- `save_fuel_entry` (`kind: script`, `atomic: true`, label "Save fuel entry"; params: `id`
  (empty = new), vehicle, date, meter, meter_void, volume, price_per_litre, total, fuel_type,
  vendor, reference, is_partial, is_reset, is_personal, comment; `returns: { fuel_entry: string }`).
  Inserts or patches the row; writes or updates its `meter_entry` (value = meter, date = the
  date part, `void` = meter_void, note "Fuel entry", `fuel_entry` = the id) so 01's reading rule
  refuses a meter lower than an earlier reading ("The reading 9500 is lower than 10000 recorded
  on 2026-11-01…"); without a meter, deletes the meter entry if one exists. A `comment` adds a
  `comment` row (05). Then `recalc_fuel_economy` for the vehicle (and for the old vehicle when
  the vehicle changed). Refuses "Pick a vehicle" / "This vehicle is archived".
- `delete_fuel_entry` (row action on `fuel_entry`, `atomic: true`, confirm "Delete this fuel
  entry? Its meter reading goes too."): deletes its meter entry and the row, then recalculates
  the vehicle.
- `recalc_fuel_economy` (row action on `vehicle`, label "Recalculate fuel economy"; also called by
  the two above and by the import): reads the vehicle's entries, runs `economy_chain`, patches
  only rows whose values changed. Idempotent.
- Desktop: the `fuel_entry` binder is read-only (`deny` on the API entity is not enough: the
  binder's own Add/Edit/Delete are hidden) with toolbar "Add fuel entry" and row actions "Edit"
  and "Delete" calling the actions above. The web uses the same actions; API entity
  `fuel_entry` has `deny: { actions: [insert, update, delete] }`.

### Who may do what (role rules, checked with access tests, not scenarios)
admin, manager: everything. driver: add (any vehicle; their assigned vehicles first in the
picker), read all; edit or delete only their own entries (`recorded_by = session.contact_id`)
dated within the last 24 hours (refusal "You can only change your own entries from the last
24 hours"). technician: read only (Fleetio's Technician has no fuel access; reading helps work
orders).

### Import (`import_fuel_entries`, area `fuel_entries`)
`table/fleetio_fuel_entry.yaml` (cmd, read-only, conditions `vehicle_id`, `updated_after`).
Upsert `fuel_entry:f<id>`: vehicle `vehicle:f<vehicle_id>`, vendor `vendor:f<vendor_id>`,
fuel_type `fuel_type:f<fuel_type_id>`; volume = `liters`, else `us_gallons` × 3.785411784, else
`uk_gallons` × 4.54609; total = `total_amount_cents` / 100, else volume-in-Fleetio-units ×
`price_per_volume_unit`; price_per_litre = total / litres; meter = `meter_entry.value` converted
by the vehicle's Fleetio meter unit (mi × 1.609344), meter_void = `meter_entry.void`;
partial/reset/personal: null → false. The embedded meter entry is upserted as
`meter_entry:f<meter_entry.id>` with `fuel_entry` set (01's meter import may already have it;
same key, so no duplicate). Fleetio's usage/mpg/cost columns are not imported: after the run,
`recalc_fuel_economy` runs once per vehicle touched. Check against Fleetio: T3 imports as
37.854 L over 257.5 km = 14.70 L/100 km, Fleetio's `lp100k` 14.7006.
Runs after vehicles, vendors, fuel types and meter entries. `pull_vehicle` adds
`vehicles/{id}/fuel_entries`. Migration screen row "Fuel entries".

### Screens (web, `web/fleeto/`)
- **Fuel History**: Fleetio's columns minus the fuel-card ones: Vehicle, Date, Vendor, Meter
  ("10,500 km"), Usage ("500 km"), Volume ("40.0 L"), Total ("€64.00" with "€1.600 / L" under
  it), Fuel economy ("8.0 L/100 km", or the `economy_note` greyed), Cost per km ("€0.128 / km");
  flag chips Partial / Reset / Personal. Quick filters: date range (default last 30 days),
  vehicle, group, vendor, fuel type, flags. A totals line for the filtered rows: litres, total,
  average economy (litres ÷ distance over full fills, not an average of averages).
- **Fuel entry** page: Fleetio's Details and figures; each figure compared with the vehicle's
  average ("vs. vehicle average 8.4 L/100 km", from a `vehicle.avg_economy` expr over its
  entries with economy) — this replaces "Flag out-of-range entries": the economy figure turns
  amber when it is more than 25% off the vehicle's average (display only, Q-04-4).
- **Add / edit fuel entry**: Fleetio's order; Odometer shows "Last: 10,000 km (1 Nov)"; Litres,
  Price per litre, Total (any two); flags with Fleetio's help text; comment. "Save & add another"
  keeps the vehicle and vendor. Phone layout for drivers: one column, numeric keypads, the
  driver's current vehicle preselected.
- **Vehicle profile → Fuel History tab**: the same list for one vehicle, with the vehicle's
  average economy and cost per km for the last 90 days in the tab header.
- Desktop: Fuel → Fuel History binder; vehicle binder tab "Fuel entries"; row action
  "Recalculate fuel economy" on vehicles.

## Scenario
`tests/scenarios/fuel_economy.yaml` (fixture `fuel-van`): full fill, partial, full after
partial (economy over both), reset, full after reset; lower meter refused; totals from price;
editing a partial and deleting it recompute the next full fill; a void meter; a long gap.
The list, filters, averages and colours are reads: `run_data_script` on `fuel_entry` and
`vehicle.avg_economy`. Role limits: `access_test_run` (driver edits own entry within 24 h).

## Changed by chunk 13 (2026-12-15)
- `fuel_entry` gains `economy_distance` (float): the chain distance (this meter − baseline
  meter) that `economy` and `cost_per_usage` were computed over; written by `economy_chain` /
  `recalc_fuel_economy` with the other computed columns; empty when `economy` is empty. The
  fuel report weights economy and cost per km by it (13 `notes/fuel-and-utilisation.md`).
  `fuel_economy.yaml` asserts: `economy_distance` 500.0 on R1 and R3, 400.0 on R5, empty on R2
  and R4; 500.0 on R3 in `edit-partial` and `delete-partial`; 400.0 on R5 in `void-meter`.

## Decisions during build (chunk 04, 2026-12-15)
- Built as specced: `fuel_entry`, `charging_entry`, `expense_type`, `expense_entry`, the
  `vehicle_cost_month` query table (args `from`, `to`, `group`, `vehicle`; meter-reading distance
  per chunk 13's rule; no args = the last 24 months by the database clock), `lib/fuel.rhai`
  (`complete_amounts`, `economy_chain`, `charging_chain`, `recalc_vehicle`, `series_dates`,
  `sync_reading`) and `economy_distance` (chunk 13's change). Scenarios `fuel_economy.yaml` and
  `expense.yaml` green.
- A reading that goes backwards (Fleetio's sample data) gives no usage rather than a negative one.
- `vehicle.avg_economy` / `avg_cost_per_km` are the mean of the last 90 days' stored values (an
  `expr:`); the Fuel History totals line uses litres ÷ chain distance (`economy_distance`).
- Drivers edit their own entries for 24 h but can't change or remove the odometer reading of a
  saved entry ("Ask a fleet manager to correct the odometer"): technicians and drivers never
  update meter readings in place (security review). Drivers don't delete fuel entries (a rule's
  `before_delete` sees only the id, so "own entry" can't be checked there); managers do.
- Recalculated columns (usage, economy, cost, note, distance) may change on anyone's entry, so a
  driver's save can recompute the chain; the role rule lets exactly those columns through.
- Imports: `fuel_entries`, `expense_types`, `expense_entries` (245 / 17 / 40 rows); the embedded
  meter entry is upserted as `meter_entry:f<id>` with `fuel_entry` set; price per litre is stored
  unrounded on import so the "any two" check always agrees. Charging import stays postponed.
- Web: Fuel History (date range default last 30 days, vehicle, group, vendor, fuel type, flags,
  totals, ↑↓/Enter), fuel entry page (figures vs. the vehicle's 90-day average, amber beyond 25%,
  comments), add/edit form phone first ("(mine)" vehicles first and preselected), Expense
  History (Past / Future, single or recurring with the dates previewed), vehicle profile Fuel
  History and Expenses tabs and the 12-month cost card (`vehicle_cost_summary` action, since an
  API can't pass a query table's args). Vendor pickers show "name, city" (five "Shell"s).
- Not built (partly): Charging History on the web and charging edit screens (no EV in the data;
  desktop Charging History page and `save_charging_entry` exist); labels on fuel entries.
- Desktop: Fuel History (read-only grid; Add / Edit through `fuel_entry_form`, Delete through
  `confirm_delete`), Charging History, Expense History (recurring through
  `recurring_expense_form`), Settings > Expense Types, vehicle row action "Recalculate fuel
  economy".
