# UX parity review, part 2: Service, Reminders, Parts & Inventory, Documents, Reports, Settings, Migration, notifications (2026-12-15)

Fleetio trial (`secure.fleetio.com/401be5530b`, sample data) and Fleeto web (`127.0.0.1:51426`),
both at 1360×860, signed in as admin. Technician and Manager checked on the work order, service,
reminder, renewal, parts and purchase order screens. Purchase orders and inventory adjustments
are Premium in the trial: Fleetio shows the Purchase Orders list frame with an "Upgrade to
Premium" panel, so PO pages, receiving and stock adjustment could not be compared.

Severity follows the user's rule (agents/README.md, 2026-12-15): a control that moved, split,
merged, changed kind or disappeared is 3 or 4; a different shape, small gap or wording change
is 1 or 2. Where a "left out" decision already exists in `docs/not-migrated.md`, the row says
"(decided)" and the user decides whether the new rule overrides it.

Shorthand: "⋯ menu" = Fleetio's "More Actions" button (three dots); "row ⋯" = the same at the
end of a list row; "header" = the row of buttons right of the page title.

## Cross-cutting (applies to most screens below)

| Fleetio (where, kind, label) | Fleeto (where, kind, label) | verdict | sev |
|---|---|---|---|
| Record pages: header, right to left: primary (Edit / Resolve) · ⋯ menu · Watch | Each ⋯ item is its own header button (Print, Delete, Snooze, Archive…), or missing | split | 3 |
| Lists: row ⋯ menu at the end of every row (View, Edit, Print, Delete, …) | Nothing on most lists; inline buttons on some (Renew, Archive, Edit); ⋯ "Actions" only on Documents | disappeared / changed kind | 3 |
| Lists: header ⋯ menu: Import X, Export Data… | none | missing | 2 |
| Lists: checkbox column + bulk actions | none | missing | 2 |
| Lists: saved-view tabs with "Tab Actions" and "Add Tab", View Settings, Save View | fixed tabs | missing (decided: saved views left out) | 1 |
| Forms: Cancel · "Save and …" ▾ (Save and Continue Editing, Save and Add Another) · Save X, in the sticky page header and again at the bottom | Cancel · Save X at the bottom of the form (work order: under Cost summary in the right column); no "Save and …" | moved + missing | 3 |
| Top bar: "+" quick add | none | missing (in part 1) | 3 |

## 1. Work Orders list

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Header right: ⋯ (Export Data…) · "Add Work Order" (primary) | Header right: "Add work order" | ⋯ missing; wording same | 2 |
| Tabs All / Open / Pending / Completed (+ Tab Actions, Add Tab) | Tabs All / Open / Pending / Completed | same | 0 |
| Search · filter buttons Status, Vehicle · "Open filters menu" (Assignee Group, Labels, Repair Priority Class, Vehicle, Vehicle Group) | Search · selects Vehicle, Group, Assigned, Vendor, Repair priority (two rows) | filters always shown instead of a filters panel | 1 |
| List / Calendar / Resource Scheduler view buttons | list only | missing | 2 |
| Row checkbox + bulk | none | missing | 2 |
| Row ⋯: Rerun Assessment, View, Edit, Print, Make a Copy, Delete | none (row click opens) | row menu disappeared | 3 |

## 2. Work order page

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Header: Watch · ⋯ (Rerun Assessment, Print, Make a Copy, View Record History, Delete) · Status ▾ (Open, Pending, Completed) · Edit | Header: Status select · Edit · Print · Delete | ⋯ split into Print and Delete buttons; order changed (Edit is rightmost in Fleetio) | 3 |
| Status ▾ is a button menu | native select; on a completed order a plain chip | shape | 1 |
| ⋯ Make a Copy | none | missing | 2 |
| Edit on a completed work order | Edit hidden; page says "change its service entry instead" | missing (decided: no reopening) | 2 |
| Watch, View Record History | none | missing (decided) | 1 |
| "Edit Labels" | none | missing (decided) | 1 |
| Line items read-only, task with labour and parts nested | same | same | 0 |
| Comments at the bottom | Timeline with comments in the right column | moved slightly | 1 |

## 3. New / edit work order

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Header: Cancel · "Save and …" ▾ · Save Work Order (also at the bottom) | Cancel · Save work order under the Cost summary card (right column) | moved; "Save and …" missing | 3 |
| Vehicle: type-ahead combobox | native select of all vehicles | shape | 1 |
| Status field on create | none (created Open) | fine | 0 |
| Issues table with Open / Resolved / Closed tabs, Add Issue | checklist of the vehicle's open issues | tabs and Add Issue missing | 2 |
| "View Service Reminders (7)" link above line items | "Add from reminders (7)" button | wording | 1 |
| Line items tabs: **Service Tasks · Labor · Parts**, each with a search box and "Add …" button | One "Search service tasks…" native select + "Add task"; per task row "Add labour", "Add part", "Remove" | tabs changed to per-row buttons | 3 |
| Service task search: type-ahead combobox | native `<select>` with ~400 tasks | can't search by words | 2 |
| Discount / Tax: fixed-or-% toggle + number | number + %/€ select; tax defaults to 21 % | same idea | 0 |
| Photos / Documents drop zones on the form | on the page after saving | moved | 1 |

## 4. Completing a work order

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Header Status ▾ → Completed | Header Status select → Completed → "Complete work order #N" dialog (date, completion odometer) | same place | 0 |

## 5. Service History list and service entry

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| List header: "Service Assessments: Automatic" · ⋯ (Import Service Entries, Export Data…) · "Add Service Entry" | "Add service entry" | ⋯ missing | 2 |
| Filters Vehicle, Vehicle Group, Service Tasks + filters menu | selects Vehicle, Group, Vendor, Service task combobox, From–To dates | more filters | 0 |
| Row ⋯: View, Edit, Print PDF, Delete | none | row menu disappeared | 3 |
| Entry page header: Watch · ⋯ (Print PDF, View Record History, Delete) · Edit | Delete only (Edit only when the entry wasn't made by a work order) | Print missing; Delete moved out of ⋯; Edit silently absent on WO-made entries | 3 |
| New entry form: Cancel · Save and … · Save Service Entry in the header | Cancel · Save service entry at the bottom; page title "Add service entry" | moved | 2 |

## 6. Service Tasks

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Header: ⋯ (Import Service Tasks, Export Data…) · "Add Service Task" button → form page | Header: text box "New service task" + "Add" | changed kind (button → inline field); description, category codes only on the desktop | 2 |
| Tabs Active / Archived | checkboxes "Custom only", "Archived" | tab → checkbox | 3 |
| Filters Service Task Type, Default Category Code | search only | missing | 2 |
| Row ⋯: Edit, Merge, Archive, View Record History | inline "Archive" button; row click does nothing | row menu → inline button; **Edit missing** | 3 |

## 7. Service Programs

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Header "Learn More" · "Add Service Program"; empty state with "Add Service Program" | Header "Add service program"; empty list | same | 0 |
| Filters Vehicle, Vehicle Group, OEM Service Program | none (no programs in either account) | not comparable with no data | – |
| Form | Form ends with "Save and apply to 0 vehicles" | wording | 1 |

## 8. Service Reminders list and page

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Header: "Enable Forecasting" · ⋯ (Import Service Reminders, Forecasting Settings, Export Data…) · "Add Service Reminder" | "Add service reminder" (admin, manager; technician sees none) | ⋯ missing | 2 |
| Tabs All / Due Soon (n) / Overdue / Snoozed (n) | All / Due Soon / Overdue / Snoozed, no counts | counts missing | 1 |
| Summary buttons Overdue / Due Soon / Snoozed Vehicles | none | missing | 1 |
| "Select to group" | none | missing | 1 |
| Row: **Resolve** button + row ⋯ (Draft Work Order, Add to Work Order, Find a shop, Add to service history, Remove Snooze, Send Notifications, Delete) | none on the row | disappeared | 3 |
| Page header: Watch · ⋯ (Snooze Service Reminder, Send Notifications, View Record History, Recalculate Compliance, Delete) · Edit · **Resolve ▾** (Draft Work Order, Add to Work Order, Find a shop, Add to service history) | Edit · Snooze · Create work order · Add service entry | **one Resolve dropdown split into two buttons; Snooze moved out of ⋯; Delete missing; Edit moved left of the others** | 3 |
| Tabs Overview / History | Overview / History | same | 0 |
| Snooze dialog: Snooze Until date + time, Cancel · Snooze | "Snooze service reminder", Snooze until, Cancel · Snooze | same | 0 |

## 9. Vehicle Renewals and Contact Renewals

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Header: ⋯ (Add Multiple Vehicle Renewal Reminders, Import…, Export Data…) · "Add Vehicle Renewal Reminder" | "Add vehicle renewal reminder" (contact: "Add contact renewal reminder") | ⋯ missing | 2 |
| Tabs All / Due Soon / Overdue | All / Due Soon (n) / Overdue (n) / Inactive | extra tab | 0 |
| Filters Vehicle, Type, Due Date, Watcher (contact: Contact, Type, Next Due At) | selects Vehicle, Renewal type, Group (contact: Contact, Renewal type) | close | 1 |
| Row ⋯: View, Edit, Send Notifications, View Record History, Delete | inline "Renew" button only | row menu → inline button; Edit and Delete gone from the row | 3 |
| Page header: Watch · ⋯ (Send Notifications, View Record History, Delete) · Edit | Renew · Edit | Delete missing; Renew new (good) | 3 |
| Vehicle page "Renewals" tab: (Fleetio uses the vehicle's Add ▾ → Add Vehicle Renewal Reminder) | "Add renewal" button on the tab | wording differs from the list's "Add vehicle renewal reminder" | 1 |

## 10. Parts list and part page

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Header: ⋯ (Import Parts, Export Data…) · "Add Part" | "Add part" | ⋯ missing | 2 |
| Tabs per location + Archived (+ Add Tab) | All · per location · Low stock · Archived | more | 0 |
| Filters Part Category, Part Manufacturer + filters menu | selects Category, Manufacturer | same | 0 |
| Row ⋯: View, Edit, Archive | none | disappeared | 3 |
| Part page header: ⋯ (Archive, View Record History) · Edit | Edit · Order · Archive; "Manage locations"; per-location Adjust, Transfer | Archive moved out of ⋯; Order, Adjust, Transfer have no Fleetio counterpart in the trial (Premium) | 2 |
| Sidebar "Bulk Manage Parts" | none | missing (decided: desktop) | 1 |

## 11. Part Locations

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| **Settings** → Parts & Inventory → Part Locations | Sidebar → Parts → Part Locations | moved (easier to find, but moved) | 3 |
| Header "Add Part Location"; tabs Active / Archived; search; checkboxes | "Add part location"; tabs Active / Archived | same | 0 |
| Row ⋯: Edit, Archive, Delete | inline Edit, Archive buttons; no Delete | row menu → buttons | 3 |

## 12. Purchase Orders (Premium in the trial)

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Header "Hide Feature" (no Add on the trial) | "Add purchase order" | not comparable | – |
| Tabs All, Draft, Pending Approval, Rejected, Approved, Purchased, Received Partial, Received Full, More ▾ | All, Draft, Ordered, Partly received, Received, Closed, Cancelled (with counts) | statuses differ (decided: no approval) | 1 |
| Filters Parts, Vendor, Part Locations, Labels, Status | search, Vendor, Location | close | 1 |
| PO page, receive | Edit · Mark as ordered · Cancel · Print · Delete (5 header buttons) | can't compare; five equal buttons where Fleetio's convention would be Edit + ⋯ | 2 |

## 13. Documents

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Header "Upload Document" | none | missing (decided: every file belongs to a record) | 3 |
| Tabs All Documents / per folder | All / Photos / Documents | different split | 1 |
| Filters Document File Type, Document Location Type | Attached to, Uploaded by, search | close | 1 |
| Row ⋯: View, Rename, Download, Delete | row "Actions" ⋯ menu | same kind | 0 |

## 14. Reports

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Sidebar: Reports group at the bottom (Advanced Analytics, Standard Reports) | Sidebar: Overview → Reports at the top | moved | 3 |
| Reports page: search, left list (Standard / Favorites / Saved / Shared, then categories), Card / List display | four headed groups of links, no search | shape | 1 |
| Report page header: Save · Share · Export CSV · Print | Export CSV · Print; filter selects Period, Group, Vehicle, Group by | Save/Share missing (decided) | 1 |
| Names: "Operating Costs Summary" | "Operating costs" | wording | 1 |

## 15. Settings (Groups, Vehicle Statuses, Vehicle Types, Fuel Types, Part Categories, Part Manufacturers)

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Sidebar bottom "Settings" → its own settings menu | Sidebar section "Settings" with six links | moved (findable) | 2 |
| Each list: header "Add X" (Groups also "Export Data…"); row ⋯ Edit, Delete (Part Locations also Archive) | read-only list, "Changed by an admin on the Fleeto desktop" | Add, Edit, Delete disappeared on the web (decided 2026-12-15: admin works on the desktop) | 3 |

## 16. Notification bell

| Fleetio | Fleeto | verdict | sev |
|---|---|---|---|
| Top bar bell → right-hand drawer: Inbox / Archived tabs, All Activity / Comments Only / @Mentions, ⋯ | Top bar bell with unread count → dropdown: "N unread", "Mark all as read", list, "See all" → Notifications page (Unread / All, Mark all as read) | same place; panel shape differs | 1 |
| Archive a notification | none | missing | 1 |

## 17. Migration screens (ours only)

| Check | Finding | sev |
|---|---|---|
| Header buttons right, primary rightmost | Import from Fleetio: Check Fleetio · Full re-import · **Import all**; Cut-over: Check again · **Final full re-sync**. Same as the rest of the app | 0 |
| Row actions | Text "Import" + an icon-only "Full re-import" (tooltip only). Every other icon-free row button in the app has a text label | 1 |
| Column words | Import page: "In Fleeto / In Fleetio"; Cut-over: "In Fleetio (full) / From Fleetio here". Same numbers, different words | 1 |
| Layout | Cut-over title starts at x=272, its text and table at 248; Import page title at 248 like every other page | 1 |

## Tasks

Clicks counted from the list or record the person starts on; keys = typing in search boxes;
form fields not counted. No wait over half a second in either app.

| task | Fleetio | Fleeto | verdict |
|---|---|---|---|
| Create a work order for BSA104TRNS with one task, from the vehicle | Add ▾ → Add Work Order (vehicle filled in) → task search, ~4 keys, pick → Save: **5 clicks, 4 keys** | Vehicle page has no way (Work Orders tab has no Add); sidebar Work Orders → Add work order → vehicle select, pick → task select, pick from ~400 → Add task → Save: **8 clicks**, vehicle picked again | original better |
| Same, from the Work Orders list | Add Work Order → vehicle type-ahead → task search → Save: 6 clicks, ~8 keys | Add work order → vehicle select → task select → Add task → Save: 7 clicks | about equal |
| Add a labour line to an open work order | Edit → Labor tab → technician search, pick → hours, rate → Save: 5 clicks | Edit → "Add labour" under the task → Technician, Hours, Hourly rate → Save: 3 clicks | ours faster, but the Labor tab people look for isn't there |
| Complete a work order | Status ▾ → Completed (+ Fleetio's completion prompt): 2–3 clicks | Status → Completed → dialog Complete: 3 clicks | equal |
| Add a service entry for a vehicle | Vehicle Add ▾ → Add Service Entry: 2 clicks to the form | Sidebar Service History → Add service entry, pick the vehicle: 3 clicks | original better |
| Snooze a service reminder (on its page) | ⋯ → Snooze Service Reminder → Snooze: 3 clicks | Snooze → Snooze: 2 clicks | ours faster |
| Turn a due reminder into a work order (from the list) | Row Resolve → Draft Work Order: 2 clicks | open reminder → Create work order: 2 clicks | equal, different place |
| Renew a registration | Row ⋯ → Edit → change due date → Save: 4 clicks | Row Renew → date pre-set (+12 months) → Renew: 2 clicks | ours better |
| Add a part | Add Part → form → Save Part: 2 clicks | Add part → form → Save part: 2 clicks | equal |
| Adjust stock | Premium in the trial: not compared | Part → Adjust (on the location row) → Count or Add/remove, reason → Save adjustment: 3 clicks | – |
| Run the operating-cost report | Reports ▸ → Standard Reports → Operating Costs Summary: 3 clicks | Reports → Operating costs: 2 clicks | ours faster, but Reports moved |

## Inconsistencies inside Fleeto

1. **Row actions take four forms**: a ⋯ "Actions" menu (Documents), inline text buttons
   (Renew on renewals; Edit + Archive on Part Locations; Archive on Service Tasks; Import on
   Migration), an icon-only button (Migration "Full re-import"), and nothing at all (Work
   Orders, Service History, Service Reminders, Parts, Purchase Orders). Fleetio uses one row ⋯
   everywhere.
2. **Delete is a header button on some record pages and missing on others**: present on the
   work order, service entry and purchase order pages; absent on the service reminder, renewal
   and part pages (part has Archive). Fleetio always puts it last in the ⋯ menu.
3. **Edit isn't in one place**: leftmost on the reminder page (Edit · Snooze · …), right of the
   status on the work order page, right of Renew on the renewal page, leftmost on the part page.
   Fleetio keeps Edit at the right end, next to the primary action.
4. **Page titles for "new"**: "New work order", "New part", "New purchase order" against "Add
   service entry", "Add service reminder", "Add vehicle renewal reminder", "Add service program".
5. **Save buttons**: "Save" on the renewal forms, "Save <thing>" everywhere else; "Save and
   apply to 0 vehicles" on service programs. The work order form puts Cancel/Save in the right
   column under the cost summary; every other form puts them at the bottom of the form.
6. **The same thing named twice**: "Add renewal" on the vehicle's Renewals tab, "Add vehicle
   renewal reminder" on the list; "Create work order" (reminder) against "Add work order"
   (list); "Add from reminders" (form) against "View Service Reminders" (Fleetio).
7. **Status filter as tabs vs checkboxes**: every list uses tabs for Active/Archived (Parts, Part
   Locations), except Service Tasks, which uses an "Archived" checkbox.
8. **Tab counts**: Purchase Orders and renewals show counts in the tabs, Work Orders and
   Service Reminders don't.
9. **Migration vs Cut-over**: different column words for the same counts, and a different title
   indent (section 17).

## Changes for ours, most severe first

1. **(3) Service reminder page: one "Resolve ▾" dropdown.** Replace "Create work order" and
   "Add service entry" with Fleetio's green "Resolve ▾" as the rightmost header button, items
   in this order: Draft Work Order (= our Create work order), Add to Work Order (if built,
   otherwise leave out), Add to service history (= our Add service entry). Put Snooze inside a
   ⋯ menu left of Edit, with Fleetio's order: Snooze Service Reminder, Send Notifications (if
   built), View Record History (if built), Delete (add it). Header becomes ⋯ · Edit · Resolve ▾.
2. **(3) Service Reminders list: row Resolve + row ⋯.** Add a "Resolve" button and a row ⋯ on
   each row with Draft Work Order, Add to service history, Remove Snooze (snoozed rows), Delete.
3. **(3) Work order page: ⋯ menu.** Header right to left as Fleetio: Edit · Status ▾ · ⋯ (Print,
   Make a Copy if built, Delete). Remove the separate Print and Delete buttons.
4. **(3) Work order form: line items as tabs.** Above the line items, tabs Service Tasks · Labor
   · Parts, each with a search box and an "Add …" button, as Fleetio. The per-task "Add labour"
   and "Add part" can stay as shortcuts, but the Labor and Parts tabs are where Fleetio users
   look. Replace the native task select with a type-ahead search.
5. **(3) Forms: Cancel · Save in the page header.** On every create/edit page put Cancel ·
   Save X at the top right of the header (sticky), keep the bottom copy, and add "Save and ▾"
   with "Save and Add Another" (and "Save and Continue Editing" where it helps: work orders).
6. **(3) Row ⋯ menus on every list.** Work Orders (View, Edit, Print, Delete), Service History
   (View, Edit, Print, Delete), Parts (View, Edit, Archive), Service Tasks (Edit, Archive),
   Renewals (View, Edit, Delete; keep "Renew" as the inline button), Part Locations (Edit,
   Archive, Delete). Use the Documents "Actions" menu as the one pattern.
7. **(3) Record-page ⋯ menus.** Service entry: ⋯ (Print, Delete) · Edit. Part: ⋯ (Archive) ·
   Edit, with Order kept as a button. Renewal: ⋯ (Delete) · Edit, with Renew as the primary.
   Purchase order: ⋯ (Cancel, Print, Delete) · Edit · Mark as ordered.
8. **(3) Vehicle page: way into work orders and service entries.** Covered by part 1's "Add ▾"
   change; the items needed here are Add Work Order and Add Service Entry with the vehicle
   filled in (Fleetio: `work_orders/new?vehicle=…`). Until then, add "Add work order" on the
   vehicle's Work Orders tab and "Add service entry" on its Service History tab, like "Add
   renewal" on its Renewals tab.
9. **(3) Service Tasks: Edit and tabs.** Add Edit (row ⋯ and a task form or dialog) and use
   tabs Active / Archived instead of the "Archived" checkbox; keep "Custom only" as a filter.
10. **(3) Reports in the sidebar.** Move "Reports" from the Overview section to the bottom of
    the sidebar, where Fleetio has it (above Settings).
11. **(3) Part Locations under Settings.** Fleetio users look for it in Settings. Add it to our
    Settings section too (keeping the Parts link is fine).
12. **(3, decided) Settings lists read-only on the web; Documents has no "Upload Document".**
    Both conflict with the new rule. Ask the user whether admins on the web get Add / row ⋯
    (Edit, Delete) on Groups, Statuses, Types, Fuel Types, Part Categories, Part Manufacturers,
    and an "Upload Document" button that asks which record the file belongs to.
13. **(3) Service entry made by a work order: say why there is no Edit.** Show a disabled Edit
    with "Edit work order #N's service entry from the work order" or a link to the work order.
14. **(2) Header ⋯ on lists with Export Data… (CSV of the filtered list).** Import items only
    where Fleeto has an import.
15. **(2) Work order list: Calendar view** (and later the scheduler), as view buttons right of
    the filters.
16. **(1) Wording:** titles "New X" everywhere (Fleetio: New Work Order, New Service Entry);
    "Save" → "Save renewal reminder"; "Add renewal" → "Add vehicle renewal reminder"; counts on
    the Work Orders and Service Reminders tabs.
17. **(1) Migration:** label the per-row "Full re-import" (text, or a ⋯ with Import / Full
    re-import); use the same column words on Import and Cut-over; align the Cut-over title.

## What the original does better that we won't take

- Watch / Unwatch, Send Notifications, Recalculate Compliance, Find a shop, Rerun Assessment,
  Service Assessments, labels: left out on purpose (docs/not-migrated.md).
- Purchase order approval tabs (Pending Approval, Rejected, Approved): left out on purpose.
- Saved-view tabs ("Add Tab", "Save View"): left out on purpose.

## Ours is better

- **Renew** on the renewal row and page: 2 clicks with the next due date pre-set (+12 months),
  against 4 through Edit in Fleetio.
- **Snooze**: 2 clicks against 3 (but see change 1: keep it in the ⋯ menu for findability).
- **Labour line**: 3 clicks with Technician, Hours, Hourly rate inline under the task.
- **Stock on the part page**: Adjust and Transfer per location, Low stock tab on the list, and
  Order straight from the part.
- **Filters** are visible selects (Vendor, Group, Assigned, Repair priority) instead of a
  hidden filters panel; Service History has a date range.
- **Reports**: 2 clicks to a cost report; links keep their filters.
- **Bell** shows the unread count and "Mark all as read" in the dropdown.

## Not in Fleeto at all

Not yet in `docs/not-migrated.md` (the rest of what's missing in these areas is already there):

- Row ⋯ menus on most lists, and the header ⋯ menu (Import X, Export Data…) on every list.
- Checkbox column and bulk actions on every list.
- "Save and Continue Editing" / "Save and Add Another" on forms.
- Work order "Make a Copy"; Calendar and Resource Scheduler views of work orders.
- Editing a service task on the web; Service Task Type and Default Category Code filters.
- Issues tabs (Open / Resolved / Closed) and "Add Issue" inside the work order form.
- "Add Multiple Vehicle Renewal Reminders".
- Service Reminders "Select to group", the Overdue / Due Soon / Snoozed vehicle counters, and
  "Forecasting Settings".
- Print PDF of a service entry.
- Deleting a service reminder or a renewal reminder on the web; deleting a part location.
- Notification Archived tab and the All Activity / Comments Only / @Mentions filters.
- Report search, favourites and the card / list display switch.
