# Work orders: statuses, the form, line items, labour and parts, totals, linked issues

Covers "Work order list", "Work order status tabs and settings", "Create / edit work order",
"Work order line items", "Labour time entries", "Work order totals", "Resolve issues from a work
order line", "Print / PDF a work order", "Technician's work orders", "Comments, labels and
watchers on work orders", the work order part of the import and "Pull a vehicle's work orders".
Completion is in `work-order-completion.md`. Studied 2026-12-15: /work_orders/96 (open sample),
/work_orders/new, test work order #103 on BSA103TRNS (agents/README.md, Test records), the API
before and after.

## What the user sees
- **/work_orders**: tabs by status (All, Open, Pending, Completed), columns Number, Vehicle,
  Status (coloured), Repair Priority Class, Issue Date, Scheduled/Actual start, Completion, Vendor,
  Assigned To, Total, Labels, Watchers.
- **/work_orders/new** "New Work Order": Vehicle *, Status * (Open), Repair Priority Class
  (help text above), Issue Date * (now), Issued By (me), Scheduled Start Date, Actual Start Date,
  "Send a Scheduled Start Date Reminder" (to "Users to Notify", "Alert Time"), **Start Odometer**
  [mi] ("Last updated: 4,112 mi (Today)", Void), Expected Completion Date, Actual Completion Date,
  "Use start odometer for completion meter" (checked; "Uncheck if meter usage has increased since
  work order start date"), Assigned To, Labels, Vendor, Invoice Number, PO Number.
  **Issues** (after a vehicle is picked): tabs Open / Resolved / Closed of the vehicle's issues,
  "Select any issues that were resolved as part of this service", per row "Link to Line Items";
  "Add Issue". **Line Items**: "View Service Reminders (7)" opens the vehicle's reminders, each
  with its intervals, thresholds and "1 week from now · 82 miles overdue", and "Add" puts its task
  on the work order; "Search Service Tasks…"; each task line shows Labor $, Parts $, Subtotal,
  "Last Completed: 3 weeks ago · 4,080 mi ago", "Next Due: …", buttons **Add Labor**, **Add Part**,
  **Link Issues**, notes, Maintenance Categorization. **Add Labor** dialog: Technician *, Labor
  Hours (chips 15m … 4h), Hourly Rate (filled from the technician's rate: Alice Rolfson $59),
  Service Task, Note, "Subtotal 1.00 hrs x $59.00 /hr". **Cost Summary**: Subtotal, Labor, Parts,
  Discount (% or $ toggle), Tax (% or $ toggle), Total. Photos, Documents, Comments.
- Typing a labour amount straight on the line works (no technician); once a labour item exists,
  the line's labour is the sum of its items (typed 50 → 59 after adding Alice 1 h × 59).
- Saving with a start odometer but no Actual Start Date is refused: "Actual Start Date can't be
  blank if an odometer value is entered" ("Start Odometer is invalid").
- **/work_orders/103** (the URL uses the number): header Watch, More Actions, **status button**
  (menu Open / Pending / Completed), Edit, Edit Labels; Details (Vehicle, Status, Repair Priority
  Class, Service Entry (once completed), Issued By, Assigned To, dates, Duration, Odometer,
  Completion Odometer, Description, Vendor, Invoice, PO), **Resolved Issues** ("#4 · Brake light"),
  an AI "Assessment" card, Line Items with labour rows "Alice Rolfson ( 1 hr ) x $59.00", cost
  summary "Discount (10.0%) −$7.90, Tax (21.0%) +$14.93, Total $86.03".
- Editing sample work order #96 failed with "Sorry, it looks like something isn't working" (a
  Fleetio bug on sample rows; not a rule).

## What the API shows
- `work_order_statuses`: Open (default, teal, position 1), Pending (orange, 2), Completed
  (`completed: true`, olive, 3, "Finished - corresponding service reminders updated and issues
  resolved"); name, description, color, default, completed, position.
- `work_orders` (100 in the sample: 96 completed, 3 open, 1 pending): number "#103" (text), state
  `active` / `completed`, work_order_status_id, issued_at, issued_by_id, started_at, scheduled_at,
  expected_completed_at, completed_at, duration_in_seconds, contact_id (assigned to), vendor_id,
  invoice_number, purchase_order_number, description, vmrs_repair_priority_class {id, name},
  discount_type `percentage`/`fixed`, discount_percentage, discount, tax_1_type, tax_1_percentage,
  tax_1, tax_2*, warranty_credits*, labor_subtotal, parts_subtotal, subtotal, total_amount
  (decimals), starting `meter_entry` (meterable WorkOrder, category "starting"),
  `ending_meter_same_as_start`, `issues` [{id, name}], `labels`, `comments`.
- `work_order_line_items` (inline): item_type ServiceTask, item_id (task), description, position,
  labor_cost, parts_cost, subtotal, vmrs_reason_for_repair, vmrs_system_group / system / assembly
  / component, issues, and `work_order_sub_line_items`: item_type **Contact** (labour: contact,
  quantity = hours 0.295, unit_cost = rate 65.0) or **Part** (item_id null in the sample →
  free-text part "Engine oil", quantity, unit_cost). `labor_time_entries` empty everywhere.
- #103 before completion: labor_subtotal 59, parts_subtotal 20, subtotal 79, discount 7.9
  (10 %), tax_1 14.93 (21 %), total 86.03; the line kept labor_cost 59 / parts_cost 20 with one
  Contact sub-line (1.0 × 59). The line added from the reminder carried no reminder id on the
  work order (it appears on the service entry line, see completion).
- Formula (checked on the form with two sets of numbers): subtotal = labour + parts; discount =
  subtotal × % (or the fixed amount); **tax = (subtotal − discount) × %** (or fixed); total =
  subtotal − discount + tax; each amount rounded to cents (71.10 × 21 % = 14.931 → 14.93).

## Anti-patterns
- Number as text "#103": ours an integer shown "#103" (as issues).
- Two tax lines, warranty credits, labour and parts markups, fees, "tax-free labour": six
  money knobs; the sample uses none. Ours: one discount and one tax (VAT), each % or fixed.
- The line's typed labour amount silently replaced once a labour item is added: two sources for
  one number. Ours: amounts come only from items; a flat amount is an item with no technician
  (quantity 1).
- Polymorphic sub-line items (`item_type` Contact / Part): ours one `work_order_item` table with
  `kind` and two nullable references.
- Clock in / clock out labour time entries: unused in the sample; ours: hours typed on the labour
  item (Q-06-3).
- "Users to Notify" / "Alert Time" per work order: ours notifies the assignee (notification
  table, chunk 07); no per-record alert times.
- The Assessment card (Fleetio AI): "Around the request".

## What Vantage already does
- Lists with tabs as filters, quick filters, search, the detail page, live updates (the manager
  sees the technician's status change at once): binder on the desktop, web screens over the API.
- Totals: `rollup:` sums of item amounts by kind, and `expr:` columns for subtotal, discount, tax
  and total (SurrealDB computes them; they are sortable, filterable and used by query tables).
- Comments and labels: the shared `comment` table gains a `work_order` column; labels a
  `work_order_label` link table (05). Photos and documents: chunk 11.
- Print: the web work order page has a print stylesheet; the browser prints or saves a PDF
  (Q-06-6). No PDF engine.

## Our design

### Tables
`work_order_status`: name (required, unique, title), description, color (an app status colour),
position (int), is_default (bool; exactly one, hook "Open is already the default"), is_completed
(bool; reaching it completes the work order; at least one status has it, hook "Keep one completed
status"), conventions. Seeded like Fleetio: Open (teal, 1, default), Pending (orange, 2),
Completed (olive, 3, is_completed). `before_delete`: "Pending is used by N work orders".

`work_order`:

| column | type | notes |
|---|---|---|
| number | int, unique, required | "#103"; expr `title` "#103 BSA103TRNS" |
| vehicle | → vehicle, required | |
| status | → work_order_status, required | default the `is_default` one; changed only by `set_work_order_status` / `complete_work_order` |
| repair_priority | enum `scheduled` / `non_scheduled` / `emergency` | service-tasks.md |
| issued_at | timestamp, required | default now |
| issued_by | → contact | default session.contact_id |
| assigned_to | → contact | a technician or anyone; Fleetio "Assigned To" |
| vendor | → vendor | service vendors (`is_service`), not archived |
| scheduled_start_at, started_at, expected_completion_at, completed_at | timestamp | completed_at set by completion |
| start_meter | float | the vehicle's unit; writes a `meter_entry` (column `work_order`) |
| completion_meter | float | set by completion (default start_meter) |
| invoice_number, po_number, description | string | |
| discount_type, tax_type | enum `percent` / `fixed`, default percent | |
| discount_value, tax_value | float, default 0 | percent 0–100, or EUR |
| labor_subtotal | rollup sum `amount` over `items` where kind labor | EUR |
| parts_subtotal | rollup sum `amount` over `items` where kind part | EUR |
| subtotal, discount_amount, tax_amount, total | expr (SurrealDB) | formula below; EUR |
| is_completed | expr | `status.is_completed` |
| service_entry | → service_entry | set by completion |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

Formula (the only place it is written; `service_entry` uses the same):
```
subtotal        = labor_subtotal + parts_subtotal
discount_amount = discount_type == percent ? round(subtotal * discount_value / 100, 2) : discount_value
tax_amount      = tax_type == percent ? round((subtotal - discount_amount) * tax_value / 100, 2) : tax_value
total           = subtotal - discount_amount + tax_amount
```

`work_order_line` (one per service task done):

| column | type | notes |
|---|---|---|
| work_order | → work_order, required | |
| service_task | → service_task, required | not archived on insert |
| description | string | notes |
| position | int | order |
| vmrs_system, vmrs_reason | → vmrs_code | default from the task |
| service_reminder | → service_reminder | set when added from "View service reminders"; completion also matches by task (completion note) |
| labor_cost, parts_cost | rollup sums of `items` by kind | |
| subtotal | expr | labor_cost + parts_cost |

`work_order_item` (labour and parts under a line):

| column | type | notes |
|---|---|---|
| work_order | → work_order, required | same as the line's (hook sets it from the line) so the work order rolls up in one hop |
| line | → work_order_line, required | |
| kind | enum `labor` / `part`, required | |
| contact | → contact | labour: the technician (optional: a flat labour amount has none) |
| part | → part | chunk 10 adds the column; until then parts are free text |
| description | string | "Engine oil" |
| quantity | float, required, > 0 | hours for labour |
| unit_cost | float, ≥ 0 | labour: default the technician's `hourly_labor_rate` |
| amount | float | normalise: round(quantity × unit_cost, 2) |

`work_order_issue` (link table, id from the pair): work_order, issue. `issue` (05) gains
relation `work_orders` through it; `meter_entry` gains `work_order`; `comment` gains
`work_order`; `work_order_label` (work_order, label).

### Hooks
- `work_order_item`: `normalise` sets `work_order` from the line, the rate default, `amount`;
  `validate` "Enter hours above 0" / "Enter a quantity above 0", "The rate can't be negative";
  refuses when the work order is completed (below).
- `work_order` `validate`: discount/tax percent within 0–100 "A percentage is between 0 and 100",
  fixed values ≥ 0; `started_at` required when `start_meter` is set ("Enter the actual start date
  for the start odometer", as Fleetio); a completed work order is read-only: an update whose
  stored status is completed throws "Work order #103 is completed. Change its service entry
  instead." (lines and items check their work order the same way).

### Actions (`kind: script`, `atomic: true`)
- `save_work_order` (new and edit; label "Save work order"; params id, vehicle, repair_priority,
  issued_at, issued_by, assigned_to, vendor, scheduled_start_at, started_at,
  expected_completion_at, start_meter, start_meter_void, invoice_number, po_number, description,
  discount_type, discount_value, tax_type, tax_value, issues (list of issue ids), lines (list of
  {id?, service_task, description, vmrs_system, vmrs_reason, service_reminder, items: [{id?,
  kind, contact, part, description, quantity, unit_cost}]}); `returns: { work_order: string,
  number: int }`):
  new → number = highest + 1 (imported numbers kept), status = the default; replaces lines,
  items and issue links with the lists given; writes or updates the start meter entry (note "Work
  order #N", `work_order` set; 01's reading rule applies). Refusals: "This vehicle is archived";
  "Pick a service task for each line"; "Issue #12 is on another vehicle"; "Issue #12 is not open"
  (only open issues can be linked; Fleetio's Resolved/Closed tabs are for viewing); "<task> is on
  this work order twice". When `assigned_to` changes to someone other than the actor: a
  `notification` kind `work_order_assigned` (07, notifications.md). Writes an event comment
  "created work order" / "assigned Alice Rolfson".
- `set_work_order_status` (row action, label "Change status", param status): to a non-completed
  status: sets it, event "changed status to Pending"; to a completed status: runs
  `complete_work_order`; from a completed work order: refused (hook message above).
- `complete_work_order`: `work-order-completion.md`.
- `delete_work_order` (row action, admin and manager, confirm "Delete work order #103 with its
  lines?"): refuses a completed one "Delete its service entry first"; deletes items, lines, issue
  and label links, comments, the meter entry, then the work order.
- `link_issue_to_work_order` (row action on `issue`, label "Add to work order", param
  work_order: open work orders of the issue's vehicle): adds the link row. The issue page's
  **Resolve ▾** gains "Create work order" (opens the new work order with the vehicle and this
  issue) and "Add to work order" (this action), as Fleetio's "Draft Work Order" / "Add to Work
  Order".

API entity `work_order`, `work_order_line`, `work_order_item`, `work_order_issue`: `deny:
{ actions: [insert, update, delete] }`; writes go through the actions (the line/item editing is
one form posting to `save_work_order`). Desktop binders read-only with the actions.

### Who (role rules; access tests)
admin, manager: all. technician: read all work orders; create; edit and change status of open
ones; complete; can't delete. driver: no access to work orders (Fleetio's Operator default has
none; they see their issue's "Resolved by work order #103" text on the issue). Group-limited
managers follow 02's group rule through `vehicle`.

### Import (`import_work_order_statuses`, `import_work_orders`)
- `work_order_statuses` → `work_order_status:f<id>` (name, description, color mapped to the
  nearest app colour, position, is_default = default, is_completed = completed). Our seeded rows
  are matched by name first.
- `work_orders` (`table/fleetio_work_order.yaml`, conditions `vehicle_id`, `updated_after`) →
  `work_order:f<id>`: number = digits; status `work_order_status:f<id>`; repair_priority from
  `vmrs_repair_priority_class.code` (1 scheduled, 2 non_scheduled, 3 emergency); assigned_to
  `contact:f<contact_id>`; issued_by `contact:f<issued_by_id>`; vendor `vendor:f<id>`;
  start_meter from the starting meter entry (converted to km when the vehicle's Fleetio unit is
  mi; the meter entry imported as `meter_entry:f<id>` with `work_order` set); completion_meter
  from the ending meter entry, or the start meter when `ending_meter_same_as_start`; discount
  and tax: type and percentage/amount as given; **tax_2, warranty credits, markups and fees are
  folded**: tax_2 ≠ 0 → tax becomes fixed tax_1 + tax_2; warranty credits ≠ 0 → discount becomes
  fixed discount + credits. Lines → `work_order_line:f<id>` (task `service_task:f<item_id>`,
  description, position, VMRS codes). Sub-lines → `work_order_item:f<id>`: Contact → labor
  (contact, quantity, unit_cost), Part → part (description = item_name or description; the part
  link when chunk 10's parts exist). A line whose items don't add up to its labor_cost /
  parts_cost (typed amounts, or no items at all, as on #102) gets an item `work_order_item:fl<line
  id>` / `fp<line id>` (kind labor / part, quantity 1, unit_cost = the difference, description
  "Labour" / "Parts"). `issues` → `work_order_issue`. `service_entry` link from the service entry
  import. After the row: when our total differs from `total_amount` by more than 0.01, an
  `import_error` "Totals differ: Fleetio 86.03, Fleeto 85.00" (the row is kept). Completion
  effects are not re-run on import. Runs after vehicles, contacts, vendors, issues, service tasks,
  statuses. `pull_vehicle` adds `work_orders?filter[vehicle_id]`. Comments on WorkOrder join the
  comment import map. Migration rows "Work order statuses", "Work orders".

### Screens (web)
- **Work Orders** list: tabs All + one per status (from `work_order_status`, ordered by
  position) with counts; quick filters vehicle, group, assigned to, vendor, repair priority,
  label, date range; search on number, vehicle, invoice. Columns: Number, Vehicle, Status chip in
  its colour, Repair priority, Issued, Scheduled start, Completed, Vendor, Assigned to, Total,
  Labels.
- **Work order** page: header "#103", status button with the statuses menu (Completed → the
  completion dialog), Edit (open only), ⋯ (Delete, Print); Details card in Fleetio's order;
  "Resolved issues" card; Line items with labour/part rows; Cost summary; right column comments
  and labels.
- **New / Edit work order**: Fleetio's form and help texts; issues picker of the vehicle's open
  issues; "Add from reminders (N)" lists the vehicle's active reminders with status and next due,
  "Add" puts the task on with `service_reminder` set; "Add labour" (technician, hours chips
  15m…4h, rate filled from the technician), "Add part" (description or part, quantity, unit
  cost); live cost summary computed in the browser with the formula above (the saved total comes
  from the database).
- **My work orders** (technician home): open work orders assigned to me, oldest first.
- Vehicle profile tab **Work Orders**; vendor page tab **Work Orders**.
- Print: a print stylesheet on the work order page (company name, vehicle, lines, totals,
  signature line).
- Desktop: Service → Work Orders (binder, actions), Settings → Work Order Statuses.

## Scenario
`tests/scenarios/work_order.yaml` (fixture `service`), scenario `work-order`: save with a labour
item at the technician's rate, a part, 10 % discount and 21 % tax (Fleetio's #103 numbers: 79 →
86.03), the issue link, the start meter entry and the assignee notification; what-ifs: issue on
another vehicle, zero hours. Totals are `expr:` columns: the step's `db:` callback states the
formula (as the skill prescribes), and the expr is checked live once with `run_data_script`
against a work order with these numbers. Role limits: `access_test_run`.

## Decisions during build (chunks 06/07, 2026-12-15)
- Built as specced: `service_task`, `service_task_category`, `vmrs_code`, `work_order_status`,
  `work_order`, `work_order_line`, `work_order_item`, `work_order_issue`, `service_entry`,
  `service_entry_line`, `service_entry_issue`; `lib/service.rhai` (`totals`, `save_work_order`,
  `complete_work_order`, `apply_service_entry`, `save_service_entry`, `delete_service_entry`,
  `delete_work_order`); actions `save_work_order`, `set_work_order_status`,
  `complete_work_order`, `delete_work_order`, `save_service_entry`, `delete_service_entry`,
  `save_service_task`. Scenarios `work_order.yaml` green (the `actions.complete_work_order(job)`
  and `to_string().starts_with` conventions both work).
- Totals: labour and parts are roll-ups; subtotal, discount, tax and total are SurrealDB
  expressions written once per table with the formula of `lib/service.rhai totals()`; checked
  live (1.5 h × 45 + 48, −10 %, +21 % = 125.78; Fleetio's #103 numbers in the scenario). The
  vehicle cost card's `service_cost` sums the same formula per entry.
- `save_work_order` replaces lines and items with the lists given (no line ids are kept); the
  web form always sends the whole work order. Fields not in `args` are kept on edit.
- Completion: `set_work_order_status` to a completed status calls `complete_work_order` (not
  atomic itself, since an atomic action can't call another); the web asks for date and odometer
  first. A completed work order is read-only by its hook (also its lines and items), except a
  Fleetio re-import and the "un-complete" done by `delete_service_entry`.
- A service entry line is linked to a reminder (and records the due point and on-time) only when
  it resets it; an older entry leaves the reminder unlinked.
- Labour rate: the technician's `hourly_labor_rate` is a personal field the role rule hides from
  technicians, so a technician types the rate (the office's form fills it). Labour amounts on a
  work order are visible to technicians, as in Fleetio. No exception was added to lift the rule.
- Not built: labels and watchers on work orders, the issue page's "Add to work order", VMRS
  pickers on the web lines (the task's codes are copied), the vendor page's service tabs on the
  web, labour clock in/out.
- Import (areas `vmrs_codes`, `service_tasks`, `work_order_statuses`, `work_orders`,
  `service_entries`; `import_service_tasks`, `import_work_orders`; pull_vehicle): 59 + 10 VMRS
  codes, 400 tasks, 3 statuses (matched to the seeded ones), 100 work orders with 293 lines and
  642 items, 100 service entries with 298 lines. Lines and sub-lines travel as JSON text in the
  Fleetio tables. Sub-line amounts are kept unrounded on import so lines add up as Fleetio's do;
  a total check reports differences above 5 cents (Fleetio's sample rounds per line): 4 service
  entries remain, by 4–5 cents. Fees and markups fold into a fixed tax, as tax 2 does.
- Fleetio's API returns only 100 work orders (#103 and #104, our test records, are missing even
  by id) and ignores `filter[vehicle_id]` / `filter[updated_at]` on these endpoints: our tables
  filter by vehicle themselves; FEEDBACK.md.
- New work orders continue after the highest imported number, so the first Fleeto work order is
  #103 (Fleetio's own #103 isn't importable).
- Desktop: Service → Service History, Work Orders (Add, Change status, Complete, Delete through
  `work_order_form`, `status_form`, `complete_form`, `confirm_delete`), Service Tasks (archive /
  restore), Service Programs; Settings → Work Order Statuses, VMRS Codes, Service Task
  Categories, Notifications. Web: Work Orders (status tabs, filters, search, ↑↓/Enter), My Work
  Orders, work order page (status menu with the completion dialog, print stylesheet with
  signature lines), new / edit form, Service History list / page / form, Service Tasks, vehicle
  profile tabs Service History and Work Orders, global search finds work orders.
