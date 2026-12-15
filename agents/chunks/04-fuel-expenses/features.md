# 04 Fuel, charging and expenses: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Fuel history list: date, vehicle, vendor, meter, usage, volume, fuel economy, cost per unit, total | /fuel_entries | fuel_entries | fuel_entry | built | | notes/fuel-entries.md; ~240 in sample |
| Fuel list filters: vehicle, vendor, fuel type, date range, group; totals row | /fuel_entries | fuel_entries | fuel_entry | built | | notes/fuel-entries.md (read) |
| Add / edit fuel entry: vehicle, date, meter, volume, price per unit, total, fuel type, vendor, reference, partial, reset, personal | /fuel_entries/new | fuel_entries/{id} | fuel_entry, meter_entry | built | fuel_economy.yaml#van-fills | `save_fuel_entry`, `delete_fuel_entry`; writes a meter entry (01 rule) |
| Fuel economy computed (mpg / l/100km) between fills, with partial and reset fills | /fuel_entries | fuel_entries (`mpg_us`, `lp100k`, `usage_in_mi`) | fuel_entry | built | fuel_economy.yaml | `lib/fuel.rhai` `economy_chain`, `recalc_fuel_economy` |
| Cost per mile/km/hour | /fuel_entries | fuel_entries (`cost_per_mi`, `cost_per_km`, `cost_per_hr`) | fuel_entry | built | fuel_economy.yaml | `cost_per_usage` over the same window as economy |
| Units per vehicle (US/UK gallons, litres) stored canonically, shown in the vehicle's unit | /fuel_entries | fuel_entries (all unit columns) | fuel_entry | built | | litres, km, EUR only (decision: fixed metric); import converts |
| Fuel entry vehicle tab | /vehicles/:id/fuel_entries | vehicles/{vehicle_id}/fuel_entries | fuel_entry | built | | notes/fuel-entries.md (read) |
| Flag out-of-range entries (economy far from the vehicle's average) | /fuel_entries | | fuel_entry | built | | Fleetio only shows comparison lines; ours: vs. vehicle average, amber beyond 25% (Q-04-4) |
| Charging history list: date, vehicle, vendor, kWh, start/end time, cost per kWh, fees, total | /charging_entries | charging_entries (404 on trial) | charging_entry | partly | | notes/charging.md; no EV on trial |
| Add / edit charging entry | /charging_entries/new | charging_entries/{id} | charging_entry, meter_entry | partly | fuel_economy.yaml#ev-charges | `save_charging_entry` |
| Energy economy for EVs (mi/kWh) | /charging_entries | charging_entries | charging_entry | built | fuel_economy.yaml#ev-charges | kWh/100 km since the previous charge |
| Expense history list: date, vehicle, type, vendor, amount, notes | /expense_entries | expense_entries | expense_entry | built | | notes/expenses.md; Past / Future tabs |
| Add / edit expense entry (one-off or recurring?) | /expense_entries/new | expense_entries/{id} | expense_entry | built | expense.yaml | recurring = rows created up front (`add_recurring_expense`) |
| Expense types settings | /expense_entry_types | expense_entry_types | expense_type | built | | notes/expenses.md |
| Fuel types settings (shared with 01) | /account/fuel_types | fuel_types | fuel_type | built | | built in 01; adds the in-use delete check |
| Vehicle cost summary: fuel + expenses (+ service in 06) per vehicle, per month | /vehicles/:id | | vehicle_cost_month (query table) | built | | notes/expenses.md; read, checked live |
| Import fuel entries, charging entries, expense entries and expense types | (ours) | fuel_entries, charging_entries, expense_entries, expense_entry_types | fuel_entry, charging_entry, expense_entry, expense_type | built | | fuel and expenses specced; charging import postponed (Q-04-6, 404) |
| Pull a vehicle's fuel entries with "Pull from Fleetio" | (ours) | vehicles/{vehicle_id}/fuel_entries | fuel_entry | built | | also expense entries |
