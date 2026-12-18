# What Fleeto doesn't bring over from Fleetio

Fleeto covers the daily work of a fleet: vehicles, meters, fuel, expenses, issues, work
orders, service reminders, renewals, inspections, parts and documents. It does not copy all of
Fleetio. This page lists what is missing, what can't be imported, and what works differently,
so a fleet manager knows what to expect after the move and a company can decide whether
Fleeto is enough for it.

The list grows. Each time a gap is found, during building, testing or a comparison of the
screens, it is added here.

Each missing feature is marked in one of two ways:

- **Left out on purpose**, with the reason. Most often the reason is one of the owner's
  decisions for Fleeto: keep things simple, no custom fields, fixed roles, metric units and
  euros, no telematics for now.
- **Could be added later**. Nothing in Fleeto's design blocks it. It wasn't needed for the
  first version.

"(to confirm)" means we couldn't place an item for certain yet.

## 1. Data that can't be imported from Fleetio

Fleeto reads a Fleetio account through Fleetio's API (its connection for other software).
Some data isn't available there, and some is only available on Fleetio's higher plans. Before
you cancel Fleetio, use **Export Account Data** in Fleetio's settings to keep a full copy for
your records.

| Data | Why | What to do instead |
|---|---|---|
| Recalls | Fleetio's API has no recalls. | Enter open recalls by hand in Fleeto (Issues, then Recalls). |
| Service programs | Not in Fleetio's API. The reminders they created do import. | Recreate each program in Fleeto and add its vehicles. Fleeto then takes over the matching reminders. |
| Tire readings | Not in Fleetio's API (and tires are a paid add-on). Fleeto has no tire tracking. | Export them from Fleetio before switching off. |
| Charging (EV) entries | Fleetio's API refused them on the test account. They probably need an account with EVs. | The import shows "not available". If you run EVs, ask for the import to be tested against your account. Until then, enter charges by hand. |
| Users and passwords | The API doesn't list users or give passwords. | The migration screen lists the contacts who had Fleetio access. The admin gives each one a Fleeto sign-in and a first password. |
| Issue priority | The API doesn't return an issue's priority, although Fleetio shows one. | Imported issues come in as "No Priority". Set the priorities again on open issues. |
| Inspection forms that were never used | The API returns a form's questions only inside submitted inspections. | Forms that have submissions are rebuilt from them. Recreate any form that was never submitted. |
| Acknowledged inspection failures | The API doesn't return acknowledgements. | Imported failures without an issue show as "Needs action". Acknowledge them again, or leave them. |
| Some comments | Comments import on issues, vehicles, fuel, charging and expense entries, contacts, vendors, work orders, service entries, service reminders and inspections. Comments on single inspection items, renewals, parts and purchase orders are skipped (the import run counts them). | Copy the few that matter by hand, or add their record types to the import's comment mapping. |
| Purchase orders, and inventory quantities and history | These are on Fleetio's Premium plan. On other plans the API refuses them. The import is written but has never run against real orders. | On Premium, test the import on your account before the switch. Otherwise there is nothing to import. |
| Tools / equipment | Fleetio's API refused them on the test account. Fleeto has no tools section. | Export them from Fleetio. |
| Custom field values | Fleeto has no custom fields (left out on purpose). | Export them from Fleetio. If you need a field, the admin adds it as a column in Fleeto. |
| Fault rules | Not imported, because Fleeto doesn't have fault rules yet (see below). | Note your rules. They come back when a telematics provider is connected. |
| Second-meter intervals on service reminders | Fleeto schedules reminders by date and the main meter only. | The reminder imports with its main schedule. The import tells you how many had a second meter. |
| Taxes, fees, markups and warranty credits on work orders and service entries | Fleeto keeps one discount and one tax. | The import folds the extras into the tax, so totals stay the same. Any total that differs is reported. |
| Service task groups (a task made of other tasks) | Fleeto has no task groups. | Each group imports as a plain task. |
| Labour clock-in and clock-out times | Fleeto records hours, not clock times. | The hours import. The individual clock times don't. |
| Reminder history before the move | Fleetio doesn't say when each past service was due. | Old services still show in the history. The on-time percentage counts only services done in Fleeto. |
| Driver licence expiry stored on the contact | Fleetio moved this to contact renewals. | Contact renewals import as they are. Check that each driver has a licence renewal. |
| Files on renewal reminders, expenses, places and tools | Fleeto can't attach files to these records. | The import lists them as errors. Download them from Fleetio, or attach them to the vehicle. |
| Vehicle specifications, registration month, status-change history | Fleeto doesn't store these yet. | Export them from Fleetio if you need them. |
| Watchers, saved views, saved reports, custom dashboards | Fleeto has none of these (see below). | Nothing to move. Note the ones you use. |
| Warranties, purchase and loan/lease details, linked trailers, motor pool reservations, accidents | Fleeto has no screens for these. | Export them from Fleetio. |
| Vehicle locations, GPS meter readings | Fleeto has no map or telematics yet. | Meter readings that came from GPS import as ordinary readings. Location history stays in Fleetio. |
| Records deleted in Fleetio during the move | An import can't see deletions. | The Cut-over Check notes the difference. Delete the rows in Fleeto by hand if needed. |

Also note:

- **Money is not converted.** Fleeto shows every amount in euros. An account kept in dollars
  imports its numbers unchanged, now labelled as euros.
- **Units are converted.** Miles, gallons, quarts, feet and pounds become km, litres, metres
  and kg.
- **Photos from inspection answers** download in theory, but no test inspection had one, so
  this has never been tried on real data.

## 2. Fleetio features not in Fleeto

In the order of Fleetio's menu, then its top bar and its Settings.

### Get Started
- Getting started goals, Take a Tour, Fleetio Academy: left out on purpose (Fleetio's own
  onboarding).

### Dashboard
- About ten of Fleetio's widgets: inspection failure-rate and submission charts, overdue
  inspections, faults, latest meter readings, vehicle locations, repair orders needing
  approval. Could be added later, one at a time.
- Recent comments / activity feed. Could be added later (the owner will be asked).

### ROI Overview
- The whole page. Could be added later.

### Fleet Map
- The map of vehicle locations. Left out for now (telematics comes later). Fleeto is ready to
  take readings from one provider.

### Vehicles
- Tire Readings. Left out (a paid Fleetio add-on). Could be added later.
- Replacement Analysis. Could be added later (the life and resale figures are already
  imported).
- VIN decode when adding a vehicle. Could be added later (needs an outside VIN service).
- Vehicle specifications (dimensions, weight, engine, …). Could be added later.
- Registration month. Could be added later.
- Usage per day (km per day from meter history). Could be added later.
- History of status changes. Could be added later.
- Labels on vehicles. Could be added later (labels exist on issues).
- Purchase, loan and lease details, linked trailers, motor pool reservations, accidents. Could
  be added later.

### Tools
- The whole section (Tool List, tool service entries, tool reminders). Could be added later.

### Inspections
- Fleetio's library of 8 ready-made forms. Left out on purpose (keep it simple): Fleeto has one
  "Daily vehicle check" and a Duplicate button.
- Location exceptions (warn when an inspection is done far from the vehicle). Could be added
  later. The phone's position is saved and shown when allowed.
- Sign-off of resolved issues before a new inspection. Left out on purpose: the inspection
  lists the vehicle's open issues instead.
- Second meter and meter photo on a form. Left out on purpose (keep it simple).
- Workflows beyond "create an issue for each failed item". Could be added later.
- Schedules by meter, and schedule rules that keep adding new vehicles. Left out on purpose:
  service reminders cover meter intervals, and "schedule many" adds vehicles once.
- Blocking photos from the phone's gallery. Left out on purpose (the camera opens first).

### Issues
- Watching an issue. Left out on purpose: the reporter and the people assigned get notified.
- AI "Auto-assign" priority. Left out on purpose (the reporter picks).
- Automations ("create a work order when an issue is created"). Could be added later.
- Fault rules (which fault codes open issues by themselves). Comes with telematics.
- Automatic recall lookup by VIN. Left out: Fleetio uses the US database, and the EU has no
  such feed.
- Creating a new contact from the "assigned to" picker. Left out on purpose.
- Linking a fault to an existing issue, or one issue for several faults. Could be added later.

### Reminders
- Forecast due date from usage per day. Could be added later. The list shows "km left"
  instead.
- Second-meter intervals. Left out on purpose (unused in practice, keep it simple).
- Watchers on reminders. Left out on purpose: admins and managers get notified.

### Service
- Auto Integrate repair orders. Left out on purpose (an outside service).
- AI "Assessment" card on work orders. Left out on purpose.
- Service task groups and merging two tasks. Could be added later.
- Labour clock in and clock out. Left out on purpose: the technician types the hours.
- Second tax, markups, fees, warranty credits, tax-free labour. Left out on purpose: one
  discount and one tax (VAT).
- "Users to notify" and "Alert time" for a work order's start. Left out on purpose: the
  assignee gets a notice.
- Labels and watchers on work orders and service entries. Could be added later.
- "Add to work order" on the issue page. Could be added later (link the issue from the work
  order instead).
- Reopening a completed work order. Left out on purpose: correct or delete its service entry
  instead.

### Contacts
- Merge two contacts. Could be added later.
- View Record History. Could be added later (Vantage has an audit log that could provide it).
- Integration links, SAML ID, language per user, login count. Left out.
- User invitations by email and the Invited / Dormant statuses. Left out: the admin sets a
  first password and passes it on.
- Read-only Viewer role. Could be added later (the owner agreed it can wait).

### Vendors
- Find Shops, shop network status and invites, rating. Left out on purpose (Fleetio's own
  network).
- Watchers, merging vendors, saved views. Could be added later.
- Turning a typed address into map coordinates. Left out on purpose (no outside service).
  Pick the spot on the map, or type the coordinates.

### Parts & Inventory
- Bulk Manage Parts. Left out: the admin edits many parts at once on the desktop.
- Purchase order approval (submit, approve, reject). Left out on purpose (keep it simple).
- Average cost per location, FIFO/LIFO costing, inventory sets, tire categories,
  cross-reference groups, stock changes from inspections. Left out on purpose (keep it
  simple).
- Reorder lead times and automatic purchase orders. Could be added later.

### Fuel & Energy
- Fuel card fields (card flag, alerts, capacity and location exceptions). Comes with a
  fuel-card connection.
- Charging History on the web. Could be added later: charges are on the desktop only for now.

### Places
- Location entries, visits and geofence alerts. Comes with telematics.
- Drawing a place's outline. Left out: outlines from Fleetio are shown but can't be edited;
  new places use a radius.

### Documents
- Auto-delete / expiry date on a document. Left out on purpose: expiring paperwork is a
  renewal, with the document attached to the vehicle.
- Labels on documents. Could be added later.
- Uploading a file without a record. Left out on purpose: every file belongs to a record.
- Files on renewals, expenses and places. Could be added later.
- Very large files and unusual formats (RAW, TIFF, …). Left out: photos up to the usual
  formats, documents PDF, Office, OpenDocument, text and CSV, 20 MB each.

### Warranties
- The whole section. Could be added later.

### Custom Records
- Custom record types. Left out on purpose (the owner's "no custom fields"): the admin adds
  tables and columns in Vantage instead.

### Integrations
- The integrations marketplace. Left out. Fleeto has an API that other software can use.

### Reports
- Advanced Analytics. Left out.
- 29 of Fleetio's 39 standard reports. Fleeto has the ten a fleet manager uses monthly; the
  others could be added later, one at a time. List-type reports are meant to become
  "Export CSV" on the list screens (not built yet). Reports about change history can't be
  added, because Fleeto doesn't keep that history.
- Saved reports, favourites and sharing. Left out: a report's link keeps its filters, so a
  bookmark or a shared link reopens it.
- A monthly report by email. Comes when an email channel is added.

### Top bar
- Search scope picker ("All", "Vehicles", …). Left out. Fleeto searches everything at once
  (see section 3 for what it finds).
- Disable Sample Data, Explore Plans, Buy Now. Not needed (Fleetio's trial and billing).

### Help & Support
- Fleetio's help chat and help centre. Left out: support comes from whoever installs Fleeto.

### Settings: your own account
- User Profile. (to confirm) Fleeto shows your name and role in the user menu; profile
  details are edited on the contact.
- Notification Settings (choose which notices you get). Left out on purpose: everyone gets a
  fixed set (see section 3).
- Custom Dashboards and My Saved Views. Left out.
- Login & Password: changing your own password. Could be added later: the admin sets
  passwords on the desktop.
- Appearance & Theme. Left out.
- Manage API Keys. Works differently: Vantage gives sign-in tokens for scripts.

### Settings: account
- General Settings. Fixed as defaults (section 4).
- Billing & Subscriptions. Not needed (self-hosted).
- Export Account Data. Could be added later. Reports export CSV; a full export of everything
  isn't built (to confirm what the desktop offers). The data is in the company's own database.
- Sandboxes. Left out. A company can run a second copy of Fleeto for testing.

### Settings: User Access
- Manage Users. Works differently: on the desktop, not the web (section 3).
- Security (password rules). Left out (to confirm whether Vantage enforces its own rules).
- Roles (the role builder). Left out on purpose (the owner's decision: fixed roles).
- Record Sets. Works differently: a manager can be limited to one group or region.

### Settings: Intelligence
- AI Service Advisor. Left out.

### Settings: Integrations
- Integrations Directory, Integration Links, Webhooks, External Connections. Left out. Could
  be added later if a company needs to connect other software.
- SAML Connectors (company single sign-on). Left out. Could be added later.

### Settings: Developer
- Fleetio MCP (AI assistants reading the account). Could be added later: Fleeto's API can
  offer the same, but it isn't switched on.

### Settings: Data Management
- Standard Records / Custom Records (field management). Left out on purpose (no custom fields).
- Saved Views. Left out.
- Labels. Partly: labels work on issues only (section 3).

### Settings: Dashboard
- Custom Widgets. Left out.

### Settings: Vehicles
- External Vehicle IDs. Left out. Could be added later with telematics.
- Expense Settings. Fixed as defaults (section 4).

### Settings: Inspections
- Inspection Settings. Not built; it holds only the location-exception limits (see
  Inspections). Waits for the owner's confirmation.

### Settings: Issues
- Fault Rules. Comes with telematics.

### Settings: Service
- Repair Priority Class Codes as an editable list. Left out on purpose: three fixed values.
- Reason For Repair and System/Assembly/Component codes. Works differently: one flat list
  instead of Fleetio's tree (section 3).

### Settings: Reports
- Saved Reports. Left out (see Reports).

## 3. Features in Fleeto that work differently or only in part

### Throughout
- **One "Add" dropdown is missing on the vehicle page.** Fleetio has one "Add" dropdown, and
  Fleeto shows several buttons. This is being fixed as part of a full comparison of every
  screen with Fleetio.
- **Lists page with Previous / Next.** The owner asked for lists that load as you scroll. Paging
  is in place now (to confirm when scrolling replaces it). Totals of money in the Fuel, Expense
  and Service History lists add up the rows on the current page only.
- **Settings lists** (groups, statuses, types, fuel types and so on) are edited by the admin on
  the desktop today. Add, Edit and Delete on the web are being added (UI parity pass).
- **Search** finds vehicles, contacts, vendors, issues, work orders, inspections and parts. It
  doesn't find fuel entries, service entries, reminders, renewals, places or documents.
- **Printing** (work orders, inspections, purchase orders, reports) uses the browser's own
  print, which can also save a PDF.
- **Records created in Fleeto are numbered from 10001**, so they don't clash with Fleetio's
  numbers while both are in use.

### People and access
- **Fixed roles** (admin, manager, technician, driver) instead of Fleetio's role editor. To
  change what a role may do, the app itself is changed. No read-only Viewer role yet.
- **Managers can be limited to one group** (and its subgroups) instead of Fleetio's Record
  Sets.
- **Users are managed on the desktop**: the admin gives a contact a sign-in, sets the first
  password and passes it on. Fleeto sends no invitation email.
- **Technicians and drivers see basic contact details** (name, email, group); phones, address,
  birth date, licence and pay rate are hidden from them.
- **Drivers can't change vehicle assignments** (Fleetio's Operator can). Only managers and
  admins can.
- **A contact with a sign-in is archived on the desktop**, not the web.

### Notifications
- **In the app only** (the bell and the Notifications page) until an email or SMS channel is
  added.
- **Fixed set of notices**: issue assigned, issue resolved or closed, work order assigned,
  service reminder due soon or overdue, renewal due soon or overdue, inspection due or
  overdue, part low on stock. No comment, @mention, status-change or "created" notices, no
  daily or weekly summary emails, no Archived folder.
- **Who gets them is fixed**: admins and managers for reminders and renewals, the driver for
  their own licence renewal and inspections, the people on the issue or work order.

### Vehicles and assignments
- **Assignment scheduler** has Week and Month views only (no Day view), and a bar has no
  View / Edit / Delete menu. Use the List view, or the desktop.
- **Ownership filter** on the vehicle list is on the desktop only.
- **Main photo**: the first photo of a vehicle, contact or part becomes its picture.
- **Meter readings** lower than an earlier one, or higher than a later one, are refused unless
  marked void. Fleetio voids outliers itself.

### Fuel and expenses
- **Fuel form** takes litres, price per litre and total: any two give the third.
- **No fuel economy** when the previous full tank is more than 2,000 km back (a missed entry is
  likely).
- **Out-of-range economy** shows in amber beyond 25% from the vehicle's average.
- **Recurring expenses** are created all at once, up front.
- **Charging entries** are on the desktop only (not on the web yet).

### Issues, faults and recalls
- **Recalls are entered by hand**, with "Create issue". Turning a recall into a work order is
  done through the issue.
- **Labels** exist on issues only, not yet on vehicles, vendors, fuel entries, work orders or
  documents.
- **Fault provider names** show Fleetio's code (for example "geotab").

### Service
- **One discount and one tax** on work orders.
- **Labour hours are typed**, not clocked. A technician types the labour rate too, since pay
  rates are hidden from technicians.
- **Completing a work order** asks for the date and odometer first.
- **A completed work order is read-only.**
- **Only open issues of the same vehicle** can be linked to a work order.
- **Codes (VMRS)**: one flat list instead of Fleetio's tree. The web form copies the task's
  codes and has no code picker yet.
- **A vendor's service entries and work orders** show on the desktop only, not on the web
  vendor page.

### Reminders and renewals
- **"Renew" on a renewal** records the renewal and moves the due date on. Fleetio only lets you
  edit the date (that still works in Fleeto).
- **Deactivating a service reminder** is done on the desktop.
- **The dashboard counts reminders**, not vehicles, so the number matches the list.

### Inspections
- **Photos and drawn signatures need the file key** (below). Until it is set, the inspector
  signs by typing their name.
- **One scrolling page** on the phone, not one question per screen.

### Parts and purchase orders
- **Purchase orders** go Draft → Ordered → Partly received → Received, plus Closed and
  Cancelled. No approval step. Technicians receive; only managers and admins order.
- **Stock can't go below zero.**
- **One unit cost per part**, set to the last price paid.
- **Measurement units** are a fixed metric list.
- **Low stock list** has no "vendor's last purchase order" column and no search or category
  filter.
- **A vendor's page** shows its purchase orders but no Parts tab. Parts and purchase orders have
  no comments.

### Documents and photos
- **Uploads need the file key.** Until the admin sets the file storage key
  (`SECRET_FILES_ROUTE_KEY`), uploads say "File storage isn't set up yet". Imported files show
  as normal.
- **No drop zone on new-record forms**: save the record first, then add files.
- **The Documents list** has no file-type or date filters yet.
- **Files are stored in the database** (up to 20 MB each), not in an outside file service.

### Home and reports
- **Fewer dashboard tiles** (see section 2). Monthly cost is one stacked chart.
- **The group picker** on the home page doesn't narrow renewals or inspection failures; they
  stay fleet-wide.
- **Ten reports**, for admins and managers only. Days are counted in UTC, so a fill-up just
  after midnight local time can count in the previous day or month.
- **Cost per km** uses distance from meter readings, and its base is the last reading before
  the period (Fleetio subtracts the lowest reading from the highest).
- **Export CSV** works on report screens, not yet on the plain lists.

## 4. Settings Fleetio has that Fleeto fixes as defaults

Fleeto has no settings pages for these. To change one, the app is changed (usually one
number in one file).

| Fleetio setting | Fleeto's fixed value |
|---|---|
| General Settings: units | Metric: km, litres, L/100 km (kWh/100 km for EVs). Hour meters for machines (litres and cost per hour). |
| General Settings: currency | Euros. Amounts are not converted on import. |
| General Settings: time zone | Report periods use UTC days (to confirm whether other screens follow the browser's time zone). |
| Vehicle units (system of measurement, fuel volume units) | Fixed metric; each vehicle chooses only km or hours for its meters. |
| Measurement Units (parts) | Each, set, pair, litre, metre, kg, tube, box. |
| Service Reminder Settings | Due soon 2 weeks before, or 500 km (25 hours for hour meters). Snooze 7 days. |
| Renewal due-soon threshold | 3 weeks. |
| When something is overdue | Reminders, renewals and inspection schedules count as overdue from the day after the due date. |
| When notices go out | Daily at 07:00, repeated every 7 days while still due. Issue and work order notices go out at once. |
| Fuel & Energy Settings | (to confirm what Fleetio's page holds) Economy in L/100 km; none after a gap of more than 2,000 km; amber beyond 25% from the vehicle's 90-day average. Personal fill-ups count in all costs. |
| Expense Settings | (to confirm what Fleetio's page holds) Fixed expense types list edited by the admin; no other options. |
| Maintenance Settings | (to confirm what Fleetio's page holds) One discount and one tax per work order, tax after discount. |
| Inspection Settings | No location-exception limits (the feature isn't built). |
| Report defaults | Open on the last complete month. At most 3 years and 5,000 rows per report. |
| Dashboard | Cost chart covers the last 6 months; the totals show the last complete month. |
| Cut-over Check | Ready when a full re-import finished within 24 hours with no failures and no missing rows. |
| Files | Photos JPEG, PNG, WebP, GIF, HEIC; documents PDF, Word, Excel, OpenDocument, text, CSV; 20 MB per file (10 MB for inspection photos). |

## 5. Found in the UI review

What the comparison of every Fleeto screen with Fleetio's turned up: controls and screens
that Fleetio has and the sections above don't mention. The owner's rule is that people find a
control where they used to click it, so many of these are being added now. In Fleetio's menu
order.

### Vehicles
- Add Vehicle, Edit and Archive on the web. Being added (UI parity pass). Until then they are
  on the desktop.
- Editing and voiding a meter reading on the web. Being added (UI parity pass).
- Deleting a meter reading on the web. Could be added later (voiding covers it).
- The "…" menu on each vehicle row and on the vehicle page. Being added (UI parity pass).
- Editing an expense entry on the web. Being added (UI parity pass).
- Deleting a fuel or expense entry from its row "…" menu. Being added (UI parity pass).

### Inspections
- Skip, Update Schedule Manually, Revert to Inspection Rules and Skip History on a schedule.
  Could be added later.
- Share Submission Link on a form. Left out on purpose: inspections are done by signed-in
  people, and sharing a link would open the app to people without a sign-in.
- View History on a form. Could be added later.

### Issues
- Resolve dropdown with Add to Service Entry and Draft Work Order / Add to Work Order. Being
  added (UI parity pass). This replaces the "could be added later" note under Service.
- Get Service at Shop. Left out on purpose (it uses Fleetio's shop network, see Vendors).

### Reminders
- Deleting a service reminder or a renewal reminder on the web. Being added (UI parity pass),
  from the row "…" menu.
- Add Multiple Vehicle Renewal Reminders. Could be added later.
- "Select to group" on Service Reminders. Could be added later.
- The Overdue / Due Soon / Snoozed vehicle counters on Service Reminders. Could be added later.
- Forecasting Settings. Left out on purpose: forecasting isn't built (see Reminders above).

### Service
- Work order "Make a Copy". Could be added later.
- Calendar and Resource Scheduler views of work orders. Could be added later.
- Editing a service task on the web. Could be added later: the admin does it on the desktop.
- Service Task Type and Default Category Code filters on Service Tasks. Could be added later.
- Issues tabs (Open / Resolved / Closed) and "Add Issue" inside the work order form. Could be
  added later.
- Print PDF of a service entry. Left out on purpose: the browser's print saves a PDF.

### Contacts
- Find Duplicates. Could be added later, with merging contacts.
- Profile tabs for Issues, Service Reminders and Inspections. Could be added later.
- The "…" menu on each contact row. Being added (UI parity pass).

### Vendors
- A Fuel Entries tab on a vendor page. Could be added later.
- Find Duplicates. Could be added later, with merging vendors.
- The "…" menu on each vendor row. Being added (UI parity pass).

### Parts & Inventory
- Deleting a part location on the web. Being added (UI parity pass), with the other settings
  lists.
- The "…" menu on each part and purchase order row. Being added (UI parity pass).

### Places
- Deleting a place. Being added (UI parity pass), from the row "…" menu.

### Documents
- "Upload Document" button on the list. Being added (UI parity pass).
- The "…" menu on each document row. Being added (UI parity pass).

### Reports
- Report search and the card / list switch. Could be added later.
- Favourite reports. Left out on purpose (no saved reports, see Reports above).

### Every list
- The header "…" menu with Export Data. Could be added later (see "Export CSV" in section 3).
- Import for each area (Import Vehicles, Import Fuel Entries, …). Left out on purpose: data
  comes in through the Fleetio migration.
- The checkbox column and bulk actions. Could be added later.
- "Save and Continue Editing" and "Save and Add Another" on forms. Could be added later.

### Top bar
- The "+" quick-add menu. Being added (UI parity pass).
- Notifications: the Archived tab (left out on purpose, see section 3) and the All Activity /
  Comments Only / @Mentions filters (left out on purpose: the notices are a fixed set without
  comments or mentions).

### Settings
- Add, Edit and Delete on the settings lists (Groups, Vehicle Statuses, Vehicle Types, Fuel
  Types, Part Categories, Part Manufacturers, and the others) for admins on the web. Being
  added (UI parity pass). This replaces "edited on the desktop" in section 3.
