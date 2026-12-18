# Architecture review

## 2026-12-15: first review

**Trigger:** size threshold. All 13 chunks are built, and `action/`, `table/` and the web app
(`web/fleeto/src`, 85 files) are each past 60 files. No earlier review exists, so these
counts are the baseline the next trigger is measured against (+20 actions, +15 tables,
+25 web components, or a new area).

| folder | files | notes |
|---|---|---|
| `action/` | 145 yaml | 22 `*_form`, 22 `import_*`, 9 `delete_*`, 3 `notify_*` |
| `table/` | 110 yaml | 33 `fleetio_*` cmd tables, 13 report/query tables, 64 data tables |
| `page/` | 49 yaml | 14 settings lists |
| `lib/` | 18 rhai | `fleetio_import.rhai` 1,952 lines, `service.rhai` 570 |
| `workflow/` | 6 yaml | |
| `api/fleeto.yaml` | 655 lines | 57 entities, all `read_only: true`; 37 actions by key |
| `web/fleeto/src/components/` | 30 tsx + 6 ui | one file per area (Service.tsx 1,216 lines, Parts.tsx 1,002) |
| `web/fleeto/src/pages/` | 36 tsx | 8 of them galleries |
| `web/fleeto/src/lib/` | 7 ts | `report.ts` 621 lines |
| `tests/` | 19 access, 17 scenario, 12 fixture files | |
| `menu/left.yaml` | 47 pages in 13 sections | web `AppShell.tsx`: 38 links in 14 sections |

What comes next shapes the fixes: a mobile app on the same API, telematics providers writing
readings with a `source`, email/SMS channels for notifications, and companies customising the
app after download. So the fixes put each rule in one place that a second client, a new
provider or a company changing a role can find.

### Fix now

#### 1. Throw-only table rules and their exception lists (access rules in the wrong place)

Every API entity is `read_only: true` (`api/fleeto.yaml`, 57 of 57). No client can write any
table directly. Seven table rules still only `throw` to block client writes, then list every
writing action as an exception. That is 71 exception lines, and each one lifts the whole rule
for that action:

| table rule | throws | exceptions |
|---|---|---|
| `table/attachment.yaml:70-88` | insert, update, delete | 12 actions |
| `table/inventory_entry.yaml:46-59` | insert, update, delete | 7 |
| `table/purchase_order.yaml:96-109` | insert, update, delete | 7 |
| `table/purchase_order_line.yaml:30-41` | insert, update, delete | 4 (a subset of purchase_order's) |
| `table/inspection.yaml:66-81` | insert, update (non-admin) | 8 |
| `table/inspection_answer.yaml:75-96` | insert, update (non-admin) | 12 (7 shared with inspection) |
| `table/comment.yaml:44-85` | author/kind checks, deletes | 21 |

`import_area` is listed on four of these and `pull_vehicle` on three. The lists are copied by
hand, not `!include`d, but they overlap and grow with every chunk (the "chunk NN" comments in
them).

Fix:
- Delete these seven `invariants:` blocks. `read_only: true` on the entities already refuses
  clients (vantage-queries `multi-tenant.md`, "A role, or an exception").
- `comment`: `normalise` already sets the author (`table/comment.yaml:93-95`). Move the two
  checks that still matter, "kind is `comment`" and "only your own comment changes", into
  `lib/comment.rhai problem()`. The `validate` hook already calls it for every writer.
- `inventory_entry` is a journal that is never changed. If `delete_service_entry` only
  *inserts* reversals, give the table its own `deny: [update, delete]`, which also binds the
  desktop. If it deletes rows, keep the journal rule but limit it to update and delete.
- `datasource/fleeto.yaml`: "Only an admin can delete inspections" at :159 and :364 repeats
  the guard in `delete_inspection.yaml:15`, and it is the only reason `discard_inspection` is
  an exception (:429-431). Drop both throws and the exception. The two remaining exceptions,
  `sign_in` (:425) and `archive_contact` (:428), each get a `when:` (`session.role == ()` and
  `session.role == "admin" || session.role == "manager"`), as the skill asks.
- Re-run `access_test_run` and `test_run`. Check that `create_issue_from_failure` and
  `pull_vehicle` still pass the datasource rule's inspection checks (:360-365) once they are
  no longer exceptions.

#### 2. Role guards: 115 actions, two spellings, mirrored in the rule and copied into the web

115 actions start with a `session.is_desktop() || …` guard. The same role sets are written
in different ways:
- admin/manager written `==` in 17 actions (e.g. `archive_contact:13`, `save_contact:38`,
  `assign_vehicle:22`), and as `["admin","manager"].contains` in 24 (e.g.
  `save_purchase_order:30`, `save_reminder:26`, `notify_reminder:17`).
- admin/manager/technician in 21 (e.g. `save_work_order:43`, `adjust_stock:27`).
- The identical "Only an admin can import from Fleetio" in 24 (every `import_*`,
  `download_attachment:18`, `download_answer_photo:15`).
- `let may_change = …` in 6 (`save_issue:38`, `save_fuel_entry:81`, `save_work_order:52`, …).
- `let role = if session.is_desktop() {"admin"} …` in 5 (`delete_attachment:18`,
  `rename_attachment:19`, `set_default_photo:20`, `start_attachment_upload:24`,
  `run_report:25`).

The role rule in `datasource/fleeto.yaml` then refuses most of the same writes again, with
different wording. Some examples:
- `delete_issue:13` repeats :136/:286.
- The expense actions repeat :264-266.
- `save_contact` repeats :310.
- vendors repeat :416-417.
- service programs repeat :326.

The web copies the rules a third time, so it can hide buttons:
- `auth.ts:99-107`, six helpers called about 55 times in 22 files.
- 10 direct `role ===` checks, e.g. `AttachmentsPanel.tsx:48-49` (a copy of
  `start_attachment_upload:32-36`, which is itself a copy of the rule at :406-410),
  `Fuel.tsx:194` (the driver's 24-hour edit) and `Issues.tsx:269`.

A mobile app would have to copy them a fourth time. A company that changes what a technician
may do has to find all three copies.

Fix:
- `lib/roles.rhai`: one map from action key to roles, plus `may(session, key)` (the desktop
  is always allowed). Each action's first line becomes
  `import "roles" as r; if !r::may(session, "save_contact") { fail(r::refusal("save_contact")); }`.
- A new read-only API action `my_permissions` returns the map for the caller. `auth.ts`
  reads it once at sign-in, and the six helpers become `can("save_contact")`. The mobile app
  gets the same call.
- The row-level "may edit this one" rules (`Fuel.tsx:194`, `Issues.tsx:269`) stay on the
  server: the save action refuses, and the web shows its error.
  If buttons have to hide per row, see the question below.
- Vantage has no `roles:` key on an action, which forces the per-body line: FEEDBACK.md "No
  declared roles on an action".
- Leave the datasource rule's *data* rules as they are (a vehicle's status only, a driver's
  own entries for 24 hours, reminder schedule fields, meter readings fixed, schedule
  settings). They say what a row may become, not which action may run. Prune its blanket
  `no_writes` mirrors later (fix when needed, item 13).

#### 3. Owner fields set in actions, not in the table

Who did something is set by each action rather than by the table:
- `if session.contact_id != () … X = session.contact_id` is written 8 times:
  `acknowledge_failure:25` (acknowledged_by), `order_purchase_order:25` (ordered_by),
  `save_fuel_entry:72` and `save_charging_entry:69` (recorded_by), `save_purchase_order:98`
  (created_by), `start_attachment_upload:53` (uploaded_by), `start_inspection:31`
  (inspector) and `renew:50` (author).
- `let actor = if session.contact_id == () …` is written 10 times (`adjust_stock:35`,
  `complete_work_order:38`, `delete_service_entry:27`, `receive_purchase_order:35`,
  `renew:44`, `save_service_entry:43`, `save_work_order:51`, `set_work_order_status:34`,
  `snooze_reminder:27`, `transfer_stock:35`). It copies `lib/issue.rhai:235 actor()`.
- The inspector check `let me = …i::bare` is written 5 times
  (`confirm_answer_upload:19`, `discard_inspection:17`, `save_answer:26`,
  `start_answer_upload:25`, `submit_inspection:25`), and the attachment `me` line 5 times.

Only `comment.author` is set by a hook (`table/comment.yaml:93-95`). A mobile or telematics
writer that forgets the line records no owner.

Fix:
- Set each owner column in its table's `normalise` on insert, as comment does: fuel_entry,
  charging_entry, purchase_order (created_by), inspection (inspector), and inspection_answer
  / inventory_entry where they carry one.
- `attachment` has no hooks because of the 1 MB limit, so its owner stays in
  `lib/attachment.rhai prepare()`.
- One `actor(session)` and `me(session)` in `lib/stamp.rhai`, used by the actions that need
  the value for events.

#### 4. Copied helpers in lib: `bare`, numbering, `find`

- **`fn bare`** is defined 11 times in lib: `attachment:4`, `inspection:6`, `notify:6`,
  `fleetio_import:912`, `reminder:69`, `parts:17`, `renewal:6`, `issue:75`, `stamp:31`,
  `scope:30`, `service:18`. It is also a closure in `datasource/fleeto.yaml:79`,
  `table/comment.yaml:48` and `table/notification.yaml:57`, inline in 11 report tables
  (e.g. `report_fuel.yaml:39`), and inline 3 times in `mark_notifications_read:15,19,25`.
  Related copies: `find` (7), `blank` (9), `num` (6).
- **Numbering from 10001** is written three times, and each copy says it copies another:
  `lib/issue.rhai:32-34`, `lib/service.rhai:175-177` and `lib/parts.rhai:234-236`.
  The bodies are identical apart from the table.
- **Fix:** keep `bare`, `find`, `blank` and `num` once, in `lib/stamp.rhai` (it is already
  imported by 48 tables). Add `next_number(tbl)` there, holding the 10001 rule and its reason
  once, and make the three callers use it. The rule script's closure has to stay, because rule
  scripts can't `import` (FEEDBACK.md "Rule scripts can't import lib/"). The comment and
  notification closures disappear with item 1 and item 6.

#### 5. Records with comments, files and a timeline: eight places per parent, and cascades that miss

`comment` has one link column per parent (`table/comment.yaml:17-33`, 14 parents) and
`attachment` has 11 (`table/attachment.yaml:20-42`, plus `subject_type`, `subject_id` and
`subject_label`). Making a table commentable means editing:
- `table/comment.yaml`
- `lib/comment.rhai:5 parents()`
- `datasource/fleeto.yaml:59-74 comment_parents`
- `api/fleeto.yaml:203-207`
- the comment exceptions (gone after item 1)
- the delete action's cascade
- the web page's `add_comment` call

Attachable means editing:
- `table/attachment.yaml`
- `lib/attachment.rhai:27,31,68`
- the rule at :406-410
- `start_attachment_upload:32-36`
- `api/fleeto.yaml:565-570`
- `AttachmentsPanel.tsx:48-49`

Two of these places have already drifted apart:
- **Bug:** `delete_purchase_order` doesn't delete the order's comments, although
  purchase_order is a comment parent.
- **Bug:** no delete action removes the record's attachments, so files are left orphaned
  (`delete_issue`, `delete_fuel_entry`, `delete_work_order`, `delete_service_entry`,
  `delete_inspection`, `delete_purchase_order`).

The comment cascade loop is copied in `delete_issue:12`, `delete_fuel_entry:22`,
`delete_expense_entry:13`, `delete_expense_series:26`, `delete_inspection:21` and
`lib/service.rhai:524,566`. Timeline-event builders are copied 4 times: `lib/comment.rhai:20`,
`lib/issue.rhai:228`, `lib/service.rhai:107`, and inline in `renew:49`.

Fix:
- `lib/records.rhai parents()`: one registry of each record type's label, vehicle path, the
  field roles that read it, and whether it is commentable or attachable. `lib/comment.rhai`,
  `lib/attachment.rhai` and `start_attachment_upload` read it.
- `cleanup(handles, parent, id)` deletes comments and attachments. Every `delete_*` action
  and `lib/service.rhai` call it.
- `lib/comment.rhai event()` is the only timeline builder.
- The rule's `comment_parents` copy stays until rule scripts can import (FEEDBACK.md). A
  comment beside each copy names the other.

#### 6. Notifications: three near-identical "due" senders before channels arrive

`notify_reminder`, `notify_renewal` and `notify_inspection_schedule` share about 90% of their
code:
- the guard (:17/:18/:16)
- the 7-day `due` and `announced` window (:23-24/:23-24/:21-22)
- `recipients_for_vehicle`
- the same `atomic { nt::notify … patch notified_status } else patch status` tail

`lib/notify.rhai:36-42` hard-codes the subject columns. The channel seam itself is good:
`send_notification` is the one action to replace, and `deliver_notification` and
`workflow/deliver_notifications.yaml` call it.

Fix:
- `nt::announce_due(handles, subject_type, row, title, link)` in `lib/notify.rhai`. The three
  actions shrink to finding the due rows plus one call.
- The subject columns come from item 5's registry.
- Email and SMS then only replace `send_notification`, plus a `channel` preference on
  contact.
- The 14 exceptions on `table/notification.yaml:73-89` stay: the rule narrows reads to the
  recipient, so writing for other people needs them. They should not grow further, see item
  14.

#### 7. The Fleetio import: 15 thin actions and copied loops

`action/import_area.yaml` already runs any area. 15 `import_*` actions are identical apart
from the area name (admin guard at :9, `actions.import_area(#{ area: "<x>" … })` at :10):
contacts, fuel_types, inspection_schedules, inspections, places, meter_entries,
fuel_entries, renewal_types, service_reminders, renewals, vehicle_types,
vehicle_statuses, vehicle_groups, vehicle_assignments and vendors. Five of them
(fuel_types, meter_entries, vehicle_groups, vehicle_statuses, vehicle_types) are referenced
nowhere. Five more only chain dependencies:
- vehicles:12-16
- issues:13-16
- work_orders
- service_tasks
- expense_entries

The table map `t` is copied between `import_area.yaml:16-57` and `pull_vehicle.yaml:18-42`.

In `lib/fleetio_import.rhai`:
- `errors.insert(#{run,area,…})` is written inline 12 times (584, 599, 657, 687, 736, 817,
  922, 938, 946, 963, 976, 1575), although `err_row` exists at :1052.
- "Vehicle X isn't imported yet" is written 10 times (658, 682, 923, 939, 964, 1074, 1121,
  1235, 1445, 1538).
- `if after == () { X.list() } else { X.where("updated_after", after).list() }` is written
  24 times (646-897, 1936).
- The unit lookup with its `"km"` default is written 9 times (238, 290, 345, 375, 417, 1076,
  1122, 1236, 1447). `units_of(t.f_vehicle.list())` is called 8 times, re-reading Fleetio's
  vehicle list on each call.
- `put` (:574) and `put_keyed` (:590) differ only in the key.
- `pull_vehicle` (:1886-1900, :1935) re-implements parts of `run_area` (:650-691, :896).

In the cmd tables, `fn num` is copied at `table/fleetio_vehicle.yaml:42-46` (an exact copy of
`lib/fleetio_import.rhai:157-161`), and the same body is inline in 4 more tables. Five
tables put the raw `vehicle_id` condition value into the argument list
(`fleetio_expense_entry:21`, `fleetio_fault:24`, `fleetio_fuel_entry:32`,
`fleetio_meter_entry:21`, `fleetio_issue:34`), where others use `parse_int`.

Fix:
- Delete the 15 thin actions. Point the page toolbars (`page/vendors.yaml:24`,
  `page/vehicles.yaml:33`, `page/issues.yaml:43`, …) at `import_area` with `area:` set.
- Give `fi::areas()` a `needs:` list per area, so `import_area` runs the dependencies the 5
  chaining actions run today. Then delete those too, which leaves `import_area`,
  `import_all` and `pull_vehicle`.
- In lib, add `fi::read(tbl, after)`, `fi::missing_vehicle(...)` and one `put(tbl, key, row)`,
  use `err_row` everywhere, and read the units once per run.
- Use `parse_int` on every `vehicle_id` condition.
- This removes `import_area` from the four exception lists (already gone after item 1). It
  also gives a company that doesn't use Fleetio three actions, one lib file, one datasource
  and the `fleetio_*` tables to delete.
- Make `lib/meter.rhai:14` (skips its check when `source == "fleetio"`) read
  `source != "fleeto"`, so a telematics source gets the same treatment.
- Splitting `fleetio_import.rhai` per area is fix when needed (item 16).
- **Check first:** whether a cmd table's script can `import` from `lib/`. The rhai and cmd
  skills don't say. If it can, the 14 `num` copies go to `lib/fleetio_import.rhai`. If not,
  add a FEEDBACK entry then.

#### 8. Report SQL copied across 13 query tables

- The `day` / `rid` / `link_is` / period / `vf` preamble is byte-identical in 9 report tables
  (`report_expense_type:20-48`, `report_fuel:27-55`, `report_inspection_failures:31-59`,
  `report_inspections:23-51`, `report_issues:24-52`, `report_reminder_compliance:22-50`,
  `report_service_history:31-59`, `report_service_vehicle:25-53`,
  `report_utilisation:26-54`). `report_operating_cost:25-54` differs by one comment.
  `run_report.yaml:36-43 is_day` copies `day`.
- The **service-entry total** (discount, then tax) is re-implemented in SQL 4 times:
  `group_cost_month:45`, `vehicle_cost_month:73`, `report_operating_cost:57` and
  `report_service_vehicle:54`. It copies `lib/service.rhai:86-93 totals()`, which the web also
  copies (`web/fleeto/src/lib/service.ts:15`, used by `Service.tsx:526` and
  `PurchaseOrders.tsx:260`).
- The meter-distance subquery is written 3 times (`group_cost_month:48-50`,
  `vehicle_cost_month:62,74-75`, `report_operating_cost:56,65-66`). The fuel, charging and
  expense sums are written 3 times (`group_cost_month:54-55`, `vehicle_cost_month:67-69`,
  `report_operating_cost:61-63`).
- Fix:
  - Store `subtotal`, `discount_amount`, `tax_amount` and `total` on `service_entry`,
    `work_order` and `purchase_order`, written by their `normalise` from `sv::totals()`, with
    a backfill in `tests/schema.surql` and the live database. The four SQL copies then read
    `total`, and the web shows the server's value after save.
  - Move the preamble into `lib/report.rhai` if query-table Rhai can `import` (test it first;
    if it can't, add a FEEDBACK entry and keep one marked master copy).
  - The report list itself lives in four places that must match: `run_report.yaml:27-33`,
    `datasource/fleeto.yaml:37-40`, `web/fleeto/src/lib/report.ts:294` and the table names.
    Put a comment in each naming the other three.

#### 9. Web: shared pieces instead of one big file per area

- **The gallery is public in production.** `/gallery` is routed at `main.tsx:183`, outside
  `<Gate>`, and pulls in all 7 sub-galleries (`Gallery.tsx:175-181`). Move it behind `Gate`
  for admins, or out of the production build (`import.meta.env.DEV`).
- **Lists cut off silently.** There are 41 hand-written `<Table>` blocks (e.g.
  `Service.tsx:97,189,267`, `Parts.tsx:83,158,214,275,553,638`,
  `Inspections.tsx:89,157,286,374,436`). None sorts or pages. About 30 `useWindow(…,0,N)` calls
  load one fixed window: 200 rows at `VehicleList:44` and `ContactList:50`, 300 at
  `Issues:59` and `WorkOrders:70`, 500 at `Fuel:69`, `Inspections:69` and `Reminders:61`. A
  fleet past those sizes loses rows with no sign. Build one `<DataTable entity columns where>`
  with server sorting and paging (vantage-web: leave sorting and paging to the server), and
  use it in every list.
- **Save boilerplate.** `out.ok ? … : out.error?.message` appears 56 times in 20 files, and
  each form keeps its own `error`/`busy` state (7 in `Parts.tsx`). Write one
  `useAction(key)` hook that returns `{run, busy, error}`.
- **Comments panel:** the same wiring is copied 6 times (`ServiceHistory:95/230`,
  `Renewals:202/278`, `Issues:262/371`, `Fuel:186/284`, `WorkOrders:293/434`,
  `Inspections:174/249`). Replace it with one `<RecordComments parent id>`.
- **Status badges:** 8 small `XStatus` components (`Issues:35`, `Inspections:31,37`,
  `Reminders:18`, `Renewals:15`, `Service:32`, `Parts:36`, `PurchaseOrders:17`). Replace
  them with one `<StatusBadge kind value>` over a single tone map in `lib/format.ts`.
- **Colour maps:** they are copied in `format.ts:63`, `service.ts:29`, `Inspections.tsx:355`
  and `report.ts:615`. `FaultsRecalls.tsx:18` copies `inspection.ts:14`. The due-status map
  appears twice (`service.ts:41`, `inspection.ts:5`). The chart colours in `Dashboard.tsx:16-18`
  and `Expenses.tsx:276-278` give the same series different colours.
- **Formatters:** there are 5 EUR formatters (`format.ts:4`, `report.ts:77-78`,
  `parts.ts:34`, `Service.tsx:306`, `fuel.ts:9-10`), a hand-built "€…k" in `Dashboard.tsx:196`,
  km via `toLocaleString` in 6 places, two duration helpers (`inspection.ts:35`,
  `report.ts:119`) and 3 month-arithmetic copies (`service.ts:67`, `inspection.ts:127`,
  `fuel.ts:59`). Two `fileUrl` functions mean different things (`parts.ts:169`,
  `inspection.ts:142`). Keep one of each in `lib/format.ts` (add litres and quantity), and
  rename one `fileUrl`.
- **Delete confirmation:** `ConfirmDialog` (`fleet.tsx:139`) is used 3 times. Use it in
  `Attachments.tsx:184` and `Issues.tsx:152` too, and replace the `window.confirm` in
  `Inspections.tsx:1093` (see the open question in agents/README.md).
- **`data.ts`** (471 lines, 25 mappers, imports from 16 component files) grows with every
  area. Move each area's mappers next to its components, and keep `data.ts` to `useDb`.

**Fixes applied (PR A, 2026-12-15): the gallery and the lists.**
- Done: the gallery exists in development builds only. `vite.config.ts` defines `__GALLERY__`
  (true for the dev container's `vite build --watch`, `vite` and vitest; false for a one-off
  `vite build`), `main.tsx` imports `pages/Gallery` lazily behind it, and the `noGallery`
  plugin fails a production build if a gallery chunk or its strings reach the bundle.
  `npm run build`: one `index-*.js`, no gallery; the dev `dist/` keeps `Gallery-*.js`.
- Done: lists. One `components/DataTable.tsx`: `useServerList` (a server window of 50 rows,
  server sort, a `count` for "1–50 of N"), `<DataTable>` (sort context and the Previous / Next
  pager), `<SortTH column>` (a sortable header inside a DataTable, a plain one in the gallery),
  `useListKeys` (↑ ↓ Enter `/`, plus PgUp / PgDn) and `sumLabel`. The presentational tables
  keep their columns and phone cards; 153 headers became `SortTH` (every header over a stored
  or joined column; the server refused `service_reminders.compliance`, which stays plain). Converted (34 lists):
  vehicles, contacts, vendors (+ a vendor's POs), places, meter history, vehicle assignments
  (List view), fuel, expenses, issues, faults, recalls, work orders, service history, service
  tasks, service reminders, service programs, notifications, vehicle and contact renewals
  (+ profile tabs), inspections (+ the vehicle tab), item failures, inspection schedules,
  inspection forms, parts, low stock, a location's stock, a part's movements, work order
  lines and POs, purchase orders, documents, the vehicle profile's 8 tabs and the contact's
  assignments. Two browser-side re-sorts by status (reminders, renewals, a vehicle's issues)
  are gone: the server's order is kept. Three tab badges count with `useCount` instead of a
  window of 50–300 rows.
- Totals: counts cover every match. Money sums can't (the API has no aggregates, FEEDBACK.md
  "No aggregates over the API"): Fuel, Expense and Service History sum the rows on screen and
  say "sum of 51–100 on this page" once paged. Fix when the API serves sums, or with a
  read-only summing action per list.
- API change: `inspection_form.is_archived` (`expr:`) in the entity's filter, as the Active /
  Archived tabs filtered in the browser before (FEEDBACK.md "A null can't be named in an API
  filter").
- Still to do: the Scheduler view of vehicle assignments (one window of 500 sorted by
  vehicle; needs a date-range filter on `vehicle_assignments`), the renewal form's duplicate
  check (`Renewals.tsx` loads 2,000 active renewals; should ask per subject), a PO's receipts
  (200), inspection drafts (20), My Vehicles (50), the Migration page's latest 50 import
  errors (labelled, by design) and the work order page's 400-task picker. Detail tables of one
  record (lines, answers, a part's stock per location) and the dashboard and report tables
  stay unpaged: they are bounded by their record or computed on the server.
- Measured: NOTES.md "Web lists after paging". Checks: `npm test` 45 passed, `npm run build`
  passed, Playwright 10 passed (new: meter history pages past 50 and sorts; service tasks reach
  their last page), `test_run` green (144), `access_test_run` green (255, not dirty).

#### 10. Menus past ten links

- Desktop `menu/left.yaml` has 47 pages in 13 sections. Vendors, Places, Contacts and
  Documents are single-child sections, and Settings has 16 entries (:72-87).
- Web `AppShell.tsx:40-140` has 38 links in 14 sections: admin sees 36, manager 34,
  technician 32, driver 21.
- Fix: fold the four single-child sections into one "Directory" section (Contacts, Vendors,
  Places, Documents) on both menus. Move Settings on the web to one `/settings` index page
  that links its lists. On the desktop, keep Settings as one collapsed section.

#### 11. Fixtures that contradict each other

`issue:f21072181` is issue 29 on the van in `tests/fixtures/issues.json:19` and issue 4 on
the truck in `tests/fixtures/service.json:27`. A scenario that loads both reads whichever came
last. Make the two agree (the Fleetio record is #4 on BSA103TRNS, NOTES.md) or rename one id.

### Fix when needed

12. **Settings pages and colour labels.** The 14 settings pages are near-identical binders
    (`page/vehicle_types.yaml` and `page/fuel_types.yaml` differ only at lines 2, 5, 6 and 10).
    The `source` column block is copied into 12 pages, and four label maps disagree on
    `gray`/`grey` (`issue_priorities:14`, `vehicle_statuses:13`, `labels:13`,
    `work_order_statuses:15`). Move labels and colours onto the table columns, which shrinks
    each page to its title and `observe`. Do it when the next settings list is added.
13. **Blanket `no_writes` mirrors in the role rule.** After item 2, the rule's whole-table
    refusals that only repeat an action's roles (e.g. `datasource/fleeto.yaml:237, 266, 310,
    319, 349-352, 359, 397, 416-417`) can go for tables whose every writer uses
    `roles.rhai`. That shrinks the 410-line script to reads plus data rules. Prove each with
    `access_test_run`. Do it when the rule next changes.
14. **Notification exceptions growth.** Every new notifying action adds a line to
    `table/notification.yaml:73-89`. A single `notify` action called from the others would
    hold the only exception, but actions can't call actions inside `atomic` (FEEDBACK.md
    "Actions can't be called inside an atomic run"). Revisit when that lands, or when the
    list passes 20.
15. **Business rules computed in the web** that a mobile app would copy:
    - `fuel.ts:38 completeAmounts` and `:25 offAverage`
    - `service.ts:94 schedule()` (copies `lib/reminder.rhai`)
    - `inspection.ts:93 answerProblem` (copies `submit_inspection`)
    - `inspection.ts:127 suggestNext`
    - `parts.ts:67-117` (file limits)
    - `report.ts` totals and economy (:56, :63, :292)

    The server already refuses bad input. Move each to an `expr:` column or an action's
    `returns:` when the mobile app needs it. Form-time previews may stay client-side if they
    are labelled as previews.
16. **`lib/fleetio_import.rhai` (1,952 lines)**: `run_area` is a 300-line switch at :612.
    Split it per area (`lib/fleetio_vehicles.rhai`, …) when the next area is imported, after
    item 7's shared helpers exist.
17. **Telematics and the `source` column.** 49 tables carry `source: enum [fleeto, fleetio]`,
    and 48 carry `fleetio_id` / `fleetio_synced_at`. The first provider needs more `source`
    values. Before it arrives, decide between widening the enum and a separate external-id
    table (question below). Keep provider rows in the neutral `meter_entry` / `fault` tables
    with `source`.
18. **Desktop form actions.** `note_form`, `acknowledge_form` and `snooze_form` each hold one
    optional text field. `unassign_form` repeats `assignment_form:25-28`, `po_line_form`
    repeats `purchase_order_form:13-15`, and `confirm_cancel_purchase_order` is
    `confirm_delete` with other words. Merge them when the next form is needed.
19. **Due-status SQL** is written twice inside the same file in `service_reminder.yaml:57/65`,
    `renewal.yaml:39/49` and `inspection_schedule.yaml:34/40`. Make it one `expr:` column per
    table that the second use reads.
20. **Scenario setup.** The scenarios repeat inline session maps 46 times (Mira as manager 19
    times, Alice as technician 15). `truck` vars appear in 8 files, `vehicle:truck` in 6
    fixtures and `contact:admin` in 7. Move shared rows into one `tests/fixtures/base.json`
    and the sessions into shared vars when the next scenario is written. The access tests
    already share `tests/access/identities.yaml`.
21. **API column lists.** The `source, fleetio_id, created_at, updated_at` tail appears about
    20 times in `api/fleeto.yaml`, and the vehicle columns about 10 times. Group the entities
    by area with comments when the mobile app's entities are added.
22. **Flat `action/` folder** (145 files). Sub-folders load only under `table/`, so keep the
    naming by prefix (`import_*`, `save_*`, `delete_*`, `notify_*`) and give each area's
    actions a common prefix when new ones are added (FEEDBACK.md "Sub-folders for actions
    and pages").

### Pull requests (fix now, in merge order)

| # | PR | items | files (est.) |
|---|---|---|---|
| 1 | **Access rules in one place:** drop the seven throw-only table rules and their 71 exception lines; move the comment checks to `lib/comment.rhai`; `when:` on the datasource exceptions; access tests and scenarios updated | 1 | ~20 |
| 2 | **Shared lib helpers and owner fields:** `bare`/`find`/`blank`/`num`/`actor`/`next_number` in `lib/stamp.rhai`; owner columns set in `normalise`; actions lose their copies | 3, 4 | ~40 |
| 3 | **Record children:** `lib/records.rhai` registry, `cleanup()` in every delete action (fixes purchase-order comments and orphaned files), one timeline builder, `nt::announce_due` for the three notify actions | 5, 6 | ~25 |
| 4 | **Role map, part 1:** `lib/roles.rhai`, `my_permissions` action and API entry, `auth.ts` `can()`; actions a–d | 2 | ~45 |
| 5 | **Role map, part 2:** actions e–r | 2 | ~40 |
| 6 | **Role map, part 3:** actions s–z; web screens switch from role checks to `can()` | 2 | ~45 |
| 7 | **Import by area:** delete 20 wrapper actions, `needs:` in `fi::areas()`, toolbars call `import_area`, lib helpers, `parse_int` in the cmd tables, `meter.rhai` source check | 7 | ~45 |
| 8 | **Stored totals and report preamble:** totals columns and backfill, 4 SQL copies read `total`, report preamble shared (or one marked master copy), cross-reference comments | 8 | ~22 |
| 9 | **Web shared pieces:** gallery behind `Gate` or dev only, `lib/format.ts` as the single formatter and tone map, `StatusBadge`, `RecordComments`, `useAction`, `ConfirmDialog` everywhere, `data.ts` split | 9 (all but lists) | ~35 |
| 10 | **Web lists:** `DataTable` with server sorting and paging replaces the 41 hand-written tables | 9 (lists) | ~32 |
| 11 | **Menus and fixtures:** Directory section and settings index on both menus; issue fixture fixed | 10, 11 | ~6 |

PR 1 goes first because it changes what each action is allowed to do, and the later PRs edit
the same actions. PRs 4–6 come after 2 and 3 so each action's first lines are touched once.
Run `test_run` and `access_test_run` after every PR, and run the web screens of NOTES.md's
performance table after 9 and 10.

### Questions for the user

1. **When is a schedule overdue?** Service reminders and renewals count as overdue *on* the
   due day (`lib/reminder.rhai:57-66`). Inspection schedules count as overdue only *after* it
   (`lib/inspection.rhai:177-184`). Should both work the same way, and which way?
2. **Fleetio as a removable part.** 48 tables carry `fleetio_id` and `fleetio_synced_at`. For
   a company that downloads Fleeto and never used Fleetio, these could move to one
   "external ids" table (record, source, id, synced), which a telematics provider would also
   use. Or they stay as columns. Moving them is a large change. Is it worth doing before the
   app is listed?
3. **Per-row buttons on web and mobile.** Should a driver see an Edit button on a fuel entry
   only while they can still change it (their own, under 24 hours)? Then the server has to
   send a "may edit" flag per row. The other option is always showing Edit and explaining the
   refusal.
4. **The gallery.** Should admins be able to open it in production, behind sign-in, or should
   it exist only in development builds?
