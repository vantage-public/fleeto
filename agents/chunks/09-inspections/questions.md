# 09 Inspections: questions

## Open
- none

## Answered (by default, user away)
Decided 2026-12-15 from `agents/README.md` decisions ("keep things simple", phone layout for
drivers) and what the trial shows. Review and overrule any of them.

- Q-09-1 (Form templates): Fleetio offers 8 pre-loaded templates (DVIR simple / full, MOT,
  accident report, trailer, forklift, …). → **One seeded "Daily vehicle check"** plus a
  **Duplicate** action; no template library.
- Q-09-2 (Location exception tracking, Inspection Settings thresholds): on by default in Fleetio.
  → **Not built.** The phone's position is stored on submit when allowed and shown on the
  detail; no alerts, no settings page.
- Q-09-3 (Show open / resolved issues, sign-off of resolved issues before a new inspection):
  → the inspection screen **lists the vehicle's open issues read-only**; no sign-off step.
- Q-09-4 (Meter item options: require secondary meter, require meter photo): both on by default
  in Fleetio and they blocked a web submission. → **Not built**; one primary meter reading per
  form.
- Q-09-5 (Schedules): Fleetio's builder is time-only (Daily / Weekly / Monthly / Yearly, every
  N) with rules by attribute and manual overrides. → **Time only**, one row per vehicle and
  form; "schedule many" fills vehicles by type / group once (no live rule); "Skipped" shown as
  "N days overdue". Notices to the vehicle's current driver plus admins / managers when due
  soon / overdue, daily scan, as 07. Meter-based inspection schedules: not built (service
  reminders cover meter intervals).
- Q-09-6 (Import): Fleetio's v1 API returns no form items and no acknowledgements. → forms and
  items are **rebuilt from submissions**; forms never submitted must be recreated; imported
  failures without an issue show Needs action.
- Q-09-7 (Printable report): Fleetio's "Print" prints the page. → **A print stylesheet on the
  detail page** (browser print / save as PDF); no server-side PDF.
- Q-09-8 (Who submits): Fleetio's Operator "submits inspections". → **every role** can start and
  submit; drafts are private to their inspector; drivers see only their own inspections;
  acknowledging and creating issues from failures: admin, manager, technician.
- Q-09-9 (Workflows: "if an item passes / fails / form is submitted → action"): → **one form
  switch "Create an issue for each failed item"** (on). Other workflow actions not built.
- Q-09-10 (Signature): Fleetio's web asks to type the name; its app draws. → **drawn on the
  phone** (PNG) with the signer's name.
- Q-09-11 (Prevent use of stored photos): → **not enforced**; the phone opens the camera first
  (`capture="environment"`), the gallery stays possible.

## Postponed
- Q-09-2b (Inspection Settings page, /account/inspection_settings/edit): it holds only the
  location-exception thresholds. Default: not built with Q-09-2; the feature row stays
  `postponed` until the user confirms nobody relies on location exceptions (only the user can
  make it `won't`).
