# Cost reports: R1 Operating costs, R2 Cost trend, R3 Expenses by type

Shared rules (args, distance, cost per km, `run_report`, the report screen, CSV): `common.md`.

## What the user sees (Fleetio)
- **Operating Costs Summary** (/reports/vehicles/operating_cost_summary; default last 30 days
  and the last group filter used): cards Total Cost, Service Costs, Fuel Costs, Other Costs
  (all "(Filtered)"), "Average Cost/Meter" (Mi / Km / Hr), a "Cost Breakdown" donut (Service
  24.1 %, Fuel 63.7 %, Other 12.2 %); "Group: Vehicle Group"; table Vehicle, Service Costs,
  Fuel Costs, Other Costs, Total Cost, Cost/Meter ("$17.18/ mi"), group rows with subtotals
  in between ("Florida $1,980.46 · $4,598.82 · $962.15 · $7,541.43 · $17.18/mi").
- **Total Cost Trend** (/reports/vehicles_total_cost_trend; Time Frame default 1 Oct – today):
  a line of the fleet's total per month, then a table Name × month ("BSA100TRNS $1,688.83 ·
  $1,345.82 · $1,234.30").
- **Cost/Meter Trend** (/reports/vehicles/cpm_trend): a line of cost per mile per month, table
  Vehicle × month ("$1,688.83 · $39.58 · $0.31"; months without distance show the whole cost
  or $0.00).
- **Expense Summary** (/reports/vehicles_expense_summary; filters Expense Type, Vehicle Group,
  Time Frame, Include Future Expenses): one row per expense type: Transactions, Vehicles, Cost
  ("Fines 20 · 20 · $4,634.37"), a Total row.

How Fleetio counts: Fuel = fuel entries' totals; Service = service entries' totals (work orders
only once completed into a service entry); Other = expense entries. Cost/Meter = total cost /
meter distance in the period.

## Anti-patterns
- Cost/Meter for a month with almost no distance ("$1,688.83/mi"), and $0.00 for months with no
  distance: ours shows "—" (common.md, Cost per km).
- Two trend reports for one question: ours is one Cost trend with "Show: Total cost / Cost per
  km / Fuel / Service / Other".
- A donut for three shares: ours shows the three category totals as cards with their share
  ("Fuel €9,840 · 64 %"); the per-month split is R2's stacked bar.

## What Vantage already does
- `vehicle_cost_month` (04's query table) already sums fuel, charging, expense and service
  cost per vehicle and month; R2 reads it, R1 sums the same sources over a period.

## Our design

### R1 Operating costs: `report_operating_cost`
Grain vehicle (id = vehicle). Args `from`, `to`, `group`, `vehicle`.
| column | value |
|---|---|
| vehicle (→ vehicle), vehicle.name, vehicle.group, vehicle.group.path, vehicle.meter_unit | |
| fuel_cost | Σ `fuel_entry.total` + Σ `charging_entry.total`, dated in the period ("Fuel and energy") |
| service_cost | Σ `service_entry.total`, `completed_at` in the period |
| other_cost | Σ `expense_entry.amount`, `date` in the period (refunds negative) |
| total_cost | the three summed |
| distance | common.md rule over the period |
| cost_per_km | total_cost / distance when distance ≥ 1, else empty |
Rows: vehicles with any cost in the period. Sorted by vehicle name.
Screen: cards Total cost, Fuel and energy, Service, Other (amount and share of total), Cost per
km (km vehicles) and Cost per hour (when any hour vehicle); table Vehicle, Group, Fuel and
energy, Service, Other, Total, Distance, Cost per km; totals row; Group by Group.
Cross-checks: for one vehicle and last month, Σ of `fuel_entry.total`, `charging_entry.total`,
`service_entry.total`, `expense_entry.amount` read with plain `table(…)` filters equals the row;
Σ R1 over all vehicles equals Σ `vehicle_cost_month` rows of that month.

### R2 Cost trend: `vehicle_cost_month` (04) with args
04's query table gains args `from`, `to` (months whose first day is in the range; without
args the last 24 months), `group`, `vehicle`, and its `distance` follows common.md's rule per
month (instead of 04's Σ of fuel usage, which misses km driven without a fill-up; changed here,
recorded in 04's notes). Columns as 04: `vehicle`, `month`, `fuel_cost` (fuel and charging; 04's
separate `charging_cost` stays as a column and is included in `fuel_cost` for display),
`service_cost`, `expense_cost`, `total_cost`, `distance`, `cost_per_km` (empty under 1 km).
Screen: "Show" switch Total cost (default) / Cost per km / Fuel and energy / Service / Other.
Chart: the fleet per month, a stacked bar of fuel/service/other for costs, a line for cost per
km (Σ cost of vehicles with distance / Σ distance per month). Table: one row per vehicle, one
column per month plus a Total (or period cost per km) column; the web pivots the long rows.
Default period: last 6 complete months. CSV: the pivoted table.
Cross-checks: a vehicle's months summed over the period equal its R1 row (costs and distance).

### R3 Expenses by type: `report_expense_type`
Grain expense_type × group (id from the pair). Args `from`, `to`, `group`, `expense_type`,
`include_future` (`"yes"` to include entries dated after today; default no, Fleetio's "Include
Future Expenses").
| column | value |
|---|---|
| expense_type (→ expense_type), expense_type.name | |
| group (→ vehicle_group) | the vehicle's group (empty for vehicles without one) |
| entries | count of `expense_entry` |
| vehicles | count of distinct vehicles |
| amount | Σ amount |
The web sums rows per type ("vehicles" sums correctly: a vehicle has one group). Screen: table
Expense type, Entries, Vehicles, Amount, a Total row; a horizontal bar per type (amount),
largest first. Clicking a type opens Expense History filtered by type and period.
Cross-checks: Σ amount over all rows = Σ `expense_entry.amount` in the period (plain read).

## Scenario
None: the three are query-table reads (common.md, "How the numbers are checked"); cross-checks
above. The cost categories are 04's and 06's (expense.yaml, work_order.yaml).
