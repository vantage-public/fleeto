# 13 Standard reports: questions

## Open

## Answered (by default, user away)
- Q-13-1 (Which reports, /reports): Fleetio has 39. Default: ten summaries a fleet manager
  opens monthly (R1–R10 in notes/common.md); list-type reports are replaced by "Export CSV" on
  the list screens; the rest on request, each one more query table.
- Q-13-2 (Who sees reports): Default: admin and manager (a group-limited manager sees their
  group only); technician and driver none. Fleetio's Technician and Operator roles have no
  report access by default.
- Q-13-3 (Saved reports, Favorites, Share): Default: not built; filters live in the URL, so a
  bookmark or a shared link reopens the same report.
- Q-13-4 (Day boundaries): Default: periods are UTC days. A fill-up at 00:30 Riga time on 1
  December counts in November. Change to the company's time zone if it matters.
- Q-13-5 (Notifications delivery, named in chunk 13's row of chunks.md): Default: not in this
  chunk; 07's `notification` outbox and the app inbox stay the only channel until the user
  picks email or SMS.
- Q-13-6 (Default period): Fleetio opens most reports on the last 30 days. Default: last
  complete month, since the reports are used monthly; presets give "Last 30 days"-like choices
  (This month, Last 3 months).
- Q-13-7 (Cost per km distance): Default: distance from meter readings (all sources), not from
  fuel usage, in every cost-per-km figure (dashboard, R1, R2, 04's vehicle Cost card); 04's
  `vehicle_cost_month.distance` changes accordingly.
- Q-13-8 (Charging in fuel cost): Default: R1/R2 "Fuel and energy" = fuel + charging; R4 Fuel
  summary is litres only.
- Q-13-9 (Personal fuel entries): Default: counted in every cost, as 04 decided (Q-04-5).
- Q-13-10 (Group subtotals): Default: "Group by: Group" with header rows and subtotals on screen;
  the CSV has one row per vehicle with a Group column.

## Postponed
- Q-13-11 (Monthly report by email): would a fleet manager want R1 emailed on the 1st? Needs a
  delivery channel (Q-13-5); ask when the user is back.
