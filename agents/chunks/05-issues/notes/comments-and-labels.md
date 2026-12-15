# Comments, labels and watchers (shared by later chunks)

Covers "Comments on records", "Labels" and "Watch an issue". The `comment` and `label` tables
are built here once and reused by every later chunk (chunks.md). Studied 2026-12-15: the comment
panel on issues, fuel entries, vendors and contacts; the API's `comments` and `labels`.

## What the user sees
- Every record page (vehicle, issue, fuel entry, vendor, contact, work order…) has a right-hand
  "Comments" panel: the author's initials avatar, "Add an optional comment" box (rich text with
  @mentions), comments newest at the bottom with "a few seconds ago". The new-record forms have
  the same box ("Add an optional comment").
- Issues show an "Issue Timeline" with events ("Fleeto Admin opened this issue", "… closed this
  issue — Not worth fixing") separately from comments.
- Labels: "Edit Labels" on issues and vendors; a multi-picker on the issue form ("Use labels to
  categorize, group and more. (e.g. Electrical)"); Labels column on lists. The sample has no
  labels (`labels` is empty).
- Watchers: "Watch" / "Unwatch" on issues, vendors, vehicles, fuel entries; Watchers column
  ("1 watcher"); the reporter watches automatically. Watching means email notifications.

## What the API shows
- `comments`: id, title (often empty), comment (text), html_content / rich_content (null in the
  sample), with_mentions, commentable_type ("Issue", and other record types) + commentable_id,
  user_id, `author` {contact id, name, email}, created_at, updated_at. ~6 in the sample, all on
  issues; resolve and close notes arrive here too (issues.md).
- `labels`: empty list. Issue rows carry `labels: []`.
- `watchers/{type}/{id}` exists; `is_watched`, `watchers_count` on records.

## Anti-patterns
- A polymorphic `commentable_type` + `commentable_id` pair: the database can't check it and a
  relation can't follow it. Ours: one nullable reference column per commentable table on
  `comment`, so `issue.comments` is a normal has_many, and later chunks add a column.
- Events and comments in two separate lists on the issue page: ours shows one timeline.

## What Vantage already does
- has_many relations give each record its comments; the web feed lists them; live updates show a
  new comment to everyone on the page.
- Link tables for labels, with ids from the pair (`vantage-queries/references/link-tables.md`).
- Who may change a comment: a role rule (author or admin), checked with access tests.

## Our design

### `comment`
| column | type | notes |
|---|---|---|
| body | string, required | plain text with line breaks (Fleetio's rich text and @mentions are not kept: mentions need notifications, 07) |
| title | string | Fleetio's optional title; imported, not on our form |
| kind | string `comment` / `event`, default `comment` | events are written by actions ("resolved this issue") |
| author | → contact | session.contact_id on insert; imported from `author.id` |
| issue | → issue | |
| vehicle | → vehicle | |
| fuel_entry | → fuel_entry | |
| charging_entry | → charging_entry | |
| expense_entry | → expense_entry | |
| contact | → contact | |
| vendor | → vendor | |
| edited_at | timestamp | set when the body changes after insert |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

Later chunks add their column (`work_order`, `service_entry`, `part`, …) and nothing else.
Relations `<table>.comments` (has_many on that column). Lists show `comment_count` (rollup
count) where Fleetio shows it.

Hook (`table/comment.yaml`, `lib/comment.rhai` with the list of parent columns):
- `normalise`: stamps; `kind` default comment; body trimmed; `edited_at` = now when an update
  changes the body.
- `validate`: body not blank "Write a comment"; exactly one parent column set: "A comment belongs
  to exactly one record"; an `event` can't be changed after insert: "Timeline events can't be
  changed".

Who: everyone who can read the record can comment (driver included). Edit or delete: the author,
or admin; events: nobody (admin may delete). Role rule; access tests.

Actions: none needed for comments (plain insert, update, delete from the record page). Each
record's own actions write events with `kind: event`.

### Labels
- `label`: name (required, unique, case-insensitive: normalise trims, validate refuses a
  duplicate "A label named Electrical exists"), color (an app status colour, default grey),
  conventions. `before_delete`: deletes nothing; refused "Electrical is on N records; remove it
  from them first" — or the `delete_label` action (admin) removes the link rows and the label in
  one go.
- Link tables, one per labelled table: `issue_label` (issue, label) now; `vehicle_label`,
  `vendor_label`, `fuel_entry_label` added by the chunk that shows labels there (03's vendors
  get `vendor_label` with this chunk, as 03 deferred). Ids from the pair.
- Expr `issue.label_names` for lists; filter by label through the link table.
- Who: admin and manager create, rename, colour and delete labels (desktop Settings → Labels and
  web Settings); anyone who may edit the record may attach existing labels; technicians and
  managers may create a label while attaching (Fleetio's picker creates on type).
- Import `import_labels` (area `labels`): `labels` → `label:f<id>`; issue imports attach them.
  Empty in the sample.

### Watchers
Not built in 05 (Q-05-5, postponed): "Watch" means notifications, and the notification flow
comes in 07. 07 notifies an issue's reporter and assignees without a watch list; a watch list
can be added then if the user wants it.

### Import of comments (`import_comments`, area `comments`)
`table/fleetio_comment.yaml` (cmd, conditions `updated_after`) over `comments`: upsert
`comment:f<id>` with the parent column chosen by `commentable_type` (Issue → issue, Vehicle →
vehicle, FuelEntry → fuel_entry, ExpenseEntry → expense_entry, Contact → contact, Vendor →
vendor); other types are skipped and counted in the run message ("12 comments on WorkOrder kept
for chunk 06"); later chunks extend the map. body = `comment` (or `html_content` as plain text),
title, author `contact:f<author.id>`, created_at as given. Runs after the parent areas.

### Screens
- Web: a `Comments` component used on every record page (timeline for issues: events greyed,
  comments as cards; "Add a comment" box; edit and delete on own comments). Labels: chips and an
  "Edit labels" popover with search and create.
- Desktop: Settings → Labels binder; relation tabs Comments on each commentable table.

## Scenario
`tests/scenarios/issue.yaml`, scenario `comments`: a comment on an issue; blank and parentless
comments refused; events can't be edited. Who may edit whose comment: access tests.
