# Issues: list, report, detail, resolve / close / reopen, overdue, priorities, vehicle tab, import

Covers "Issue list", "Issue tabs and filters", "Report an issue", "Issue lifecycle", "Issue
overdue by date or meter", "Issue detail page with timeline", "Issue priorities settings",
"Vehicle issues tab", the issue part of "Import issues" and "Pull a vehicle's issues". Studied
2026-12-15 in the trial account: test issue #30 on BSA104TRNS reported, resolved with a note,
reopened and closed (see `agents/README.md`, Test records), and the API before and after.

## What the user sees
- **/issues** "Issues": buttons "Automations" (Fleetio's rule builder) and "Add Issue". Saved-view
  tabs All, Open, Overdue, Resolved, Closed, "Add Tab". Filters, "Group: None", "Save View",
  paging "1 - 29 of 29", sorted by number. Columns: Priority (coloured, with "Auto-assigned
  priority: Medium" tooltip when Fleetio's AI chose it), Name/Tool Name (vehicle, "Sample"),
  Type (Vehicle / Tool), Issue (#1), Summary, Issue Status (Open, Resolved, Closed), Source
  ("Recall #21V007000", "Fault Air System Supply Pressure Low", inspection), Reported Date,
  Assigned, Labels, Watchers ("1 watcher").
- **/issues/new** "New Issue", "Details": Asset * (vehicle), Priority (Auto-assign — "Sets the
  priority automatically when the issue is created.", Critical, High, Medium, Low, No Priority),
  Reported Date * (date, time; default now), Summary * ("Brief overview of the issue"),
  Description, Labels ("Use labels to categorize, group and more. (e.g. Electrical)"), Primary
  Meter [mi] with "Last updated: 4,700 mi (Today)" and Void, Reported By (default: me), Assigned
  to (any contact, multi; typing a new name offers `Create "Jacob"`). "Overdue Settings": Due
  Date ("(optional) Considered overdue after this date"), Primary Meter Due ("(optional)
  Considered overdue above this value"). Photos, Documents. Cancel, Save & Add Another, Save
  Issue. After saving, a pop-up offers an automation "Create A Work Order When An Issue Is
  Created".
- **/issues/30** (the URL uses the number): title = summary; Unwatch, Edit, **Resolve ▾** (Add to
  Service Entry, Draft Work Order, Add to Work Order, Get Service at Shop, Resolve with Note),
  More Actions (Close, View Record History, Delete), Edit Labels. Details: Issue #, Status,
  Summary, Description, Priority ("High — Major functionality impaired"), Vehicle, Reported Date,
  Reported By, Odometer, Source, Assigned To, Due Date, Due Odometer. "Issue Timeline" ("Fleeto
  Admin opened this issue · Now"; "Newest at Top"). Right side: comments, photos, documents.
- **Resolve with Note**: dialog "Resolve Issue #30" (vehicle, summary, description), Note *
  ("Describe what work was performed to resolve the issue."), Cancel / Resolve Issue. Then:
  status Resolved, Edit disappears, "Reopen" replaces Resolve; card "Resolution Details":
  Resolved Date, Resolved By, Note, Time to Resolve ("1 min"), Miles to Resolve.
- **Reopen**: confirm "Reopen Issue(s) — Are you sure you want to reopen the selected issue(s)?".
- **Close** (More Actions): dialog "Close Issue #30", Note (optional, "Describe why you're
  closing the issue."), Close Issue. Card "Closed Details": Closed Date, Closed By, Note.
  Timeline: "Fleeto Admin closed this issue — Not worth fixing".
- Settings → Issue Priorities: Critical "Out of service or safety issue", High "Major
  functionality impaired", Medium "Does not impair function", Low "Minor impact", No Priority
  (default).

## What the API shows
- `issues`: id, number ("#30", a text with "#"), name = summary, description, state ("Open",
  "Resolved", "Closed"), reported_at, reported_by_id (a contact id) + reported_by_name,
  vehicle_id, due_date, due_meter_value, due_secondary_meter_value, overdue (computed),
  resolved_at, closed_at, fault_id, submitted_inspection_form_id, assigned_contacts [{id, name,
  …}], labels, comments (inline), images, documents, embedded meter_entry (meterable "Issue"),
  `source` {inspection_form…}, linked_work_orders. **No priority field** (all sample issues show a
  priority in the UI, the API has none), no resolved_by, no resolve or close note fields.
- Resolving #30 with a note added a **comment** with that text (comments_count 1); closing with a
  note added a second one. The note is a comment, not a field.
- Numbers run per account (#1–#30); the sample numbers 1–29.
- `issue_priorities`: id, name, description, position (0 No Priority … 4 Critical), default,
  enabled, slug.
- The issue's Odometer did not save in our test (the meter fields cleared when the asset picker
  changed); no meter entry was written. Not a rule; we save it.

## Anti-patterns
- A resolve note stored only as an anonymous comment: the "Resolution Details" card has to find
  it again. Ours stores the note on the issue (the current resolution) and writes a timeline
  event (the history); reopening clears the first and keeps the second.
- Priority missing from the API: an outside tool can't read it. Ours: a plain reference column.
- "Auto-assign" priority by an AI model, default on the form: hard to predict for the reporter.
  Ours: the reporter picks; default "No priority". (Fleetio's AI priority is "Around the
  request".)
- Creating a contact from the assignee picker: half-made people records. Ours: pick existing
  contacts; adding people is the contacts screen.
- Number as text "#30": ours stores the integer and shows "#30".

## What Vantage already does
- Lists, tabs as filters, the form, the detail page: binder on the desktop, web screens over the
  API; live updates (an issue reported on a phone appears on the manager's list).
- Delete: built-in, admin only (role rule).
- Confirm dialogs for reopen; form dialogs for resolve and close notes (`kind: form` feeding the
  script actions).
- Timeline: the web shows the issue's `comment` rows (comments and events) newest first
  (`activity`-style feed); `log_changes:` is not needed for it.
- Photos and documents: chunk 11.

## Our design

### Tables
`issue_priority`: name (required, unique, title), description, color (one of the app's status
colours), position (int, sort), is_default (bool; exactly one — hook refuses a second default
"<name> is already the default"), conventions columns. Seeded like Fleetio: No Priority (grey,
0, default), Low (blue, 1), Medium (yellow, 2), High (orange, 3), Critical (red, 4) with
Fleetio's descriptions. Hook `before_delete`: "<name> is used by N issues".

`issue`:

| column | type | notes |
|---|---|---|
| number | int, unique, required | shown "#30"; title column "#30 Wipers smearing" via expr `title` |
| vehicle | → vehicle, required | |
| priority | → issue_priority | default: the `is_default` one |
| summary | string, required, searchable | |
| description | string | |
| status | string `open` / `resolved` / `closed`, default `open` | labels Open, Resolved, Closed; colours amber, green, grey |
| origin | string `manual` / `fault` / `recall` / `inspection`, default `manual` | Fleetio's "Source" column; `inspection` used by chunk 09 |
| reported_at | timestamp, required | default now |
| reported_by | → contact | default session.contact_id |
| meter | float | reading at report time (vehicle's unit); writes a meter entry |
| due_date | date | |
| due_meter | float | overdue above this reading |
| resolved_at, resolved_by (→ contact), resolution_note, resolved_meter (float: the vehicle's latest non-void primary reading when resolved, read from `meter_entry` as 01's current meter is) | | set by `resolve_issue`, cleared by `reopen_issue` |
| closed_at, closed_by (→ contact), close_note | | set by `close_issue`, cleared by `reopen_issue` |
| is_overdue | expr | `status == open and ((due_date != none and due_date < today) or (due_meter != none and vehicle.current_meter > due_meter))` |
| time_to_resolve_h | expr | hours from reported_at to resolved_at |
| km_to_resolve | expr | resolved_meter − meter |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

`issue_assignee` (link table, id from the pair `issue` + `contact`,
`vantage-queries/references/link-tables.md`): issue (→ issue), contact (→ contact). Relation
`issue.assignees`; expr `issue.assignee_names` for lists. `meter_entry` (01) gains `issue`
(→ issue). Relations `vehicle.issues`, `contact.reported_issues`, `contact.issue_assignments`.

### Hook (`table/issue.yaml`)
- `normalise`: stamps; status default open; priority default.
- `validate`: summary not blank "Enter a summary"; due_meter ≥ 0. A resolved or closed issue is
  read-only: an update whose stored status isn't `open` and whose new status isn't `open` throws
  "Issue #30 is resolved. Reopen it to make changes." ("closed" likewise). Labels and comments
  are other tables, so "Edit Labels" and comments stay possible on resolved issues, as in Fleetio.
- `before_delete`: nothing extra (admin only by role; its comments, assignees and labels are
  deleted by the `delete_issue` action, below).

### Actions (all `kind: script`, `atomic: true`)
- `save_issue` (new and edit; label "Save issue"; params id, vehicle, priority, summary,
  description, reported_at, reported_by, meter, meter_void, due_date, due_meter, assignees
  (list of contact ids), labels (list of label ids); `returns: { issue: string, number: int }`):
  new → `number` = highest number + 1 (1 for the first; imported numbers kept, so new ones
  continue after Fleetio's), `status` open, an event comment "reported this issue"; writes or
  updates the meter entry (note "Issue #N", `issue` set; 01's reading rule applies); replaces the
  assignee and label link rows with the lists given, and writes an event "assigned Jacob Silva"
  per newly added assignee (chunk 07 adds a `notification` row for each, kind
  `issue_assigned`). Refuses "This vehicle is archived", "<name> is archived" for an archived
  assignee. A web "Report issue" and the desktop "Add issue" both call it.
- `resolve_issue` (row action, label "Resolve with note", `when: row.status == "open"`; param
  note, required): refuses "Issue #N is already resolved/closed" and "Describe what was done to
  resolve the issue" for a blank note. Sets status resolved, resolved_at now, resolved_by
  session.contact_id, resolution_note, resolved_meter = the vehicle's current meter; writes the
  event "resolved this issue" with the note; linked faults → `resolved`, linked recall →
  `resolved` (faults.md, recalls.md). Chunk 06 adds "resolve with a work order / service entry",
  which calls this with the work order linked.
- `close_issue` (row action, label "Close", `when: row.status == "open"`; param note, optional,
  "Why are you closing it?"): refuses unless open; sets closed_at, closed_by, close_note, status
  closed; event "closed this issue"; linked faults → `ignored`, linked recall → `acknowledged`.
- `reopen_issue` (row action, label "Reopen", `when: row.status != "open"`, confirm "Reopen issue
  #N?"): clears resolved_* and closed_* fields, status open; event "reopened this issue"; linked
  faults → `pending`, linked recall → `open`.
- `delete_issue` (row action, admin only, confirm "Delete issue #N with its comments?"): deletes
  its comments, assignee and label links, meter entry, unlinks faults (status back to `open`)
  and recalls (back to `needs_action`), then the issue.
- API entity `issue`: `deny: { actions: [insert, update, delete] }`; writes go through the
  actions. The desktop binder is read-only with toolbar "Add issue" and row actions as above.

### Who may do what (role rules; access tests, not scenarios)
admin, manager: all. technician: report, edit open issues, resolve, close, reopen. driver:
report; read all issues of every vehicle (Fleetio's Operator default); edit only issues they
reported while still open; can't resolve, close or reopen. Delete: admin.

### Import (`import_issue_priorities`, `import_issues`)
- `issue_priorities` → `issue_priority:f<id>` (name, description, position, is_default =
  `default`; colours by name as seeded). Fleetio's seeded rows replace ours by name on first
  import (match on name, keep our colour).
- `issues` (`table/fleetio_issue.yaml`, conditions `vehicle_id`, `updated_after`) →
  `issue:f<id>`: number = digits of `number`; status = lower-case `state`; priority none (not in
  the API, Q-05-3); reported_by `contact:f<reported_by_id>`; meter from `meter_entry.value`
  converted; due_meter converted by the vehicle's unit; resolved_at, closed_at as given;
  resolution note = the newest comment created within a minute of `resolved_at` (Fleetio's note
  is a comment), else empty; origin: `fault_id` set or summary starting "[Fault]" → fault,
  "[Recall]" → recall, `submitted_inspection_form_id` → inspection, else manual;
  `assigned_contacts` → `issue_assignee` rows; `labels` → `label` + `issue_label`; inline
  `comments` → `comment:f<id>` (comments-and-labels.md); `fault_id` → patch
  `fault:f<fault_id>`.issue. The embedded meter entry as `meter_entry:f<id>` with `issue` set.
  Runs after vehicles, contacts, priorities and faults. `pull_vehicle` adds
  `vehicles/{id}/issues`. Migration rows "Issue priorities", "Issues".

### Screens (web)
- **Issues** list: tabs All, Open, Overdue, Resolved, Closed (fixed filters, Fleetio's saved
  views); quick filters vehicle, group, assignee, priority, label, origin; search on summary and
  number. Columns: Priority (colour dot and name), Vehicle, Issue (#30), Summary, Status chip,
  Source (origin with the fault or recall name), Reported (date, by), Assigned (names), Due (date
  or "at 12,000 km", red when overdue), Labels chips. Keyboard as 01's lists.
- **Report issue** (new) and **Edit issue**: Fleetio's fields and help texts, minus "Auto-assign"
  and inline contact creation. Phone layout for drivers: vehicle (their current one
  preselected), summary, description, priority, photos (chunk 11), meter; assignees and due
  fields folded under "More".
- **Issue** page: header (#30, summary, status chip, priority) with buttons Edit (open only),
  Resolve ▾ ("Resolve with note"; chunk 06 adds the work-order options), ⋯ (Close, Reopen,
  Delete); Details card in Fleetio's order; "Resolution details" / "Closed details" card;
  right column: the timeline (events and comments, newest first, with "Add a comment"), labels.
- **Vehicle profile → Issues** tab: the list for one vehicle, Open first; a badge with the open
  count on the tab. Contact profile → "Open Issue Assignments" card (02 named it).
- Desktop: Issues → Issues binder (read-only, actions), Settings → Issue Priorities.

## Scenario
`tests/scenarios/issue.yaml` (fixture `issues`): report (number continues after imported ones,
meter entry, assignees, event), resolve needs a note, resolve sets the fields and resolves the
linked fault, edit of a resolved issue refused, reopen clears, close then reopen, close of a
resolved issue refused, lower meter refused. Overdue, time and km to resolve are `expr:` reads:
checked live with `run_data_script` on `issue` (one issue past its due date, one past its due
meter). Role limits: `access_test_run`.

## Decisions during build (chunk 05, 2026-12-15)
- Built: `issue_priority` (seeded with ids `issue_priority:none|low|medium|high|critical`; the
  import matches Fleetio's priorities to them by name, so they keep our keys and colours),
  `issue`, `issue_assignee`, `issue_label`, `label`, `comment`, `fault`, `recall`;
  `lib/issue.rhai` (`save` shared by `save_issue` and the fault / recall "Create issue",
  `move_linked`, `current_meter`) and `lib/comment.rhai`. `issue.yaml` scenarios green (the
  harness needs `record: $var`, so the analyst's `record: "issue:…"` became `$brake`, `$nox`,
  `$turbo`, `$tires`).
- Link tables have generated ids and a unique (issue, contact|label) index, not ids computed from
  the pair (the link-table recipe is SQL).
- Chunk 07 call point: `lib/issue.rhai` `save`, at "CHUNK 07 CALL POINT", where each newly
  assigned person gets their timeline event. No notification table yet.
- Timeline events are `comment` rows with `kind: event`. The comment table's own rule
  (`table/comment.yaml` `invariants.kind`) lets a person write plain comments as themselves only;
  events come only from the issue and delete actions listed as its exceptions; author and kind
  never change; only the author edits, only an admin deletes (security review).
- Fault statuses: `set_fault_status` (ignore / open again) instead of two actions. `link_fault_to_issue`,
  "Create one issue" for several faults and `add_recall_to_vehicles` are not built (partly);
  recalls are recorded on the desktop binder.
- Imports: `issue_priorities` (5), `faults` (16), `issues` (33 with assignees, labels and fault
  links), `comments` (7 on issues; 1 on an inspection item kept for chunk 09). Imported issues
  get the default priority (Q-05-3) and no resolution note: Fleetio keeps the note only as a
  comment, which the comments import brings. Labels: none in the sample; issue rows carry them
  and the issue import creates them, no separate area.
- Web: Issues (tabs All / Open / Overdue / Resolved / Closed, search on # and summary, filters
  vehicle, group, assignee incl. "Assigned to me", priority, label, source; ↑↓/Enter, `/`), issue
  page (details, resolution / closed card, faults, timeline with comments; Resolve with note,
  Close, Reopen, Delete shown by role), report / edit form phone first (assignees, due and labels
  under "More"), Faults and Recalls lists with Create issue / Ignore / Acknowledge, vehicle
  profile Issues tab with the open count, global search finds issues by number or summary.
- Watchers and fault rules stay postponed (Q-05-5, Q-05-6).
