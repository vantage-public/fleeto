# 12 Dashboard: questions

## Open

## Answered (by default, user away)
- Q-12-1 (Which tiles, /dashboard): Fleetio shows about 18 widgets. Default: the few that ask
  for action or show fleet health: open issues, service reminders, renewals, inspection
  failures to review, vehicle status, assignments, monthly cost (one stacked chart) with last
  month's total and cost per km. → dashboard.md
- Q-12-2 (Left-out widgets, /dashboard): inspection failure-rate and submissions charts,
  overdue inspections from schedules, faults tiles, latest meter readings, recent comments,
  vehicle locations, ROs needing approval, the "Add" widget catalogue. Default: not built (each
  record keeps its own comments; faults come with telematics). Bring back any one on request;
  each is a count or a small query table.
- Q-12-3 (Service reminders count, /dashboard): Fleetio counts vehicles ("6 Vehicles Due
  Soon"); its list counts reminders. Default: count reminders, so the number matches the list.
- Q-12-4 (Home per role): Default: admin and manager get the fleet overview; technician "My
  work" (my open work orders and issues); driver "My vehicles" (02) with Add fuel, Report
  issue, Start inspection buttons.
- Q-12-5 (Cost period on the home): Default: the last 6 months in the chart; the stats show the
  last complete month (not the partial current one).
- Q-12-6 (Cut-over freshness, migration page): Default: the final full re-import must have
  finished within 24 hours, with no failures and no missing rows, in every area.
- Q-12-7 (Rows deleted in Fleetio): a full re-import can't see deletions, so Fleeto may hold
  more rows than Fleetio. Default: shown as a note, not blocking; nothing is deleted
  automatically.
- Q-12-8 (After the switch-off): Default: nothing in Fleeto switches itself off; the ready
  banner lists the steps (export Fleetio data for the records, cancel, remove the API key).

## Postponed
- Q-12-9 (Recent comments / activity feed): is a cross-record "what happened today" feed
  wanted on the home? Left out by default; ask when the user is back.
