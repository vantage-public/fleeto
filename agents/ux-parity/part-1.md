# UX parity review, part 1: Home, Vehicles, Fuel, Expenses, Issues, Inspections, Contacts, Vendors, Places, search, user menu, sidebar (2026-12-15)

Reviewer: UX reviewer agent. Fleetio trial (secure.fleetio.com/401be5530b) beside the Fleeto web app
(http://127.0.0.1:51426), both at 1360×860, signed in as Admin (Fleetio: the owner). Driver
checked at 390 px and Technician at 1360 px. Same records where both have them: BSA104TRNS
(Fleetio 6031751 / ours vehicle:f6031751), BSA105TRNS, Jacob Silva, Fleeto Test Depot.
Screenshots in `agents/ux-parity/shots/` (git-ignored).

The rule (agents/README.md, newest decisions): a slight gap, a different button shape or a small
wording change is fine. A control that moved, split, merged, changed kind or disappeared is
severity 3 or 4.

Verdicts: **same**, **wording**, **moved**, **split**, **merged**, **kind** (changed kind),
**missing**, **extra** (ours only).

## 1. Shell: sidebar, top bar, search, user menu

| Fleetio (where, kind, label) | Ours (where, kind, label) | Verdict | Sev |
|---|---|---|---|
| Sidebar order: Dashboard, Vehicles, Inspections, Issues, Reminders, Service, **Contacts, Vendors**, Parts & Inventory, Fuel & Energy, Places, Documents, … Reports near the bottom, Settings at the foot | Home, **Reports**, Vehicles, Inspections, Issues, Reminders, Service, Parts, **Vendors**, Fuel & Energy, Places, **Contacts**, Documents, Settings lists, Migration | moved (Contacts goes from 7th to 12th; Vendors drops below Parts; Reports goes to the top) | 3 |
| Sidebar sections are collapsible trees (Vehicles ▸ …) | Section headings always open | kind (minor; everything is visible) | 1 |
| "Parts & Inventory" ▸ "Parts List" | "Parts" ▸ "Parts" | wording | 1 |
| Settings: one "Settings" link at the foot, which opens the settings pages (Groups, Statuses, Types, …) | A SETTINGS section in the sidebar with six links | moved (findable; the extra links lengthen the menu) | 2 |
| Top bar "+" quick-add dropdown: Add to Work Order, Find a shop, Vehicle, Service Entry, Fuel Entry, Issue, Contact, Meter Entry, Import Data | none | missing | 3 |
| Search box with a scope dropdown "All ▾" (All, Vehicles, Contacts, Service Entries, Vendors, Parts, Issues, Fuel Entries, Inspections, Work Orders, Service Reminders, Vehicle/Contact Renewal Reminders, Places, Documents); results grouped under headings with "More" per group; ⌘K and "/" shortcuts | Search box with no scope; one flat list with a type tag on the right of each row | kind (scope picker gone; already listed in not-migrated §2) | 2 |
| Bell: notifications | Bell: notifications popover with "Mark all as read" and "See all" | same | 0 |
| "?" help button | none | missing (help) | 1 |
| User menu (avatar): User Profile, Notification Settings, Login & Password, Appearance & Theme, Log Out | User menu: email/role header, **Meter History**, Sign out | merged/odd: "Meter History" doesn't belong in the user menu; profile and password items missing | 2 |
| Account menu (top-left "testing ▾"): Settings, Billing, User Management, Imports, Automations, Sandboxes, profile items, Log Out | none (Import from Fleetio is in the sidebar) | missing (mostly admin/billing, desktop in ours) | 1 |

## 2. Home / dashboard

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| Title "Fleet Overview ▾" (dashboard switcher) | "Fleet overview" (plain) | kind (no saved dashboards) | 1 |
| Group filter "All groups" (header) | "Group: all" select (header) | same | 0 |
| Header "…" More Actions: Copy Dashboard | none | missing | 1 |
| Header "+ Add ▾": New Widget, New Dashboard | none | missing (no custom dashboards) | 1 |
| Refresh "0 minutes ago" / Full screen | none (live updates) | ours better | 0 |
| Tiles: Open Issues (Open / Overdue), Service Reminders, ROs Needing Approval, Overdue Inspections, Critical Faults, All Faults, Vehicle/Contact Renewal, … each number a link | Needs attention: Open issues, Service reminders, Renewals (vehicles + contacts merged), Inspection failures; Fleet: status, assignments; Cost chart; each number a link | merged (two renewal tiles in one; no faults or ROs tiles) | 2 |

## 3. Vehicle List

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| Header "Add Vehicle" (primary button) | none | missing | 4 |
| Header "…" More Actions: Add Multiple Vehicles, Import Vehicles, Import Meter Entries, Add GPS / Telematics Integration, Export Data… | none | missing | 2 |
| Header "Automations" | none | missing | 1 |
| Tabs All / Assigned / Unassigned / Archived, each with a tab menu; "+ Add Tab" | Tabs All / Assigned / Unassigned / Archived | same (no saved tabs) | 1 |
| Filter buttons Vehicle Type, Vehicle Group, Vehicle Status, Filters | Selects Status, Type, Group (and search) | same (order differs: Fleetio Type, Group, Status) | 1 |
| Row checkbox + bulk actions | none | missing | 2 |
| Row "…" menu: View, Edit, Archive | none (row click opens) | missing (Edit, Archive) | 3 |
| Operator cell "Unassigned" is a button: opens Add Vehicle Assignment in place | Operator cell is text | missing (inline assign) | 3 |
| View Settings, Save View, sort | Column sort | same/minor | 1 |

## 4. Vehicle profile (BSA104TRNS)

### Header

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| **"+ Add ▾" dropdown**: Draft Work Order, Add Vehicle Assignment, Add Fuel Entry, Add Expense Entry, Add Service Entry, Add Issue, Add Inspection Submission, Add Work Order, Add Service Reminder, Add Vehicle Renewal Reminder, Add Meter Entry | **Five separate buttons**: Unassign/Assign, Add fuel entry, Start inspection, Report issue, Add meter entry. No entry at all for expense, service entry, work order, draft work order, service reminder, renewal reminder | split + 6 items missing | 4 |
| "Edit" button | none | missing | 4 |
| "…" More Actions: Edit Vehicle Settings, Manage Inspection Forms, Manage Service Programs, Manage Integration Links, Attach Shared Document, Recalculate Fuel Entries, View Record History, Archive | none | missing (Archive above all) | 3 |
| Watch / Unwatch, watchers avatars | none | missing | 1 |
| Header chips are buttons: meter (4,900 mi), status (Active), group (Atlanta), operator ("Unassigned" opens Add Vehicle Assignment) | Plain text; operator is a link to the contact | kind (no inline change) | 3 (operator), 2 (status) |
| — | "Pull from Fleetio" button | extra (migration only; fine) | 0 |
| "Edit Labels" | none | missing (labels on vehicles not built, listed) | 1 |

Bug seen while checking: on BSA105TRNS (unassigned) the header shows "Operator:" with nothing after
it and **neither Assign nor Unassign**. `VehicleProfile.tsx` picks the Assign button only when
`operatorId` is empty; here the vehicle still has an operator id without a current assignment, so
the only way to assign it from the vehicle is gone (severity 4 for that vehicle).

### Tabs

| Fleetio (order) | Ours (order) | Verdict | Sev |
|---|---|---|---|
| Overview | Overview | same | 0 |
| Sensor Data Snapshots | — | missing (telematics, listed) | 1 |
| Service History (2nd) | Service History (6th) | moved within the bar | 2 |
| Inspection History | Inspections | wording + moved | 2 |
| Work Orders | Work Orders | same | 0 |
| Service Reminders | Service Reminders | same | 0 |
| More ▾: Renewal Reminders, Issues, Meter History, Fuel History, Assignment History, Expense History, Recalls, Faults, Location History, Parts History | All tabs in one bar: Meter History, Vehicle Assignments, Issues, Fuel History, Expenses, Renewals, Photos & documents | kind (overflow menu → one long row; fine on desktop) | 1 |
| More ▸ Recalls, Faults, Parts History | — | missing on the vehicle (they exist as global lists) | 2 |
| Right rail: Comments, Photos, Documents panels | "Photos & documents" tab; no comments on the vehicle web page | moved (rail → tab) | 2 |

### Inside the tabs and the overview

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| Overview widgets: Open Issues with "+ Add Issue", "View All", a "Resolve ▾" button and "…" on each issue; Service Reminders with "+ Add Service Reminder" and Resolve; Renewal Reminders "+ Add Renewal Reminder"; Work Orders "+ Add Work Order"; Fuel / Cost / Recalls | Overview: Details, Meter, Cost (12 months), Lifecycle. Open issues etc. only in the tabs, with counts | missing (in-place Resolve and Add links) | 3 |
| Every tab: search, filter buttons, View Settings, and a row "…" menu (Issues: View, Reopen/Resolve, Delete; Meter History: Edit, Void, View Record History, Delete; Fuel: View, Edit, Delete) | Tabs are plain lists; no row menus; Expenses tab has a red "Delete" text button per row; Renewals tab has "Add renewal" and a "Renew" button per row | missing (row menus); kind (Delete as a visible row button) | 3 |
| Meter History tab: Edit / Void / Delete a reading | Read-only list | missing | 3 |

## 5. Vehicle Assignments

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| Header "Add Assignment" | Header "Add Assignment" | same | 0 |
| Scheduler with Day / Week / Month select, Today, ‹ › | Tabs Scheduler / List; Today, Earlier, Later; Week / Month | wording; Day view missing (listed) | 1 |
| Search, Filters, A–Z sort | Vehicle select | same-ish | 1 |
| Record peek on a bar (View / Edit / Delete) | none on a bar (listed in not-migrated) | missing | 2 |

## 6. Meter History

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| Header "Add Meter Entry" | none | missing | 3 |
| Header "…": Import Meter Entries, Export Data… | none | missing | 1 |
| Filters: Meter Date, Vehicle, Meter Type, Void Status, Filters | Source select, Entries (all/counted/void) select | same-ish (no date or vehicle filter at the top) | 2 |
| Row "…": Edit, Void, View Record History, Delete | none | missing (whole edit/void/delete feature is absent from the web) | 3 |

## 7. Fuel History and fuel entry

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| Header "Add Fuel Entry" | Header "Add fuel entry" | same | 0 |
| Header "…": Import Fuel Entries, Find Duplicates, Export Data… | none | missing | 1 |
| Filters Date, Vehicle, Vehicle Group, Filters; Group: None | From/To, Vehicle, Group, Vendor, Fuel type, Flags | same (ours has more) | 0 |
| Row "…": View, Edit, Delete | none; row click opens the entry, which has Edit, Delete, Comment | kind (row menu → detail page buttons) | 3 |
| Entry page: Edit button, "…" (View Record History, Delete), Watch | Entry page: Edit, Delete buttons, Comment | split ("…" → visible Delete) | 2 |
| Form: Save Fuel Entry, Save & Add Another, Cancel; vehicle prefilled from the vehicle | Same three; vehicle prefilled | same | 0 |

## 8. Expense History

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| Header "Add Expense Entry" | Header "Add expense entry" | same | 0 |
| Header "…": Import Expense Entries, Export Data… | none | missing | 1 |
| Tabs Past / Future | Tabs Past / Future | same | 0 |
| Row "…": View, Edit, Delete | Red "Delete" text button per row; **no way to open or edit an expense** (the `/expenses/:id/edit` route exists but nothing links to it; rows don't open) | missing (Edit, View); kind (Delete) | 4 |

## 9. Issues

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| Header "Add Issue" | Header "Report issue" | wording | 1 |
| Header "…": Import Issues, Export Data…; "Automations" | none | missing | 1 |
| Tabs Open / Overdue / Resolved / Closed (+ tab menus, Add Tab) | Tabs All / Open / Overdue / Resolved / Closed | same (+All) | 0 |
| Filters Issue Assigned To, Labels, Filters; Group: None | Search, Vehicle, Group, Assigned, Priority, Source | same (ours has more) | 0 |
| Row "…": View, Edit, Add to Service Entry, Add to Work Order, Get Service at Shop, Resolve with Note, Check service history, Close, Delete | none | missing | 3 |

### Issue page

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| "Edit" button | "Edit" button | same | 0 |
| **"Resolve ▾" dropdown**: Add to Service Entry, Draft Work Order, Add to Work Order, Get Service at Shop, Resolve with Note | **"Resolve" button** that opens an inline note box (= Resolve with Note only) | kind + 3 items missing (Add to Service Entry, Draft/Add to Work Order) | 3 |
| "…": Close, View Record History, Delete | "Close" and "Delete" as separate buttons | split | 3 |
| Watch, Edit Labels | none | missing | 1 |
| Comments in a right rail | Issue timeline card with comment box | same | 0 |
| — | The resolve box shows "Describe what was done…" in red before anything is typed | error shown too early (heuristic 9) | 1 |

Technician on the issue page: Edit, Resolve, Close (no Delete), sensible.

## 10. Faults and Recalls

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| Faults header "…": Manage Fault Rules, Add GPS / Telematics Integration, Export Data…; "Fault Monitoring is on" | none | missing (telematics, listed) | 1 |
| Faults tabs All / Open / Pending / Resolved / Ignored | Same five | same | 0 |
| Faults row "…": View Issue, View Fault Rule | Row buttons "Create issue", "Ignore" | kind (menu → buttons); ours lets you act | 2 |
| Recalls tabs All / Needs Action / Open / Resolved / Acknowledged | Same | same | 0 |
| Recalls row "…": Acknowledge, Create Issue, Check VIN | No rows; text says recalls are recorded on the desktop | missing on web (listed) | 2 |

## 11. Inspections

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| History header "Start Inspection"; "…": Add Inspection Form, Export Data… | "Start inspection" | same | 0 |
| History tabs All / Submissions with Failed Items | Same | same | 0 |
| History row "…": View, Print, Delete | none; inspection page has Print, Delete | kind (row menu → page buttons) | 3 |
| Inspection page: Print link, "…" Delete | Print, Delete buttons | split (Delete out of "…") | 2 |
| Item Failures header "Start Inspection", tabs All / Needs Action / Open Issue / Acknowledged / Resolved | No header button; same tabs; rows have Acknowledge / Create issue buttons | missing (Start Inspection); ours better on the rows | 2 |
| Schedules header "Start Inspection"; "…": Add Inspection Form, Export Data… | Header "Schedule vehicles"; no "Start inspection" in the header | missing (Start Inspection) / extra | 2 |
| Schedules tabs All / Due Soon / Overdue / Skipped | All / Due Soon / Overdue / Inactive | wording (Skipped → Inactive, different meaning) | 2 |
| Schedules row "…": Start Inspection, Skip, Update Schedule Manually, Revert to Inspection Rules, View Skip History | Row "Start" button only | kind + Skip and manual update missing | 3 |
| Forms header "Start Inspection", "Add Inspection Form"; tabs Active / Archived; list/card view | Same two buttons, same tabs | same | 0 |
| Form page: "…" More Actions: Inspection Items, Workflows, Vehicles & Schedules, Title and Settings, Start Inspection, Share Submission Link, Print, Make a Copy, View History, Archive; tabs Inspection Items / Workflows / Vehicles & Schedules | Buttons "Duplicate", "Archive"; Settings card always open; tabs Inspection Items / Vehicles & Schedules; workflow is one checkbox | split; "Start Inspection" from the form missing; Workflows tab merged into Settings | 3 |
| Start Inspection: modal "Select Inspection Form", then the form page where the vehicle is picked | A page "Start inspection": pick the vehicle first, then the form | kind (modal → page) + order reversed | 2 |

## 12. Contacts

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| List header "Add Contact" | "Add Contact" | same | 0 |
| List header "…": Import Contacts, Add Multiple Contacts, Manage User Roles, Manage Record Sets, Manage Password Security, Find Duplicates, Export Data… | none | missing (roles and users are on the desktop, listed) | 1 |
| Tabs All / Users / No User Access / Archived | Same | same | 0 |
| Filters User Status, User Type, Classification, Group, Filters | Search, Classification, Group | same-ish | 1 |
| Row "…": View, Edit, Merge, Archive | none | missing | 3 |
| Profile: "Edit" button | "Edit" | same | 0 |
| Profile: **"Add ▾"**: Add Vehicle Assignment, Add Renewal Reminder | **"Add Vehicle Assignment" button**; renewal only from the Renewals tab | kind (dropdown → button) + one item moved | 3 |
| Profile "…": Merge, Manage Integration Links, View Record History, Archive | "Archive" as a button | split | 2 |
| Profile tabs Overview, Vehicle Assignments, Renewal Reminders, Issues, Service Reminders, Inspections, Location History | Overview, Vehicle Assignments, Renewals, Photos & documents | missing tabs Issues, Service Reminders, Inspections; wording Renewals | 3 |

## 13. Vendors

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| List header "Add Vendor"; "Find Shops"; "…": Import Vendors, Find Duplicates, Export Data… | "Add Vendor" | same (rest missing, minor) | 1 |
| Tabs Charging / Fuel / Service / Vehicle / Archived (+ All via tab menu) | All / Charging / Fuel / Service / Vehicle / Parts / Archived | same (+All, +Parts) | 0 |
| Row "…": View, Edit, Merge, Archive | none | missing | 3 |
| Vendor page: Edit; "…": Merge, Archive, View Record History; Watch; Edit Labels; tabs Overview / Fuel Entries (by classification) | Edit; "Archive" button; no tabs | split; tabs missing (vendor's entries listed as desktop-only for service) | 2 |

## 14. Places

| Fleetio | Ours | Verdict | Sev |
|---|---|---|---|
| List header "Add Place"; "…": Import Places, Export Data… | "Add Place" | same | 0 |
| Row "…": View, Edit, Delete | none | missing | 3 |
| Place page: Edit; "…": Delete; tabs Overview / Location Entries | Edit only | **Delete missing everywhere on the web**; Location Entries missing (telematics) | 3 |

## Tasks

Clicks counted from where the person starts (the vehicle page unless stated), up to and including
Save; typing not counted. Waits were under half a second in both apps except Fleetio page loads
(~1–2 s per full page).

| Task | Fleetio | Ours | Verdict |
|---|---|---|---|
| Add a fuel entry from a vehicle | Add ▾ → Add Fuel Entry → Save: 3 clicks, 1 page load | Add fuel entry → Save: 2 clicks | ours shorter, but the button isn't where Fleetio users look (Add ▾) |
| Report an issue on a vehicle | Add ▾ → Add Issue → Save: 3 (or "+ Add Issue" on the overview: 2) | Report issue → Save: 2 | ours shorter; same caveat |
| Resolve an issue (issue page) | Resolve ▾ → Resolve with Note → Save: 3 | Resolve → Resolve issue: 2 | ours shorter, but the other four resolve routes are gone |
| Resolve an issue from the vehicle | Resolve ▾ on the overview widget → Resolve with Note → Save: 3 | Issues tab → row → Resolve → Resolve issue: 4, 1 page change | Fleetio better |
| Add a meter reading (vehicle) | Add ▾ → Add Meter Entry → Save: 3 (modal) | Add meter entry → Save reading: 2 (modal) | ours shorter |
| Add a meter reading (Meter History list) | Add Meter Entry → pick vehicle → Save: 3 | Not possible there: Vehicle List → vehicle → Add meter entry → Save: 4, 2 page changes | Fleetio better |
| Correct or void a wrong reading | Row … → Edit/Void: 2–3 | Not possible on the web | blocked (4) |
| Assign an unassigned vehicle (vehicle page) | Click "Unassigned" chip → pick operator → Save Assignment: 3 | "Assign" → dialog → save: 3 when the button shows; on BSA105TRNS no button: Vehicle Assignments → Add Assignment → pick vehicle → pick operator → Save: 5, 1 page change | equal / blocked on bad data |
| Start an inspection from a vehicle | Add ▾ → Add Inspection Submission → pick form: 3 | Start inspection → pick form: 2 | ours shorter |
| Add a contact (from Home) | Contacts → Add Contact → Save: 3 | Contacts (lower in the sidebar) → Add Contact → Save: 3 | equal |
| Edit an expense | Row … → Edit → Save: 3 | Not possible on the web | blocked (4) |
| Add, edit or archive a vehicle | Add Vehicle / Edit / … → Archive: 1–2 | Not possible on the web | blocked (4) |
| Driver, 390 px: add fuel / report issue / start inspection | (Fleetio's phone flow is the Fleetio Go app, not compared) | 1 tap each from Home ("Add fuel", "Report issue", "Start inspection" tiles, 64 px tall) | ours good |

## Changes for ours, most severe first

1. **(4) Vehicle page: one "+ Add ▾" dropdown instead of the five buttons.** Screen `/vehicles/:id`
   header. Copy Fleetio: to the right of the title, in this order, "Edit" (outline), then a primary
   "+ Add ▾" whose menu lists, in Fleetio's order: Draft Work Order, Add Vehicle Assignment, Add
   Fuel Entry, Add Expense Entry, Add Service Entry, Add Issue, Add Inspection Submission (opens
   the form picker), Add Work Order, Add Service Reminder, Add Vehicle Renewal Reminder, Add Meter
   Entry. Each item opens the existing form with the vehicle filled in (`/fuel/new?vehicle=`,
   `/expenses/new`, `/service-history/new`, `/issues/new`, `/inspections/start?vehicle=`,
   `/work-orders/new`, `/service-reminders/new`, `/vehicle-renewals/new`, the meter dialog, the
   assign dialog). Hide items the role may not use. Put "Pull from Fleetio" in the "…" menu.
   Unassign moves to the operator chip (item 5).
2. **(4) Vehicle add / edit / archive on the web.** `/vehicles` header "Add Vehicle" (primary, top
   right, with "…" beside it); vehicle page "Edit" button and "…" ▸ Archive; Vehicle List row "…":
   View, Edit, Archive. If vehicle maintenance is meant to stay on the desktop, say so in
   `docs/not-migrated.md` §3 (it isn't there now) and still show the buttons to admins with a
   pointer.
3. **(4) Expenses: no way to open or edit an entry.** `/expenses` and the vehicle's Expenses tab.
   Replace the red "Delete" text with Fleetio's row "…" menu: View, Edit (→ `/expenses/:id/edit`),
   Delete; make the row open the entry like the fuel list does.
4. **(4) Meter readings can't be corrected.** `/meter-history` and the vehicle's Meter History tab:
   add the row "…" menu Edit, Void, Delete (Fleetio also has View Record History), backed by API
   actions, and the header "Add Meter Entry" button (opens the meter dialog with a vehicle picker).
5. **(4 on affected vehicles, 3 otherwise) Assign from the vehicle.** Make the header operator chip
   ("Unassigned" / the driver's name) a button like Fleetio's: unassigned opens Add Vehicle
   Assignment, assigned offers Unassign. Fix `VehicleProfile.tsx` so a vehicle with an operator id
   but no current assignment (BSA105TRNS) still shows Assign, and don't print "Operator:" with an
   empty name. Also make the Vehicle List's operator cell open the same dialog, as Fleetio's does.
6. **(3) Row "…" menus on every list.** Ours has none anywhere (DataTable has no row menu). Add a
   kebab at the right end of each row with Fleetio's items: Vehicles (View, Edit, Archive), Issues
   (View, Edit, Add to Work Order, Resolve with Note, Close, Delete; plus Add to Service Entry once
   built), Fuel (View, Edit, Delete), Expenses (as 3), Meter (as 4), Inspection History (View,
   Print, Delete), Schedules (Start Inspection, Skip, …), Contacts (View, Edit, Archive), Vendors
   (View, Edit, Archive), Places (View, Edit, Delete). Same in the vehicle and contact tabs.
7. **(3) Issue page "Resolve ▾" dropdown and "…" menu.** `/issues/:id`. Make Resolve a split
   dropdown with Fleetio's items: Add to Service Entry, Draft Work Order, Add to Work Order, Get
   Service at Shop (drop if not built), Resolve with Note (the current inline box). Move Close and
   Delete into a "…" More Actions menu beside Edit (Close, View Record History, Delete). Don't
   show the red "Describe what was done" until Resolve is pressed with an empty note.
8. **(3) Top-bar "+" quick add.** Add a "+" button between the bell and the avatar with Fleetio's
   list in order: Vehicle, Service Entry, Fuel Entry, Issue, Contact, Meter Entry (plus Add to Work
   Order if built), filtered by role.
9. **(3) Sidebar order.** Put Contacts and Vendors back right after Service, in that order, then
   Parts, Fuel & Energy, Places, Documents; move Reports down to just above Settings (Fleetio:
   "Reports ▸ Standard Reports"). Fleetio users scan for Contacts under Service.
10. **(3) Contact profile.** `/contacts/:id`: turn "Add Vehicle Assignment" into "Add ▾" (Add
    Vehicle Assignment, Add Renewal Reminder); put Archive in a "…" menu; add the tabs Issues,
    Service Reminders, Inspections (Fleetio's order: Overview, Vehicle Assignments, Renewal
    Reminders, Issues, Service Reminders, Inspections). Rename "Renewals" to "Renewal Reminders".
11. **(3) Vehicle overview widgets.** Add Fleetio's Open Issues card (counts, "+ Add Issue", "View
    All", a Resolve ▾ per issue), Service Reminders card ("+ Add Service Reminder"), Renewal
    Reminders and Work Orders cards with their "+ Add" links.
12. **(3) Place delete.** `/places/:id`: "…" ▸ Delete (Fleetio's only menu item there), with the
    confirm dialog; and the row menu (6).
13. **(3) Inspection form page.** `/inspection-forms/:id`: replace "Duplicate" and "Archive" with
    one "…" menu: Start Inspection, Print, Make a Copy, View History, Archive. Keep a "Workflows"
    tab for the create-issue setting, as Fleetio has it.
14. **(3) Inspection schedules.** Header "Start Inspection" like Fleetio (keep "Schedule vehicles"
    as a second button), row "…" with Start Inspection and Skip; rename the "Inactive" tab only
    if it means Fleetio's "Skipped", otherwise add Skipped.
15. **(2) Vehicle tabs order and names.** Fleetio's order: Overview, Service History, Inspection
    History, Work Orders, Service Reminders, then Renewal Reminders, Issues, Meter History, Fuel
    History, Assignment History, Expense History, Recalls, Faults, Parts History. Use Fleetio's
    names (Inspection History, Assignment History, Expense History, Renewal Reminders). Add
    Recalls and Faults tabs on the vehicle.
16. **(2) Fuel / inspection pages: Delete into "…".** On `/fuel/:id` and `/inspections/:id` put
    Delete (and record history) behind "…" as Fleetio does; keep Edit and Print visible.
17. **(2) Start inspection.** Fleetio asks for the form first (modal), then the vehicle. From the
    Inspections pages ours asks vehicle first on a separate page. Either follow Fleetio's order or
    accept it as a phone-first improvement (see below) and note it in not-migrated §3.
18. **(2) User menu.** Remove "Meter History" from the avatar menu (it's in the sidebar); add the
    user's own profile / password items if they exist, else leave just Sign out.
19. **(2) Phone width, driver.** Vehicle page header buttons are 28 px tall at 390 px; make them at
    least 44 px (heuristic: targets under 44 px). Home shows "Start inspection" twice (tile and a
    big button); keep one.
20. **(2) Search.** Group results under headings (Vehicles, Issues, Work Orders, Inspections …)
    with "More" per group, as Fleetio does; the scope picker can stay out (listed).

## What the original does better that we won't take

- Saved views, Add Tab, View Settings and Save View on every list: left out (not-migrated §2).
- Telematics items (Sensor Data, Location History, fault rules): later (decision 2026-12-15).
- Watchers / Watch buttons and labels on vehicles: not in scope yet.

## Ours is better

- Driver Home at 390 px: "Add fuel", "Report issue", "Start inspection" are one tap each (64 px
  tiles), and "My vehicles" lists only theirs.
- One click fewer for fuel, issue, meter and inspection from a vehicle (once those live in the
  Add menu, the count is the same as Fleetio's, which is the price of familiarity).
- Item Failures rows have Acknowledge / Create issue right on the row; Fleetio needs the
  submission page.
- Faults rows have Create issue / Ignore on the row.
- More filters on Fuel, Expenses and Issues (vendor, fuel type, flags, priority, source); an "All"
  tab on Issues and Vendors.
- The issue page keeps the timeline and comment box beside the details.
- Live updates: no Refresh button needed on Home.

## Not in Fleeto at all (for docs/not-migrated.md)

Already listed there: scope picker in search, assignment Day view and bar menu, recalls on the
web, telematics (faults rules, sensor data, location history), saved views, labels on vehicles,
users and roles on the desktop.

Not listed yet:
- Adding, editing and archiving a vehicle on the web (Add Vehicle, Edit, Archive). No API action
  exists (`action/` has no save_vehicle / archive_vehicle).
- Editing, voiding and deleting a meter reading (no API action).
- Editing an expense entry on the web (the form route exists, nothing opens it).
- Deleting a place.
- Issue resolve routes: Add to Service Entry, Draft Work Order / Add to Work Order from the issue,
  Get Service at Shop.
- Inspection schedule Skip, Update Schedule Manually, Revert to Inspection Rules, Skip History.
- Inspection form: Share Submission Link, View History.
- View Record History on any record.
- Merge contacts, Merge vendors, Find Duplicates.
- Export Data… and per-area Import on the lists (import exists only as the Fleetio migration).
- Dashboard: custom widgets, extra dashboards, Copy Dashboard; Faults and "ROs needing approval"
  tiles.
- Contact profile tabs Issues, Service Reminders, Inspections; vendor page tabs (Fuel Entries).
- Account menu items: User Profile, Notification Settings, Login & Password, Appearance & Theme.
- Help button ("?").
