# Expenses: history, add/edit (single and recurring), expense types, vehicle cost summary, import

Covers "Expense history list", "Add / edit expense entry", "Expense types settings", "Fuel types
settings (shared with 01)", "Vehicle cost summary" and the expense part of the import. Studied
2026-12-15 in the trial account; one recurring expense attempted (Fleetio refused it, below).

## What the user sees
- **/expense_entries** "Expense Entries": button "Add Expense Entry"; tabs Past / Future; quick
  filters Vehicle, Date, Type, Watcher; Filters; sorted by vehicle. Columns: Vehicle ("Sample"),
  Date, Type, Vendor, Source ("Manually Entered"), Amount ("$60.21"), Watchers.
- **/expense_entries/new** "New Expense Entry", "Details": Vehicle *, Expense Type *, Vendor,
  Amount * ($), Frequency: "Single Expense — A single entry that does not repeat" or "Recurring
  Expense — Repeats on a monthly or annual basis". Single: Date *. Recurring: Start Date *, End
  Date *, Frequency * (Monthly, Annually). Notes, Photos, Documents. Cancel, Save & Add Another,
  Save Expense Entry. Saving without a date: "Expense Entry could not be created", "can't be
  blank".
- Saving a recurring expense (BSA104TRNS, Insurance, $100, 10/01–12/31/2026, monthly) reset the
  form and then showed "Failed: Recurring expense save"; no rows were created. Fleetio builds the
  series in the background and it failed on the trial. So the rows a recurring expense makes
  were not seen; the "Future" tab suggests one row per period, created up front.
- Settings → Expense Types: a plain list of names (18 in the sample: Vehicle Registration and
  Taxes, Tolls, Telematics Device, Safety Technology, Moving Violations, Miscellaneous, Loan
  Payment, Loan, Legal/Court Costs, Lease, Insurance, Fines, Tool, Down Payment, Vehicle Disposal
  Costs, Depreciation, Annual Inspection Fees).

## What the API shows
- `expense_entries`: id, vehicle_id, expense_entry_type_id (+ `expense_entry_type_name`),
  vendor_id, total_amount_cents, occurred_at (timestamp), notes, custom_fields, created_at,
  updated_at, embedded vehicle and vendor. Nothing about recurrence: a recurring expense is just
  its rows. 40 in the sample (20 Tolls, 20 Fines).
- `expense_entry_types`: id, name.

## Anti-patterns
- A recurring expense created "in the background" that can fail after the form said it was
  saved. Ours creates the rows in the same action, and says how many ("Created 3 monthly
  entries, 1 Oct – 1 Dec 2026").
- "Source: Manually Entered" on every row: ours shows the source only when it isn't typed here
  (Fleetio import, later integrations), from the `source` column.

## What Vantage already does
- Expense types and fuel types: plain binder pages (add, rename, delete) on the desktop; nothing
  to build. Delete refused while in use (hook, below).
- The expense list and form: binder on the desktop; live updates.

## Our design

### Tables
- `expense_type`: name (string, required, unique, title), conventions columns. Hook
  `before_delete`: "<name> is used by N expense entries" when referenced.
- `fuel_type` (01): unchanged; gains `before_delete` "<name> is used by N fuel entries" (and
  vehicles, as 01 has).
- `expense_entry`:

  | column | type | notes |
  |---|---|---|
  | vehicle | → vehicle, required | |
  | expense_type | → expense_type, required | |
  | vendor | → vendor | any vendor that isn't archived |
  | amount | float, EUR, required | may be negative (a refund) — Fleetio allows it; shown in red |
  | date | date, required | Fleetio's `occurred_at`; title column |
  | notes | string | |
  | series | string | the id shared by the rows of one recurring expense; empty for a single one |
  | frequency | string `monthly` / `annually` | set on series rows |
  | is_future | expr | `date > today`, for the Past / Future tabs |
  | fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

  Hook `validate`: amount not 0: "Enter an amount".

### Actions
- Single expense: a plain insert (form over the table); no action.
- `add_recurring_expense` (`kind: script`, `atomic: true`, label "Add recurring expense"; params
  vehicle, expense_type, vendor, amount, start_date, end_date, frequency, notes; `returns:
  { created: int, series: string }`): one `expense_entry` per period from `start_date` to
  `end_date` inclusive, all with a new `series` id. Monthly keeps the start's day of month,
  clamped to the month's last day (31 Jan → 28 Feb → 31 Mar); annually the same day each year
  (29 Feb → 28 Feb). Refuses "The end date must be after the start date" and "A recurring
  expense can have at most 120 entries". Toast "Created N monthly entries, <first> – <last>".
- `delete_expense_series` (row action on `expense_entry`, shown when `series` is set, label
  "Delete this and later entries", confirm "Delete N entries of this series dated <date> or
  later?"): deletes the series rows dated on or after this row's date.
- Who: admin and manager add, change and delete. Driver and technician: none (Fleetio's Operator
  and Technician have no expense access); they don't see expenses at all.

### Vehicle cost summary (query table `vehicle_cost_month`)
One row per vehicle and month (`id` = vehicle + month): `vehicle`, `month` (date, first of the
month), `fuel_cost` (sum of `fuel_entry.total`), `charging_cost` (sum of
`charging_entry.total`), `expense_cost` (sum of `expense_entry.amount`), `service_cost` (0 until
chunk 06 adds service entries), `total_cost`, `distance` (sum of fuel and charging `usage` that
month), `cost_per_km` (total_cost / distance, empty when no distance). Personal fuel entries are
included (Q-04-5). Shown on the vehicle profile Overview as a "Cost" card (last 12 months bar
chart by kind, total and cost per km) and as a "Costs" tab with the table. Admin and manager
only. A SurrealDB query table (`surreal:` block, `vantage-queries/references/query-tables.md`);
chunk 13's cost report reuses it.

### Import
- `import_expense_types` (area `expense_types`): `table/fleetio_expense_entry_type.yaml`; upsert
  `expense_type:f<id>`.
- `import_expense_entries` (area `expense_entries`): `table/fleetio_expense_entry.yaml` (cmd,
  conditions `vehicle_id`, `updated_after`); upsert `expense_entry:f<id>`: amount =
  `total_amount_cents` / 100, date = the date of `occurred_at`, expense_type
  `expense_type:f<…>`, vendor `vendor:f<…>`. No series (Fleetio doesn't expose it). Runs after
  expense types, vehicles, vendors. `pull_vehicle` adds `vehicles/{id}/expense_entries`.
  Migration rows "Expense types", "Expense entries".

### Screens (web)
- **Expense History**: tabs Past / Future; quick filters vehicle, group, type, vendor, date
  range; columns Vehicle, Date, Type, Vendor, Amount, a "Recurring" chip on series rows; totals
  line. "Add Expense Entry" opens the form with Fleetio's Single / Recurring choice; Recurring
  shows Start, End, Frequency and a live preview "3 entries: 1 Oct, 1 Nov, 1 Dec 2026".
- Vehicle profile tab "Expenses" and the "Cost" card above.
- Desktop: Fuel → Expense History, Settings → Expense Types, Settings → Fuel Types (01).

## Scenario
`tests/scenarios/expense.yaml`: recurring monthly series (3 rows), month-end clamping, annual,
end before start refused, too many entries refused, delete the rest of a series. The cost
summary is a query table (a read): checked with `run_data_script` on `vehicle_cost_month`
against hand sums for one vehicle.

## Changed by chunks 12 and 13 (2026-12-15)
- `vehicle_cost_month.distance` follows the one distance rule from meter readings (13
  `notes/common.md`, "Distance"), not Σ fuel and charging `usage`, so km driven without a
  fill-up count and monthly distances add up to any period's. `cost_per_km` stays empty under
  1 km.
- Args `from`, `to` (months whose first day is in the range), `group` (the group and its
  subgroups), `vehicle`; with no args (as a `base:` of 12's `group_cost_month`) the last 24
  months. It keeps `vehicle` in its grain so the role rule narrows it for a limited manager.
- Displayed "Fuel and energy" = `fuel_cost` + `charging_cost`.
- (chunk 12, 2026-12-15) Its service cost is one `{ LET …; RETURN … }` block and its no-args month
  list is built from day floors, because `count()` over it exceeded SurrealDB's query nesting
  limit; 12's `group_cost_month` is written standalone instead of as a `base:` of it. Same
  numbers. Record id args (`vehicle`, `group`) are compared by their bare key.
