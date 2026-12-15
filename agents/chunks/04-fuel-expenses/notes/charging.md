# Charging entries (EVs): history, add/edit, energy economy, import

Covers "Charging history list", "Add / edit charging entry", "Energy economy for EVs" and the
charging part of the import. Studied 2026-12-15: the list and the empty form in the trial
account. The trial has no electric vehicle (the vehicle picker found none) and
`charging_entries` answers 404 on the API, so no rows were seen; the fields come from the form,
the list and the public schema.

## What the user sees
- **/charging_entries** "Charging History": button "New Charging Entry"; quick filter "Started
  At" (default this month) and a hidden filter "Total kWh > 0"; Filters; sorted by start, newest
  first. Columns: Vehicle, Start Time, End Time, Duration, Vendor, Meter Entry, Usage, Economy,
  Total Energy, Unit Price, Energy Cost, Cost Per Meter. Empty: "No results to show."
- **/charging_entries/new** "New Charging Entry": "Vehicle Details": Vehicle *. "Charging Event":
  Vendor (charging vendors), Charging Started * (date, time), Charging Ended, Charging Duration
  (min), Total Energy * (kWh), Energy Price ($ / kWh), Energy Cost ($), "Add fees or discounts".
  "Additional Details": Reference, Flags "Enable the option below to flag transactions for
  personal use": Personal. Photos, Documents, Comments. Cancel, Save & Add Another, Save Charging
  Entry. No partial or reset flags.

## What the API shows
- 404 on this account. The schema lists `price_per_kwh_cents`, `additional_fees_cents`,
  `energy_cost_cents`, `total_amount_cents`, `total_kwh`, `started_at`, `ended_at`,
  `duration`, `vendor_id`, `personal`, `reference`, an embedded `meter_entry`, and computed
  usage/economy/cost columns.

## Anti-patterns
- Started, ended and duration all editable: three values where two decide the third. Ours stores
  start and end; duration is computed (an `expr:`), or end is computed from a typed duration on
  the form.

## What Vantage already does
- The same as fuel entries: binder, live updates, money units, comments (05), photos (11).

## Our design
Table `charging_entry`: vehicle (→ vehicle, required), started_at (timestamp, required, title),
ended_at (timestamp), duration_min (expr: minutes between start and end), vendor (→ vendor,
picker `is_charging`), meter (float), meter_void (bool), energy_kwh (float, required, > 0),
price_per_kwh (EUR), energy_cost (EUR), fees (EUR, may be negative for a discount, label "Fees or
discounts"), total (EUR: energy_cost + fees, computed in `normalise`), is_personal (bool),
reference, recorded_by (→ contact), and the computed `usage`, `economy` (kWh/100 km),
`cost_per_usage`, `economy_note`; conventions columns. `meter_entry` gains `charging_entry`
(→ charging_entry).

Rule (`lib/fuel.rhai`, `fn charging_chain(entries)`): every charge is treated as "filled to what
was used since the last charge": usage = meter − the previous charge's meter (same voids as
fuel); economy = energy_kwh / usage × 100; cost_per_usage = total / usage. No baseline walk (no
partial or reset flags on charging). A vehicle that both fuels and charges (a plug-in hybrid)
gets separate fuel and charging figures.

Hook `normalise`: of energy_kwh, price_per_kwh and energy_cost, any two give the third (as
fuel); total = energy_cost + fees; ended_at before started_at: "The charge can't end before it
starts".

Actions: `save_charging_entry`, `delete_charging_entry`, `recalc_charging_economy` (mirror the
fuel actions, meter reading written the same way). Roles as fuel entries.

Import: `import_charging_entries` (area `charging_entries`) is **postponed** (Q-04-6): the
endpoint answers 404 on the trial account, so nothing can be checked. The migration screen shows
the row "Charging entries: not available on this Fleetio account" when the count call answers
404.

Screens: **Charging History** (Fleetio's columns, in kWh, EUR and km), **charging entry** form
and page (as fuel), vehicle profile tab "Charging" shown only when the vehicle has charging
entries or its fuel type is electric.

## Scenario
`tests/scenarios/fuel_economy.yaml`, scenario `ev-charges` (fixture `fuel-van`, vehicle EV-01):
energy cost from kWh × price, fees added to the total, usage and kWh/100 km since the previous
charge, the meter reading written; end before start refused.
