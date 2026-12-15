# Recalls

Covers "Recalls list", "Recall to issue / work order" and "Recalls import". Studied 2026-12-15:
/recalls in the trial account (263 sample recalls) and the issues made from them (#8, #9).

## What the user sees
- **/recalls** "Recalls": tabs All, Needs Action, Open, Resolved, Acknowledged; quick filters
  Vehicle, "Recall NHTSA Campaign Number"; Filters; paging "1 - 50 of 263"; sorted by vehicle.
  Columns: Vehicle, Issued At ("04/26/2023"), Summary ("Daimler trucks north america, llc (dtna)
  is recall…"), Status (Needs Action…), Issue, Manufacturer Campaign Number ("FL971"), NHTSA
  Campaign Number ("23V299000").
- Fleetio fills the list itself from the US NHTSA database by each vehicle's VIN. The same
  campaign appears twice for one vehicle (BSA101TRNS: 25V601000 and 25V603000 twice each).
- An issue made from a recall: summary "[Recall] <summary>", Source column "Recall #21V007000";
  resolving it resolved the recall (#9).

## What the API shows
- No `recalls` endpoint (404). Issues made from recalls are ordinary issues (summary prefix
  "[Recall]"); nothing links them to a campaign in the API.

## Anti-patterns
- Duplicate campaign rows per vehicle: ours has a unique (vehicle, campaign) pair.

## What Vantage already does
- List, tabs as filters, binder, live updates.

## Our design
A **manual recall table** (Q-05-7): the user's fleet is in the EU, and NHTSA covers US vehicles
only; no free EU recall feed by VIN exists (the EU Safety Gate lists campaigns by make and model,
not VIN). The fleet manager records a recall from the manufacturer's letter or dealer.

Table `recall`: vehicle (→ vehicle, required), campaign_number (string, required: the
manufacturer's or authority's number), authority_number (string, e.g. NHTSA "23V299000" or a
KBA reference), issued_at (date), component, summary (required), consequence, remedy, status
(`needs_action` / `open` / `resolved` / `acknowledged`, default needs_action; labels Needs action,
Open, Resolved, Acknowledged; colours red, amber, green, grey), issue (→ issue), conventions.
Unique (vehicle, campaign_number): hook refuses "<vehicle> already has recall <campaign>".

Actions:
- `create_issue_from_recall` (row action, `when: row.issue == ()`, label "Create issue"): calls
  `save_issue` with summary "[Recall] <summary>", description = remedy, origin recall, priority
  High; sets `recall.issue`, status `open`.
- `acknowledge_recall` (row action, `when: row.status == "needs_action"`, label "Acknowledge"):
  status acknowledged (the recall doesn't apply or will be done elsewhere).
- `add_recall_to_vehicles` (toolbar; form: campaign fields + a list of vehicles, or "all vehicles
  of make/model/year"): one recall row per vehicle, skipping vehicles that have it. One letter
  usually covers several vehicles.
- Issue actions move the recall: resolve → resolved, close → acknowledged, reopen → open, delete
  → needs_action (issues.md).

Who: admin and manager record and act; technician creates issues from recalls; driver reads.

Import: **none** — Fleetio's API has no recalls (feature "Recalls import": postponed, Q-05-7).
Imported issues with "[Recall]" summaries keep origin `recall` without a recall row.

Screens: **Recalls** list (Fleetio's tabs and columns), recall form, vehicle profile tab
"Recalls" (when any), a "Needs action" count on the dashboard later (12).

## Scenario
`tests/scenarios/issue.yaml`, scenario `recall-to-issue`: create the issue (recall open), a
duplicate campaign for the vehicle refused. The recall moving with resolve / close / reopen uses
the same code path as faults (scenario `lifecycle`).
