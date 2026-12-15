# Dashboard: the home screen per role

Covers the feature rows "Vehicle status tile", "Vehicle assignments tile", "Open issues tile",
"Service reminders tile", "Renewal reminders tile", "Inspection submissions and failed items
tile", "Work orders by status tile", "Costs tile" and "Recent comments / activity feed".

## What the user sees (Fleetio, /dashboard, studied 2026-12-15)
"Fleet Overview" with an "All groups" picker and "Add" (widget catalogue), then sections of
widgets, each a card; numbers link to the filtered list:
- **Onboarding Tasks** (Get Started; around the request, not built).
- **Needs Attention**: Open Issues "25 Open · 0 Overdue"; Service Reminders "0 Vehicles
  Overdue · 6 Vehicles Due Soon" (counts vehicles, while the list it opens counts reminders);
  ROs Needing Approval (Auto Integrate, not built); Overdue Inspections "0 Overdue · 0 % of
  Total Due" (from schedules); Critical Faults (the fault code) and All Faults "1 · 3 Open ·
  5 Pending"; Vehicle Renewal Reminders "1 Overdue · 2 Due Soon"; Contact Renewal Reminders
  "3 Overdue · 3 Due Soon".
- **Cost** "Snapshot of recent cost spend": four separate bar charts, Fuel Costs, Service
  Costs, Other Costs, Total Costs, six months each (Jul '26 … Dec '26), each with its own
  y-axis scale (fuel 0–30k, service 0–7.5k, other 0–4k, total 0–40k).
- **Assets**: Vehicle Assignments "1 Assigned · 19 Unassigned"; Vehicle Status: Active 18,
  In Shop 2, Inactive 0, Out of Service 0, Sold 0 (status name, coloured, count); Vehicle
  Locations (map, telematics; not built).
- **Inspections**: Inspection Item Failure Rate "17 % This Week ▲ 17 % change from last
  week"; Inspection Submissions (line: this week vs last week, per day); Inspections Summary
  (pie, last 30 days).
- **Recent Activity**: Latest Meter Readings (scatter of the latest reading per vehicle over
  four days); Recent Comments ("Fleeto Admin commented on Issue: 30 · Not worth fixing · an
  hour ago").
The dashboard is the same for every role; a role without access to an area sees the card
empty or missing.

## Anti-patterns
- **Four charts for one question.** Fuel, service, other and total cost as four bar charts on
  four different scales: the eye compares bar heights that aren't comparable, and "total"
  repeats the other three. Ours: one stacked bar per month (fuel, service, other) on one
  scale, the total as the bar's height and in the tooltip.
- **A count that doesn't match the list it opens.** "6 Vehicles Due Soon" opens a list of
  reminders with a different number. Ours: every number counts the rows of the list it opens,
  with the same filter.
- **One dashboard for everyone.** A driver sees fleet costs they can't act on. Ours: the home
  depends on the role (below).
- **Decoration over action.** Onboarding, webinar banners, a meter-reading scatter and a pie
  of 1 inspection. Left out: each tile answers "what needs me today" or "how is the fleet
  doing".

## What Vantage already does
- Counts: every API collection reports its `total` (`@vantage-ui/client`, `total` /
  `totalExact`), so a tile is a filtered collection with `limit 0`; no query table, and the
  role rule (`datasource/fleeto.yaml`) narrows the count for a group-limited manager with no
  extra work.
- Live: plain SurrealDB tables push changes, so counts move when someone resolves an issue.
  Query tables don't push: their tiles refresh every 5 minutes.
- Desktop: `stat` and `chart` components over the same tables; nothing custom.

## Our design

### One rule for every summary query table (chunks 12 and 13)
A query table that sums across vehicles keeps `group` (→ vehicle_group) or `vehicle`
(→ vehicle) in its grain. The role rule narrows it like any vehicle-scoped table, and the web
adds up the rows it gets. So a manager limited to Tennessee sees Tennessee's totals with no
`session` in any query (query scripts can't read the session) and no second rule.
- `datasource/fleeto.yaml`: add every chunk 12–13 query table to `known`. Tables with a
  `vehicle` column join `vehicle_scoped` (narrowed by `<string> vehicle.group INSIDE [...]`);
  tables with a `group` column get `<string> group INSIDE [...]`, as `vehicle` does. Technician
  and driver: `nothing` on the report and cost tables (`report_*`, `group_cost_month`,
  `fleet_status_count`, `vehicle_cost_month` already admin/manager only in 04). Rows without a
  group are hidden from a limited manager (as 02 decided for vehicles).
- The implementer checks with `explain_access` and `preview_query` as the demo manager that the
  condition lands on the outer select of the query table; if Vantage applies it inside or not at
  all, stop and return the question (don't fall back to a session-free total).

### Query tables (new)
| table | grain / id | columns | args | notes |
|---|---|---|---|---|
| `fleet_status_count` | status × group | `status` (→ vehicle_status, title), `group` (→ vehicle_group), `vehicles` (int) | none | vehicles not archived, grouped by `status, group`; id `type::record('fleet_status_count', [status, group])` |
| `group_cost_month` | group × month | `group`, `month` (date, first of month), `fuel_cost`, `service_cost`, `other_cost`, `total_cost` (EUR), `distance` (km) | `months` (default 6, max 24) | `base: vehicle_cost_month` grouped by `vehicle.group, month`; distance only from km vehicles (see 13 `notes/reports-common.md`, "Distance"); the current month included (partial) |

`vehicle_cost_month` (04) needs no args to give the last 24 months when used as a `base:`
(args are empty there); 13 adds `from`, `to`, `group` args for the reports.

### Web home (`/`), by role
The route `/` shows one of three homes, chosen by `session.role` from `sign_in`'s answer.
Every count tile is a link to the list with the same filter, and its number is that list's
total.

**Admin and manager: "Fleet overview"**
1. *Needs attention* (four count cards, red number when > 0, grey "0" otherwise):
   | card | numbers | collection and filter | opens |
   |---|---|---|---|
   | Open issues | open · overdue | `issue` status = open; and `is_overdue` = true | Issues, tab Open / Overdue |
   | Service reminders | overdue · due soon | `service_reminder` status = overdue / due_soon | Service Reminders, tab Overdue / Due Soon |
   | Renewals | overdue · due soon (sub line "vehicle 1 · contact 3") | `renewal` status = overdue / due_soon, split by `vehicle` set or not | Renewals, tab Overdue / Due Soon |
   | Inspection failures | to review | `inspection_answer` failure_status = needs_action | Inspections → Item Failures, Needs action |
2. *Fleet*:
   - Vehicle status: one line per status in `vehicle_status` order: coloured dot, name, count,
     a bar of its share (a list with `bar`, not a pie); counts are `fleet_status_count.vehicles`
     summed per status. A status with 0 stays listed (Fleetio shows it). Each line opens the
     Vehicle List filtered by that status.
   - Assignments: "Assigned 1 · Unassigned 19": `vehicle` not archived with / without a current
     assignment (`vehicle.current_operator` set, 02). Opens Vehicle Assignments / the Vehicle
     List filtered.
3. *Cost* (admin and manager only; the costs aren't in the API for other roles):
   - One stacked bar chart, last 6 months, series Fuel (fuel and charging), Service, Other
     (expenses), from `group_cost_month` (`months: 6`) summed per month; tooltip shows the
     three amounts and the total, "€" with thousands separators, no decimals on the axis.
   - Two stats beside it: "Last month" total cost (e.g. "€30,858") and "Cost per km, last
     month" (Σ total_cost of the month / Σ distance, empty "—" when distance is 0). Both from the
     same rows. The last complete month, not the current partial one.
   - Colours: fuel, service, other keep the same three palette slots everywhere (dashboard,
     vehicle Cost card in 04, reports in 13).
4. A group picker at the top ("All groups" default) for admins and unlimited managers:
   narrows the counts (`vehicle.group` filter on the collections) and the summed rows (rows of
   that group and its subgroups, by `vehicle_group.path` prefix). A limited manager sees no
   picker; their rule already narrows everything.

**Technician: "My work"**
- Cards: Work orders assigned to me (open: `work_order` `assigned_to` = session contact and
  not `is_completed`), Issues assigned to me (open; `issue_assignee` contact = me), Service
  reminders overdue (fleet-wide, read).
- Below: the list of my open work orders (number, vehicle, status, issued date), newest first,
  10 rows, "View all".

**Driver: "My vehicles"** (02's driver home, unchanged), plus three large buttons for the
phone: "Add fuel", "Report issue", "Start inspection", each preselecting the driver's current
vehicle when they have exactly one. Per vehicle card: status, current meter, open issues count,
next service reminder (task and due).

Not built: onboarding, ROs needing approval, faults tiles (faults arrive with telematics;
the Faults list stays), overdue inspections from schedules, inspection failure rate and
submission charts, latest meter readings, recent comments, vehicle locations, the widget
catalogue ("Add"): see `questions.md`.

### Desktop (admin)
`page/dashboard.yaml` ("Dashboard", first in the menu): a row of `stat` tiles with the same
four attention counts (stats over the filtered tables, which count the table's total), a
`chart` stacked_bar over `group_cost_month` (`x: month`, series fuel_cost, service_cost,
other_cost, `refresh_interval: 300`), and a list over `fleet_status_count`. Plain components,
no custom view.

### API
`api/fleeto.yaml` entities: `fleet_status_count`, `group_cost_month` (read only; filters
`group`, `month`). Filters the tiles need on existing entities: `issue.status`,
`issue.is_overdue`, `service_reminder.status`, `renewal.status`, `renewal.vehicle`,
`inspection_answer.failure_status`, `vehicle.status`, `vehicle.current_operator`,
`vehicle.is_archived`, `vehicle.group`, `work_order.assigned_to`, `work_order.is_completed`,
`issue_assignee.contact`.

## Scenario
None: the dashboard reads; no action or hook computes a number. Checks:
- Each count equals the list it opens (`run_data_script`: the filtered count vs the list
  screen's total) as admin and as the demo manager (Tennessee).
- `group_cost_month` summed over groups for a month equals `vehicle_cost_month` summed over
  vehicles for that month (`run_data_script`).
- `fleet_status_count` summed equals `vehicle` not archived, per status.
- Access: `access_test_run` cases in `tests/access/` — the demo manager reads only Tennessee rows
  of `fleet_status_count` and `group_cost_month`; technician and driver read none.

## Decisions during build (implementer, 2026-12-15)
- **SurrealDB nests selects only so deep** ("Exceeded query recursion depth limit"). 04's
  `vehicle_cost_month` already failed its `count()` (the API's `total`): its service cost repeated
  the service total formula four levels deep. Rewritten as one `{ LET …; RETURN … }` block, and its
  no-args month list as "each of the last 745 days floored to its month" (shallower). Same numbers
  as before (checked per vehicle for Nov 2026), and `count()` now works (480 rows = 20 × 24).
- **`group_cost_month` is standalone, not `base: vehicle_cost_month`**: the base's selects wrapped
  in two more exceed the nesting limit. It builds group × month rows itself with the same sums
  (through each entry's `vehicle.group`) and the same distance rule per km vehicle. Extra columns:
  `month_label` ("Nov 2026"), `cost_per_km`, `total_display` ("€32181"), `cost_per_km_display`
  ("€31.35", "—" under 1 km), used by the desktop stats (a stat shows a cell as delivered). Cost
  per km = Σ total / Σ km of km vehicles (no `km_cost` split: every vehicle here is km).
- **Arg `fleet: "yes"`** on `fleet_status_count` and `group_cost_month` sums every group into one
  row per status / month (group empty), for the admin's desktop tiles. A limited manager reading
  it gets no rows (the rule hides rows without a group: fail closed); the web sums the per-group
  rows instead.
- `fleet_status_count` lists every status × group pair (zeros included, plus a "no group" row per
  status), so a status with no vehicles stays on the tile; the web sums per status.
- Role rule: `datasource/fleeto.yaml` gains `vehicle_reports` (joined to `vehicle_scoped`:
  `<string> vehicle.group INSIDE [...]`) and `group_reports` (`fleet_status_count`,
  `group_cost_month`, `report_expense_type`: `<string> group INSIDE [...]`); technicians and drivers
  get `nothing` on all of them; a limited manager without group ids gets nothing. `explain_access`
  as the demo manager shows the condition on each query table's outer select (checked
  `vehicle_cost_month`, `report_expense_type`, `report_inspection_failures`), and reads return
  only Tennessee rows for all 13 tables.
- Desktop: `page/dashboard.yaml` (first in the menu): eight count stats (open / overdue issues,
  service reminders overdue / due soon, renewals overdue / due soon, inspection failures to
  review, vehicles assigned), each the same filter as the list it opens; the stacked bar of the
  last 6 months (fuel and energy, service, other); last month's total and cost per km; vehicles
  per status. API: `fleet_status_counts`, `group_cost_months` entities (read only).

### Cross-checks (real imported data, 2026-12-15)
- `group_cost_month` (fleet) Nov 2026 = €32,181.01, 1,026.6 km = Σ `vehicle_cost_month` Nov
  (€32,181.01, 1,026.6 km) = Σ of its 10 groups' rows (€32,181.01). Cost per km €31.35.
- `fleet_status_count` (fleet): Active 18, In Shop 2, Inactive / Out of Service / Sold 0 (Fleetio
  shows 18 / 2); the 20 vehicles not archived.
- Demo manager (Tennessee, 2 groups): `fleet_status_count` 10 rows (Active Tennessee 1, Nashville
  3, In Shop Tennessee 1), `group_cost_month` 12 rows (2 groups × 6 months), Nov: Tennessee
  €2,533.61 + Nashville €4,881.88.
- Timing alone: `fleet_status_count` 2 ms, `group_cost_month` fleet 105 ms, per group 149 ms. On
  the dashboard's first open (11 tiles at once) the query log shows 520–590 ms for each of these,
  as for the plain tables opening beside them (vehicle 473 ms, renewal 350 ms): contention, not
  the query.

### Web (layers 4–5, 2026-12-15)
- `/` is the role's home (`web/fleeto/src/pages/Home.tsx`): admin/manager "Fleet overview",
  technician "My work", driver "My vehicles" with Add fuel / Report issue / Start inspection
  (preselecting the vehicle when the driver has exactly one). Components in
  `components/Dashboard.tsx`, every state in `/gallery` (section "Home tiles", "Monthly cost",
  "Cut-over check").
- Counts use `useCount` with the list's own filter; each number links to its list
  (`/issues?tab=open|overdue`, `/service-reminders?tab=overdue|due_soon`,
  `/vehicle-renewals?tab=…`, `/inspections/failures?tab=needs_action`, `/vehicles?tab=assigned`,
  `/vehicles?status=…`). The group picker narrows issues, reminders, vehicles, statuses and costs
  by the group and its subgroups (`in` over their ids); renewals and inspection failures have no
  group filter in the API, so they stay fleet-wide and say "all groups" (partly). A limited
  manager gets no picker: `sign_in` now also returns `limited`.
- Cost colours (dashboard, vehicle Cost card, reports, desktop chart): fuel and energy #0d9488,
  service #d97706, other #6366f1 (the dataviz validator: lightness, chroma, CVD ΔE 12.5, contrast
  ≥ 3:1 all pass; the old #0f766e / #f59e0b failed chroma and contrast). One stacked bar per month,
  hover shows the parts, an aria label lists every month's total.
- Home first load as the admin (browser, warm, after sign-in): sign-in to first paint 81 ms,
  every tile settled 2.1 s. 13 queries for the page (one per tile; fleet_status_count and
  group_cost_month twice: the view and its count). Slowest under that load: group_cost_month
  1.67 s, fleet_status_count 1.52 s, notification 1.41 s; alone they take 157–192 ms and 6–7 ms,
  so the 2 s is the tiles queueing on one SurrealDB (other agents' tabs were also open). Over the
  1 s budget: a cached per-group cost table (or fewer correlated sums) is the next step if the
  user finds the home slow; recorded, not done.
- Seen on the API feed while walking: one "no run" refusal when a stored run id outlived its
  session (useRun forgets it), and `import_runs` / `import_errors` background-query warnings from
  the Migration and Cut-over pages' import_area_status (64 a minute; pre-existing on Migration).
- Screenshots: `docs/screenshots/12-admin-home.png`, `12-manager-home-tennessee.png` (Tennessee
  only: 5 vehicles, no group picker), `12-technician-my-work.png`, `12-cutover-check.png`.
