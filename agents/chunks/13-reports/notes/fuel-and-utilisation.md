# R4 Fuel summary and R5 Utilisation

Shared rules: `common.md`.

## What the user sees (Fleetio)
- **Fuel Summary** (/reports/fuel_summary; filter Fuel Entry Date, default last 30 days):
  three summary blocks: "Distance-based Vehicles Summary" (Usage 7,113 mi, Gallons 6,968.9,
  mpg 1.0, Total Fuel Cost $34,713.45, Cost/Mile $4.88, Cost/Gallon $4.98), "Hour-based
  Vehicles Summary" (Usage hr, Gallons, g/hr, Total, Cost/Hour, Cost/Gallon) and "All Vehicles
  Summary" (Gallons, Total Fuel Cost, Cost/Gallon). Table per vehicle: Name, Usage ("159.0
  mi"), Gallons, Economy ("0.37 mpg"), Cost/Usage ("$11.87 / mi"), Total Fuel Cost,
  Cost/Gallon, Last Fuel Date.
- **Utilization Summary** (/reports/vehicles_utilization_summary; filters Meter Type
  (primary/secondary) and Meter Entry Date, default last 30 days): charts "Count by Projected
  Replacement Year", "Utilization Rate by Months in Service" (scatter), "Breakdown of
  Projected Replacement Date" (pie); table Name, Group, Min Value, Min Date, Max Value, Max
  Date, Usage, Avg/Day, Meter Unit ("BSA100TRNS · Nashville · 8.00 · 11/26/2026 · 4,082.00 ·
  12/15/2026 · 4,074.00 · 214.421 · mi"). Avg/Day = Usage / days between Min Date and Max Date
  (4,074 / 19).

How Fleetio computes Fuel Summary: Usage = Σ of the entries' usage; Economy = Usage / gallons
of all entries; Cost/Usage = total cost / usage. With readings missing (sample data) usage is
small while gallons are large: 0.37 mpg.

## Anti-patterns
- Economy from all litres over whatever usage was recorded: meaningless when a fill-up has
  no reading. Ours: L/100 km from full-tank chains only (04's `economy_chain`), with the
  litres and km of those chains.
- Utilisation from max − min inside the range (loses the leg before the first reading in the
  range). Ours: common.md's distance rule.
- Replacement-year and "utilisation rate by months in service" charts that rest on estimated
  life fields nobody fills (Replacement Analysis is "Around the request"): left out.
- Three decimals on "Avg/Day" (214.421): ours one decimal.

## What Vantage already does
- `fuel_entry` stores `usage`, `economy`, `cost_per_usage` per entry (04), written by one
  function; the report only sums.

## Our design

### Change to chunk 04 (recorded in 04's fuel-entries.md)
`fuel_entry` gains `economy_distance` (float): the chain's distance that `economy` and
`cost_per_usage` were computed over (this meter − baseline meter), written by
`economy_chain` / `recalc_fuel_economy` with the other three, empty when `economy` is empty.
With it, a period's economy is exact: litres of the chains = Σ economy × economy_distance /
100, cost of the chains = Σ cost_per_usage × economy_distance. `tests/scenarios/fuel_economy.yaml`
gains asserts `economy_distance == 500.0` on R1, R3 and `400.0` on R5 (implementer).

### R4 Fuel summary: `report_fuel`
Grain vehicle. Args `from`, `to`, `group`, `vehicle`, `fuel_type`. Over `fuel_entry` dated in
the period (charging entries are not fuel: they stay in R1's "Fuel and energy").
| column | value |
|---|---|
| vehicle, vehicle.name, vehicle.group, vehicle.meter_unit | |
| fill_ups | count |
| litres | Σ volume |
| fuel_cost | Σ total |
| price_per_litre | fuel_cost / litres |
| usage | Σ usage (km or h driven between fill-ups, as recorded) |
| economy_distance | Σ economy_distance (km covered by full-tank chains ending in the period) |
| economy | Σ(economy × economy_distance) / Σ economy_distance: L/100 km (L/h for hour vehicles); empty when Σ economy_distance is 0 |
| cost_per_km | Σ(cost_per_usage × economy_distance) / Σ economy_distance; empty likewise |
| last_fill | max date |
A chain belongs to the period of the full fill-up that ends it.
Screen: two summary blocks as Fleetio's, "km vehicles" (Distance, Litres, L/100 km, Fuel cost,
Fuel cost per km, Price per litre) and "hour vehicles" (Hours, Litres, L/h, Fuel cost, Cost per
hour), the hour block only when there is an hour vehicle; one "All vehicles" line (Litres, Fuel
cost, Price per litre). Block figures: Σ over the rows of that unit, with economy and cost per
km weighted by economy_distance as above (not an average of averages). Table Vehicle, Group,
Fill-ups, Litres, Fuel cost, Price/L, Distance, L/100 km, Fuel cost per km, Last fill-up. A
vehicle whose economy is empty shows "—" with the tooltip "No full tank to full tank in this
period".
Cross-checks: for one vehicle, litres and cost equal plain sums of `fuel_entry`; economy equals
the hand computation from its entries' `economy` and `economy_distance`; for the scenario's van
(fixture `fuel-van`) the November chains give 8.0 L/100 km and €0.128/km.

### R5 Utilisation: `report_utilisation`
Grain vehicle. Args `from`, `to`, `group`, `vehicle`. Every vehicle not archived before
`from`.
| column | value |
|---|---|
| vehicle, vehicle.name, vehicle.group, vehicle.group.path, vehicle.meter_unit | |
| start_value, start_date | common.md's start reading |
| end_value, end_date | common.md's end reading |
| distance | end − start, 0 when either is missing |
| days | end_date − start_date, at least 1 |
| per_day | distance / days, 1 decimal |
| readings | count of readings dated in the period (0 → "No readings in this period") |
Screen: cards Total km (km vehicles), Total hours (hour vehicles, when any), Average km per
vehicle per day (Σ distance / Σ days of vehicles with distance), Vehicles without readings
(count, a link that filters the table). Table Vehicle, Group, Start (value and date), End,
Distance, Days, Per day, Unit; vehicles without readings last, greyed. A horizontal bar of
distance per vehicle (top 20) above the table helps spot idle vehicles.
Cross-checks: the worked example in common.md on a scratch vehicle (four periods); for a real
vehicle, the row equals the readings read with plain `table("meter_entry")` filters.

## Scenario
- R4 and R5 read query tables: no scenario (common.md). The new `economy_distance` is 04
  business logic: asserts added to `tests/scenarios/fuel_economy.yaml` by the implementer
  (above), since this analyst doesn't edit 04's file while it is being built.
