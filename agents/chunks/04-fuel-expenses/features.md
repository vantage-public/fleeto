# 04 Fuel, charging and expenses: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Fuel history list: date, vehicle, vendor, meter, usage, volume, fuel economy, cost per unit, total | /fuel_entries | fuel_entries | fuel_entry | not yet | | ~240 in sample |
| Fuel list filters: vehicle, vendor, fuel type, date range, group; totals row | /fuel_entries | fuel_entries | fuel_entry | not yet | | |
| Add / edit fuel entry: vehicle, date, meter, volume, price per unit, total, fuel type, vendor, reference, partial, reset, personal | /fuel_entries/new | fuel_entries/{id} | fuel_entry, meter_entry | not yet | | writes a meter entry (01) |
| Fuel economy computed (mpg / l/100km) between fills, with partial and reset fills | /fuel_entries | fuel_entries (`mpg_us`, `lp100k`, `usage_in_mi`) | fuel_entry | not yet | | rule to spec carefully |
| Cost per mile/km/hour | /fuel_entries | fuel_entries (`cost_per_mi`, `cost_per_km`, `cost_per_hr`) | fuel_entry | not yet | | |
| Units per vehicle (US/UK gallons, litres) stored canonically, shown in the vehicle's unit | /fuel_entries | fuel_entries (all unit columns) | fuel_entry | not yet | | |
| Fuel entry vehicle tab | /vehicles/:id/fuel_entries | vehicles/{vehicle_id}/fuel_entries | fuel_entry | not yet | | |
| Flag out-of-range entries (economy far from the vehicle's average) | /fuel_entries | | fuel_entry | not yet | | ask: does Fleetio flag them |
| Charging history list: date, vehicle, vendor, kWh, start/end time, cost per kWh, fees, total | /charging_entries | charging_entries (404 on trial) | charging_entry | not yet | | endpoint in schema, 404 on this account |
| Add / edit charging entry | /charging_entries/new | charging_entries/{id} | charging_entry, meter_entry | not yet | | `price_per_kwh_cents`, `additional_fees_cents` |
| Energy economy for EVs (mi/kWh) | /charging_entries | charging_entries | charging_entry | not yet | | |
| Expense history list: date, vehicle, type, vendor, amount, notes | /expense_entries | expense_entries | expense_entry | not yet | | ~41 in sample |
| Add / edit expense entry (one-off or recurring?) | /expense_entries/new | expense_entries/{id} | expense_entry | not yet | | ask about recurring expenses |
| Expense types settings | /expense_entry_types | expense_entry_types | expense_type | not yet | | ~18 in sample |
| Fuel types settings (shared with 01) | /account/fuel_types | fuel_types | fuel_type | not yet | | built in 01, extended here |
| Vehicle cost summary: fuel + expenses (+ service in 06) per vehicle, per month | /vehicles/:id | | (query table) | not yet | | |
| Import fuel entries, charging entries, expense entries and expense types | (ours) | fuel_entries, charging_entries, expense_entries, expense_entry_types | fuel_entry, charging_entry, expense_entry, expense_type | not yet | | fuel and expenses in cents |
| Pull a vehicle's fuel entries with "Pull from Fleetio" | (ours) | vehicles/{vehicle_id}/fuel_entries | fuel_entry | not yet | | |
