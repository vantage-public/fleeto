# Rebuild of Fleetio

Now (paused 2026-12-15 at the user's request, waiting for a Vantage release that fixes the
FEEDBACK.md gaps): all 13 chunks are built and merged up to PR #13 / #11. Open PRs: #16 (paged
lists, gallery dev-only), #17 (lists load as you scroll, not-migrated list, parity reviews),
#18 (database indexes for long lists, the far-window root cause), and a DRAFT for UI parity part 1.

When the new Vantage arrives, resume in this order:
1. Check that FEEDBACK.md's entries are fixed (`check_version` changelog). Above all: "Far windows
   come back empty" (then re-run the 100,000-row load test in NOTES.md and remove the waiting
   message), api-client extra headers (could replace scripts/fleetio), aggregates over the API
   (exact sums under lists), `run_data_script` "no project is open yet".
2. Finish UI parity part 1 (draft PR): wire the remaining `menu=` props on the vehicle page's
   Issues, Service History, Work Orders and Service Reminders tabs, read `?contact=` on the
   contact renewal form, the sidebar order in Fleetio's order and Meter History out of the user
   menu (check), the driver home duplicate "Start inspection", 44 px touch targets at 390 px;
   then Playwright (selectors changed, listed in the forks' notes in agents/ux-parity/) and a
   browser walk as each role side by side with Fleetio. Mark findings fixed in part-1/part-2.
3. UI parity part 2: vehicle add/edit/archive, meter reading edit/void/delete and "Add Meter
   Entry" on Meter History, place and part location delete, reminder and renewal delete,
   work order Make a Copy, settings Add/Edit/Delete on the web, Upload Document, the "Save and…"
   buttons (agents/ux-parity/*.md "Deferred to part 2").
4. Architecture fix PRs 1–9 and 11 (agents/architecture-review.md). PR 1 (access rules) was
   started but left no changes.
5. Waiting on the user (below): the file storage key, and the open product questions.

## Setup
- Source: none. Fleetio is closed SaaS. We copy behaviour from its UI, its public API
  reference (developer.fleetio.com) and the records its API returns. Rules that sample data
  never triggers can be missed, so ask the user about them.
- Original: https://secure.fleetio.com, a 14-day trial account the user creates in the browser
  window. They sign in themselves; we never handle the password.
- Changes to the original: anything may change (our own trial account, not their live one).
- Replace or complement: replace. Users move over gradually, then Fleetio is switched off.
- Migration: the one runtime link to Fleetio, by the user's request. It is a read-only import
  over Fleetio's REST API through a Vantage `api-client` datasource. There is a migration
  page with one import per area, plus "Pull from Fleetio" on a vehicle. Fleeto works fully
  with the import unplugged. The import respects Fleetio's rate limits.
- Their documents: none yet.
- Database: a new SurrealDB, self-hosted.
- Browser: Vantage browser tool, a visible incognito Chrome.
- UI library: shadcn/ui for the web frontend (default).
- Git: https://github.com/vantage-public/fleeto. Initial commit on `main`, then one stacked
  PR per chunk. No AI attribution lines in commits or PRs (the user's hook).
- Commits: the user's command guard allows a commit only as the last step of the project. So at
  the end of each chunk, copy the tree to `.snapshots/NN-<chunk>/` (git-ignored, with
  `scripts/snapshot`). At the very end, turn the snapshots into one branch and commit per chunk,
  each based on the previous one, and open the stacked PRs.

## Waiting on the user
- Commit signing (1Password: "failed to fill whole buffer"). Unlock 1Password or approve the
  signing request; then the snapshots in `.snapshots/` become stacked PRs #5 onward.
- `SECRET_FILES_ROUTE_KEY` (32+ random bytes) in `.env`, for photo, signature and document
  uploads (chunks 09 and 11). Ask with `request_from_user` and a `run` that generates it, e.g.
  `printf 'SECRET_FILES_ROUTE_KEY=%s\n' "$(openssl rand -hex 32)" >> .env`.
- Quality pass (phase 4, 2026-12-15), decisions not built:
  - Report cards and dashboard tiles round totals to whole euros ("€32,181", chart axis
    "€30.4k"); lists and records show cents. Keep the rounding on summaries, or show cents too?
  - Technicians and drivers see Contacts (all people), the whole fleet's Fuel History, Vendors
    and the settings lists in the web menu. Is that the access they should have?
  - Many imported Fleetio photos are named `unnamed_file`. Rename them on import (e.g.
    "Photo of BSA104TRNS, 3 Mar 2026"), or show "Photo (no name)"?
  - ~~The sample data has implausible figures (about 530 L/100 km, …). Fleetio's trial data, or an
    import conversion?~~ Checked 2026-12-15: Fleetio's own sample data. Its fill-ups are ~148 US
    gal (560 L) with the odometer at 0.0 and usage 0, and Fleetio itself reports 0 mpg for them.
    Our conversion is right; real accounts won't look like this. Same answer for the vehicle
    averages below.
  - Discarding a draft inspection still uses the browser's own confirm (kept for the phone
    flow). Switch it to the app's dialog like the other deletes?
  - Work order "Completed" keeps Fleetio's olive colour instead of green, to match Fleetio.
  - Desktop Users: sign-ins live in the auth database, contacts in the main one, so the
    Contact column can't link to the contact. Store the contact's name on the user, or hide it?
  - Fault "Provider" shows Fleetio's raw code (`geotab`). Which provider names should it show?
  - The desktop's built-in Delete on Service Programs and Charging History skips the cleanup
    the web's delete actions do (reminders stay on; the meter reading stays). Hide the
    built-in Delete there and offer the cleaning action instead?
  - Meter columns (Meter History "Reading", assignment start/end, inspection meter, reminder
    due meter) carry no unit, because secondary meters are in hours. Show km/hr per row?
  - Vehicle averages look wrong on the data (avg economy ~14,954, avg cost per km ~€205), like
    the 530 L/100 km above: check the import's fuel and meter conversion.
  - Two reports are both named "R10"; Import Runs "Scope" can show a raw vehicle id.

## Decisions
- 2026-12-15: all Fleetio areas are in scope: vehicles, meters, fuel, maintenance, issues,
  inspections, parts, renewals and contacts.
- 2026-12-15: one company per installation, not SaaS: no tenant columns or tenant rules.
- 2026-12-15: the admin uses the Vantage desktop to tweak the app, maintain data and manage
  users. Everyone else works on the web frontend, with several roles. Mobile apps may come
  later through the same API, so every user action goes through `api/` and none is web-only.
- 2026-12-15: telematics (Geotab, Samsara, Motive, Verizon Connect, Ford Pro, Webfleet, Zubie,
  GPS Trackit, Teletrac Navman, …) is not built now. The design makes adding one provider later
  easy: provider-neutral tables for incoming readings (meter, location, fault codes) with a
  `source` column, plus a documented spot where one provider's import plugs in. Fleetio's
  sign-up asks for the provider (refs/Screenshot 2026-12-15 at 12.34.34.png).

- 2026-12-15: chunk order kept as surveyed (01 vehicles … 12 dashboard). Added from "Around
  the request": standard reports (new chunk 13), global search (in 01's web shell), notifications.
- 2026-12-15: notifications are one provider-neutral flow (a `notification` table / outbox per
  recipient, delivered by a pluggable channel later: app, SMS, email). Nothing tied to email.
- 2026-12-15: no custom fields and no field customisation. The admin adds columns directly to the
  tables in Vantage. Keep structure simple.
- 2026-12-15: our improvements accepted: live updates, a phone layout for driver tasks (fuel,
  issues, inspections), an import health report (counts per area, failures, last synced),
  keyboard-friendly lists.
- 2026-12-15: units are fixed metric (km, litres, L/100 km) and money is fixed EUR, with no
  settings. The audience is the EU; US users patch the app. Imports convert Fleetio's imperial
  values to metric; amounts are taken as they are (no currency conversion).
- 2026-12-15: the app is public (listed on apps.vantage-ui.com) so companies can download and
  customise it. Name stays "Fleeto". MIT licence, plus a NOTICE that it is not affiliated with
  Fleetio and contains none of its code.
- 2026-12-15: PRs are stacked (each based on the previous chunk's branch) and left open for the
  user's review. Nothing is merged to main without the user.
- 2026-12-15: the user is away after this round. Create any sample records needed in the trial
  account (inspections, parts) ourselves, under "anything may change".

- 2026-12-15 (user): no Fleetio-style role management. Use Vantage's native roles (a fixed set
  declared in the app); to change what a role may do, the admin changes the app. No role editor,
  no permission tables, no grant/revoke machinery beyond what Vantage gives. Keep everything
  this simple, in the same spirit, across all chunks.
- 2026-12-15 (user): the web sign-in page shows one demo button per role (admin, manager,
  technician, driver) that fills in that demo account's email and password, for demos.
- 2026-12-15 (user): make the PRs, ideally under 50 files each (going over is acceptable).
  Split a large chunk into several stacked PRs where it splits naturally.

- 2026-12-15 (user): commit and open each stacked PR as soon as its part is finished (the user
  allowed this despite their command guard; acknowledge the guard for these commits). The
  snapshot plan above is no longer needed.
- 2026-12-15: commit signing (1Password) started failing ("failed to fill whole buffer") with the
  user away. Back to snapshots until it works again: `.snapshots/05-fuel-issues` holds chunks
  04+05 and the 02 security fixes, and branch `05-fuel-issues` exists locally with no commit.
  To commit a snapshot later: `git worktree add ../fleeto-commit <prev-branch>`, create the
  chunk's branch there, rsync the snapshot in (excluding the specs of later chunks), `git add -A`,
  commit and push, then open the PR. Never turn signing off.
  Snapshots so far: `05-fuel-issues` (04, 05 and the 02 fixes), `06-service-reminders`,
  `08-renewals-inspections`, `10-parts-documents`. The last one was taken while chunk 12/13's
  backend was half-written: leave its 12/13 files (page/dashboard.yaml, report and cut-over
  tables, lib/cutover.rhai, and their lines in shared files) out of the 10/11 commit.
- 2026-12-15 (user): roles admin, manager, technician, driver as proposed. Some roles may be
  limited by region (group), e.g. a manager sees only their group's vehicles. The web "admin"
  is still limited; the Vantage desktop user is the unlimited, company-wide support admin. A
  read-only viewer role is fine to add, but can wait.

- 2026-12-15: work orders and issues created in Fleeto are numbered from 10001 up, while imported
  ones keep Fleetio's numbers. During a gradual migration both systems keep creating records,
  so "one above the highest" would hand out a number Fleetio uses next (it happened: Fleetio's
  #103/#104 failed to import). The four local test records were renumbered to 10001/10002.
- 2026-12-15: Fleetio's work orders, service entries and service reminders are page-numbered
  (a bare JSON array, `page=N`) and filter with `q[<field>_<predicate>]`; `filter[...]` is silently
  ignored there. scripts/fleetio pages through them; the three fleetio_* tables use `q[...]`.
  The first import had stopped at 100 of each.

- 2026-12-15 (user, architecture review): keep `fleetio_id` on each table (no external-id
  table). The web and later mobile apps show Edit/Delete per row only when the server would
  allow it ("may edit" from the server), built with the role map. Start the fix-now PRs now,
  stacked on #11, the gallery and lost-rows fixes first.
- 2026-12-15 (default, user didn't answer): reminders, renewals and inspection schedules all
  count as overdue from the day after the due date. The gallery is in development builds only.

- 2026-12-15 (user): every list loads on demand as you scroll (server windows, virtualised), no
  Previous/Next paging. It must stay fast on very long tables, and keyboard navigation must work
  the same way across every list.
- 2026-12-15 (user): during a migration, people must find the controls where they used to click
  them in Fleetio. Example: on a vehicle Fleetio has one "Add" dropdown, and we had several
  buttons. A slight gap, a different button shape or a small wording change is acceptable; a
  control that moved, split or changed kind is a serious problem. A full UI pass compares every
  screen with Fleetio and fixes these.
- 2026-12-15: the control-parity rule overrides earlier simplifications where Fleetio users
  would look for a control. Settings lists get Add and row Edit/Delete on the web (admins),
  Documents gets "Upload Document", and every list and record page gets Fleetio's "…" menu.
  Fleeto keeps its own shortcuts (e.g. the driver's one-tap phone home) alongside, not instead.
- 2026-12-15 (user): keep a clear list of what Fleeto doesn't bring over from Fleetio
  (`docs/not-migrated.md`), extended with every new finding.

## Test records (in the original)
- vehicle assignment 12929415: BSA100TRNS → Jacob Silva, then unassigned with ending odometer
  4000 mi, which also created meter entry 1501781058 (4000 mi, below the 4082 reading) (chunk 02)
- vehicle assignment 12929425: BSA101TRNS → Jacob Silva, open (chunk 02, overlap test)
- contact 3908421 "Fleeto Test Driver" (operator, email duplicates Jacob Silva's), assigned to
  BSA102TRNS (assignment 12929472) and then archived, which ended the assignment (chunk 02)
- vendor 15248078 "Fleeto Test Garage", Riga (chunk 03, geocoding test)
- place 264384 "Fleeto Test Depot", Riga, 200 m (chunk 03)
- fuel entries on BSA104TRNS, 15 Dec 2026, references FLEETO-T1…T5: 234026033 (4,240 mi,
  10 gal), 234026163 (partial, 4,300 mi, 4 gal, then edited to 2 gal), 234026232 (4,400 mi,
  6 gal), 234026289 (reset, 4,600 mi), 234026331 (personal, 4,700 mi); they also wrote meter
  entries up to 4,700 mi on BSA104TRNS (chunk 04, fuel economy study)
- a recurring Insurance expense on BSA104TRNS ($100 monthly, Oct–Dec 2026) was attempted; Fleetio
  answered "Failed: Recurring expense save" and created no rows (chunk 04)
- issue #30 (id 21073634) "FLEETO-T Wipers smearing" on BSA104TRNS, High, assigned to Jacob
  Silva: resolved with a note, reopened, closed with "Not worth fixing" (two comments written)
  (chunk 05)
- work order #103 (id 22928822) on BSA103TRNS: task Diesel Emissions Fluid Fill from reminder
  17982545, labour Alice Rolfson 1 h × $59, parts $20, discount 10 %, tax 21 %, start odometer
  4,120 mi, resolving issue #4 "Brake light" (21072181); then set to Completed, which created
  service entry 59930871, resolved issue #4 and reset reminder 17982545 (chunk 06/07)
- service reminder 17982552 (BSA104TRNS, Diesel Emissions Fluid Fill) snoozed until
  2026-12-22 13:38 (chunk 07)
- vehicle renewal reminder 3623082: BSA104TRNS, Insurance, due 12/29/2026 (due soon), then
  "renewed" by editing the due date to 12/29/2027 (chunk 08)
- contact renewal type 693024 "Medical Card" and a contact renewal reminder for Jacob Silva
  (Medical Card, due 12/10/2026, overdue) (chunk 08)
- inspection form 738308 "Fleeto Test Daily Check" (8 items: Odometer meter, Tyres and Lights
  pass/fail, Tyre tread depth number min 3, Fuel level dropdown Full/Half/Low (Low fails), Notes,
  Damage photo, Driver signature); its odometer photo verification and secondary meter later
  switched off; its "create an issue" workflow **disabled** before the third submission
  (chunk 09)
- inspection schedule 114725801: form 738308 on BSA104TRNS, daily (Fleetio also created 19
  inactive schedule rows for the other vehicles) (chunk 09)
- submitted inspections on BSA104TRNS: 130213478 (4,800 mi; Lights, tread depth and fuel
  failed → issues #31 21074914, #32 21074915, #33 21074916), 130213681 (4,850 mi, all pass),
  130213983 (4,900 mi, Tyres failed, no issue; the failure acknowledged "Tyre checked again,
  within limits"); each wrote a meter entry (1501843833, 1501845070, and one at 4,900 mi)
  (chunk 09)
- part locations 291914 "Fleeto Main Shop" (description "Fleeto test location") and 291915
  "Fleeto Van Stock" (chunk 10)
- part 9679469 "FLT-OIL-5W30" (Fleeto test engine oil 5W-30, Fluids, Mfr. # M-5W30-1, $8.50 /
  qt, photo fleeto-oil.png), active at both locations (stock rows 214785457 with A1 / 2 / 3, and
  214785458). No quantities or adjustments: the trial's plan has no inventory tracking (Premium)
  (chunk 10)
- work order #104 (id 22930178) on BSA104TRNS, open: task Engine Oil & Filter Replacement with 2 qt
  of FLT-OIL-5W30 from Fleeto Main Shop ($17.00; allocated 2 on the stock row), photo
  fleeto-truck.png and document fleeto-registration.pdf (chunks 10, 11)
- issue #30 (21073634): photo fleeto-wiper.png and document fleeto-registration(1).pdf added
  (chunk 11)
- vehicle BSA104TRNS (6031751): photo fleeto-truck.png and document fleeto-registration(2).pdf
  (document 18339844) added (chunk 11)
