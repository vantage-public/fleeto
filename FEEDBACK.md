# Feedback for Vantage

## api-client can't send a second header (2026-12-15)

Fleetio's API needs two headers on every request: `Authorization: Token <key>` and
`Account-Token: <account>`. Tested: a query parameter is refused, only both headers return 200.
`type: api-client` sends one auth header and no extra headers, so Fleetio can't be a REST
datasource. Workaround: a `cmd` datasource over `scripts/fleetio`, a Python wrapper that reads
the two secrets from `.env`, follows Fleetio's `next_cursor` paging (also not supported by
api-client) and waits out HTTP 429. Costs: a wrapper to maintain; no paged loading, so every
read fetches the whole list. Asked for: `headers:` on api-client datasources with `${secret.*}`
values, and cursor paging (`pagination: { cursor_param, next_key }`).

## A cmd table's edited script isn't used until the datasource file changes (2026-12-15)

After editing the `cmd: rhai:` of `table/fleetio_vehicle.yaml`, the log said
`leaf reloaded ... valid=true` and `preview_query` showed the new script, but
`run_data_script` reads kept running the old one (a guard that should return `[]` didn't).
Only after an edit to `datasource/fleetio.yaml` did the new script run. Asked for: a table
reload rebuilds the cmd table's script.

## SurrealDB roll-up over a column named `value` doesn't parse (2026-12-15)

A `rollup:` on `vehicle` taking the latest `meter_entry.value` rendered
`SELECT value AS v, date AS o0 FROM meter_entry WHERE vehicle = $parent.id ...`, which SurrealDB
reads as `SELECT VALUE ...` and refuses (`Parse error: Unexpected token an identifier, expected
FROM`). Every read of `vehicle` failed. Workaround: an `expr:` column with the field written as
`⟨value⟩`. Asked for: the SurrealDB query builder escapes field names that are keywords
(`value`, `group`, ...) everywhere it renders them.

## Role rules on SurrealDB can't use relation closures (2026-12-15, chunk 02)

`table.where(|t| t.ref("vehicle").exists())` in a rule script fails the build on `surreal-db`
("`where(|t| …)` needs a backend that takes relation rules"). A manager limited to a vehicle
group needs the same limit on `meter_entry` and `vehicle_assignment`; we wrote it as
`table.with_condition(surreal::expr("<string> vehicle.group INSIDE [{}, {}]", ids))`, building
one `{}` per id because `surreal::expr` refuses an array parameter ("unsupported param type
'array'"). Asked for: relation rules on SurrealDB, and array parameters in `surreal::expr`.

## The sign-in action can't stamp the identity row (2026-12-15, chunk 02)

We wanted `app_user.last_sign_in_at` (Fleetio shows a login count). `sign_in` runs signed out,
and only the `session` built-ins reach the identity table there, so it can't be written. Asked
for: `session.create` stamping a declared identity column (e.g. `last_sign_in_at`), or
`session.touch_identity(id, #{…})` for a short list of non-secret columns.

## Session and identity tables need their own datasource when rules exist (2026-12-15, chunk 02)

With `invariants:` on the main SurrealDB datasource, the `session` and `app_user` tables had to
move to a second datasource file pointing at the same database (`datasource/auth.yaml`). It
works, but it is easy to miss and doubles the connection config. Asked for: let a datasource
rule skip the session/identity tables by itself (they are reached only by the built-ins anyway).

## A row action can't get both its row and form arguments from a desktop body (2026-12-15, chunk 02)

`actions.unassign_vehicle(row)` binds the row with empty `args`; `actions.x(#{…})` gives args and
no row. A desktop row entry that opens a form first then has to pass the id inside args, and the
body tests `is_def_var("row")`. Over the API a row method gets both. Asked for:
`actions.x(row, #{…})` on the desktop, or a by-key row entry opening a form from the action's
`params:`.

## Rhai `trim()` / `replace()` return nothing (2026-12-15, chunk 02)

`s.trim() == ""` and `` `${t.replace("_", " ")}` `` silently compare / print `()` because these
string methods change the string in place. It produced wrong refusals ("can't change s") until an
access test caught it. Asked for: a load-time warning when the result of an in-place string method
is used, or value-returning variants.

## Sign-in tables need their own datasource, so the local credentials appear twice (2026-12-15)

`datasource/fleeto.yaml` and `datasource/auth.yaml` both point at the same local SurrealDB with the
stack's fixed `root:root` in the URL, as the connect wizard writes it. A security review flags each
copy. Asked for: the wizard writes `${secret.*}` with a local profile pre-filled, so a project never
starts with credentials in a committed file.

## MCP `run_data_script` stuck on "no project is open yet" (2026-12-15, chunk 02)

After about an hour of edits, including a moment when the project's rules failed to load (an
action's `log_events` without `into:`), `run_data_script` answered "no project is open yet" on
every call. Meanwhile `ui_navigate`, `ui_tree`, `test_run`, `list_logs` and live pages kept working
on the same project. Fixing the YAML didn't bring it back. Asked for: the data tools follow the open
project as the UI tools do, or say what is closed instead.

## `actions.x(map)` with a row read by `list()` / `first()` doesn't bind `row` (2026-12-15, chunks 04/05)

`actions.delete_fuel_entry(table("fuel_entry").where(...).first())` and a scenario's
`actions.delete_fuel_entry(r2)` (a `record` variable) fail with "unknown name `row` in scope": the
map is taken as `args`, not as the row. Every row action that a body or scenario calls now also
takes an `id` param and does `let row = if is_def_var("row") { row } else { table(..).get(args.id) }`.
Asked for: a map that is a record of the action's `table:` binds as `row`.

## Query-table Rhai has no `now()` (2026-12-15, chunk 04)

`vehicle_cost_month`'s default "last 24 months" couldn't be computed in its `surreal: rhai:` script
("Function not found: now ()"), so the months are built in SurrealQL from `time::now()`. A first
nested form of that expression hit SurrealDB's "Exceeded query recursion depth limit". Asked for:
`now()` (and `today()`) in query-table scripts.

## An API can't pass a query table's args (2026-12-15, chunk 04)

`args` is refused in `api/*.yaml`, so the web's vehicle cost card reads `vehicle_cost_month`
through a read-only script action (`vehicle_cost_summary`) instead of an entity. It works, but
loses live updates and typed rows. Asked for: entity `args` a client may set, whitelisted like
`filter`.

## A rule's `before_delete` sees only the id (2026-12-15, chunks 04/05)

"A driver may delete only their own fuel entry" and "only the author deletes a comment" can't be
written in a rule script: `table.before_delete(|id| …)` gets no row and the script can't read
tables. We refuse those deletes for the role instead. Asked for: `before_delete(|id, stored| …)`.

## A rule's `where` on a reference column compares text, not records (2026-12-15, chunk 07)

`table.where("recipient", session.contact_id)` in a rule script rendered `recipient =
"contact:demo_manager"` (a string) and matched nothing, although the same `.where` in an action
turns the text into a record. We store a plain-text copy (`notification.recipient_key`, filled by
the hook) and narrow on that. Asked for: rule conditions on a `references:` column cast like
query conditions do.

## `normalise` can't read tables (2026-12-15, chunk 07)

A reminder's base meter defaults to the vehicle's current reading, which needs a read; `normalise`
has no `table()` ("Function not found: table"), and the error surfaced in a scenario only as
`hook_failed: true` without the message (it was in the app log). We moved the read to
`before_insert` and compute the schedule twice. Asked for: the hook's own error text in the
scenario report, and read-only `table()` in `normalise` like the other hooks.

## `until`, `void` are reserved in Rhai maps and property names (2026-12-15, chunk 07)

`args.until` and `#{ void: … }` are syntax errors ("reserved keyword"); `args["until"]` and
`#{ "void": … }` work. An action param named `until` is fine in YAML and in the web client but
can't be read with dot syntax. Worth a load-time warning for params named after Rhai keywords.

## Live updates of a dotted column after the parent changes (2026-12-15, chunk 06)

A work order page lists its linked issues through `work_order_issue` with `issue.status`. When
completion resolves the issue, the link row doesn't change, so the web list keeps showing "open"
until a reload. Same for timeline rows written inside the completion's transaction, which
arrived late. Asked for: a dotted column's parent change to refresh subscribed child rows.

## Fleetio API: filters ignored and lists cut at 100 (2026-12-15, chunks 06/07; Fleetio, not Vantage)

`filter[vehicle_id][eq]` and `filter[updated_at][gt]` are ignored by `work_orders`,
`service_entries` and `service_reminders` (every record comes back), and `work_orders` returns 100
records although the account has #103 and #104 (also not reachable by id). Our tables filter by
vehicle locally, service entries use `vehicles/{id}/service_entries`; Fleetio's #103 and #104 are
not imported. Incremental imports of these areas are full reads.

## A rule script's `surreal::expr` fails in scenario tests (2026-12-15, chunk 09)

A datasource rule that narrows every role with `table.with_condition(surreal::expr(...))` (a
draft seen only by its inspector: `status != 'draft' OR <string> inspector = {}`) made every
scenario read of the table fail with "rule script failed: Module not found: surreal". The
existing rule only used `surreal::expr` for group-limited managers, which no scenario exercises.
We store plain-text keys (`draft_of`, `inspector_key`, `contact_key`) and narrow with
`where(..., "in", [...])`. Asked for: `surreal::expr` conditions skipped (or evaluated) by the
in-memory store, or an `or()` that scenario tests can run.

## Access test: a refused delete on a table with a binary column reports a dirty database (2026-12-15, chunk 09)

`delete: true` as a driver on `inspection_answer` (which has `file: { type: binary }`) was refused
by the rule as expected, but the run then reported "record ... isn't as it was after the revert"
and `dirty`; the row in SurrealDB was unchanged. The same case on `inspection` (no binary column)
is green. We dropped the case (the refusal is still in the rule). Asked for: binary columns
compared (or skipped) consistently by the revert check.

## Row action methods don't return the action's `returns:` value (2026-12-15, chunk 09)

`model.submit_inspection()` resolves to `ActionResult<Inspections>` whose `value` is not the
body's `{ failed, issues }` (the page showed "everything passed"); `model.$run.submit_inspection
.start(args).done` carries it. The generated types give no hint. Asked for: the row method typed
and resolved with the action's `returns:`, as `vantage-actions` describes.

## Uploads need a secret the agent can't set (2026-12-15, chunk 09)

`presign_put` needs `files_route.secret` from the profile's env file. An agent may not write
`.env*`, and the build had no way to ask the user, so photo and signature uploads are wired but
off ("file URLs are off" in the log) until someone adds `SECRET_FILES_ROUTE_KEY` (32+ random
bytes). A generated per-installation key (like a session secret) would avoid the manual step.

## `run_data_script` "no project is open yet" (2026-12-15, chunks 08/09)

Several times in a row while the app was open and serving; a retry a minute later worked.

## Table hooks are handed binary columns, so `put_file` over 1 MB fails (2026-12-15, chunk 11)

`table("attachment").action("put_file", …)` ran the table's `normalise` hook with the row's new
bytes in `record`, and a photo above 1 MB failed with "script exceeded its size limit" (the hook
never touches `file`). We removed every hook from `attachment` and complete new rows in
`lib/attachment.rhai prepare()`, called by each writer. `inspection_answer` (chunk 09) still has
hooks, so a large imported answer photo would fail the same way. Asked for: binary columns left
out of the `record` a hook sees (as lists leave them out), or passed as a size-only stub.

## Same binary-column revert issue on `attachment` (2026-12-15, chunks 09/11)

The access-test runner reports a refused update or delete on `attachment` (and on
`inspection_answer`, security fix of 09) as "isn't as it was after the revert" although the row is
unchanged in SurrealDB. Those cases are left out of `tests/access/attachment.yaml` and
`inspection.yaml`; the refusals were checked by hand (rows unchanged).

## Actions can't be called inside an atomic run (2026-12-15, chunk 11)

`start_attachment_upload` calls `actions.sign_attachment_upload` (its own action so scenario tests
can stub `presign_put`); with `atomic: true` that failed: "actions can't be called inside atomic".
It now isn't atomic and deletes its pending row itself when signing fails. Stubbable helpers
inside an atomic run (or a stub for `presign_put` itself) would keep such actions all-or-nothing.

## A signed-in action can't find "who are the admins" (2026-12-15, chunk 10)

The low-stock notice goes to every admin and manager, but a technician's `adjust_stock` can't
read `app_user` ("only the `session` built-ins reach it"). We read `contact.user_role` (an
`expr:` over `app_user`), which works live but is not computed by scenario tests, so the fixture
states it. Asked for: a session built-in listing identities by role (ids only), for fan-out.

## Scenario `db:` callbacks last one step (2026-12-15, chunk 10)

A `db:` block on the first step doesn't restate `expr:` columns for later steps; every step that
reads one repeats it (`db: *anchor`). A scenario- or file-level `db:` would say it once.

## Cmd table conditions are also applied as row filters (2026-12-15, chunks 10/11)

`table("fleetio_part").where("detail", true)` passed the condition to the cmd script and then
dropped every row, because the rows have no `detail` column. A condition the script consumed
(a flag, an output path) has to be echoed into each row or it filters everything out.

## SurrealDB roll-ups and `$parent` sub-queries skip the indexes (2026-12-15, phase 7)

SurrealDB 3.3.5 doesn't use an index for `WHERE x = $parent.y` inside a projected sub-query: each
row scans. Bound first with `LET`, the same sub-query uses the index. Measured on 120 service
reminders: the page's window query took 888 ms (`$parent`) and 49 ms (`LET`), same values; 105
service entries 414 → 18 ms; 106 work orders 696 → 16 ms; 53 contacts 513 → 7 ms. The roll-ups
Vantage generates (`rollup: { relation, op: count }`) render `count((SELECT VALUE id FROM child
WHERE fk = $parent.id))` and pay the same: 3 roll-ups on service_reminder cost 40 ms of the 100
rows vs 6 ms with LET. We replaced the roll-ups with `expr:` blocks. Asked for: render roll-ups
(and dotted has_many sub-queries) as `{ LET $p = $this.id; … WHERE fk = $p }`.

Also: in a WHERE, a block with `RETURN` ends the whole statement in SurrealDB 3.3 (`SELECT
count() … WHERE ({ LET $x = 1; RETURN 'ok'; }) = 'ok'` answers `"ok"`, and Vantage's count then
fails "get_count: expected i64"). Blocks without RETURN work. Worth a line in the SurrealDB skill.

## Every write re-lists open API lists, one query per write (2026-12-15, phase 7)

During one "Pull from Fleetio" on a vehicle (about 420 row writes over ~25 s), the `api:fleeto`
feed logged `meter_entries` 411, `work_order_items` 156, `inspection_answers` 132,
`fuel_entries` 121 background queries in the minute, and `import_errors` 62 although no
import_error row was written (it had a dotted column `run.started_at`; after we dropped that
column the warning went away, so a dotted column seems to make a list re-query on writes to
other tables). A web list seems to be re-queried once per write, not once per burst. We now
skip writes of unchanged rows in the import (meter_entries no longer warns; the pull writes
~35 rows), but any bulk job still costs one re-list per open list per row.
Asked for: coalesce change events per table (e.g. one re-list per 250 ms), and re-list an entity
only for writes to the tables it reads.

## Building an API entity takes 100–700 ms on the caller thread (2026-12-15, phase 7)

`slow entity open on caller thread what=build_entity` shows up for small lookup tables when a
web client signs in or the API reloads: `vehicle_group` 614 ms, `issue_priority` 642 ms,
`vehicle_type` 451 ms, `part_category` 555 ms (5–25 rows each). The tables are cheap to query
(< 40 ms); the time goes to building the entity (the datasource's role-rule script runs per
table). On a reload with five web clients connected this stacks up. Not fixable in YAML.

# Review of the build run (2026-12-15, written by a reviewer from the session logs)

The run: 12:24 to about 19:35, all 13 parts built (110 tables, 49 pages, 144 actions, 219
scenario steps, 200 access cases). Main agent 300 tool calls; 35 sub-agents, 8,752 tool calls.

## Title bar stays at "Build 0%" although every part is built

Two checklists are registered: `PROGRESS.md` ("Build", 9 phase steps) and
`agents/progress/2026-12-15-rebuild.md` ("Rebuild", 13 parts). The agent ticks only the parts
list. Since 1.19.4 the title bar shows the list that still has an open step, so once "Rebuild"
was complete the label fell back to "Build", 0 of 9, although phases 1–3 were done. Asked for:
the rebuild skill tells the agent to tick the phase list as phases finish, or a phase step that
names another registered list takes its state from that list.

## Commits failed from 14:44 on: 1Password signing

`git commit` failed with "failed to fill whole buffer" (1Password SSH signing) five times; the
agent copied the tree into `.snapshots/` instead. Parts 04–13 (445 files) are uncommitted on
`05-fuel-issues` and have no pull request. The agent's shell has no `SSH_AUTH_SOCK` pointing at
the 1Password agent socket. Asked for: the app's agent shell gets the socket, or the devops skill
says how to recover.

## A message typed while sub-agents run cancels them

The 13:13 message stopped the analyst and the part 01 implementer (265 calls in); both restarted
from scratch at 13:18. Asked for: a message to the main agent leaves running sub-agents alone.

## `run_data_script` "no project is open yet" lasted over two hours

32 failures between about 13:49 and 16:03, in the main agent and sub-agents, while the UI tools
kept working. It came back after the datasource file was saved again. (Same as the two entries
above; this is the total.)

## The user's command guards cost 131 calls

65 shell-write blocks, 58 shell-read blocks and 8 commit blocks, about half of all tool errors:
every sub-agent relearned the guards. Asked for: the main agent passes the machine's guard rules
to each sub-agent in its brief.

## "Nothing new" wake-ups

Between 17:36 and 17:56 the main agent was woken 12 times by notifications from one background
implementer that had started its own helper; each time it only answered "nothing new", at full
context.

## Context size is the main cost

Sub-agents read 1.08 billion cached input tokens (main agent: 71 million). Five implementers ran
700–790 calls each in one context, 100–150 million cached tokens apiece. Everything ran on Opus,
including helpers whose only job was to run the tests. Asked for: one implementer per part (not
two parts), and a cheaper model for run-the-tests helpers.

## Skills reloaded by every sub-agent

`vantage-rebuild` loaded 25 times, its `roles.md` 25 times, `vantage-app-builder` 19 times, and
142 greps into the skills folder.

## The "lists cut at 100" entry above is wrong

The import stopped at 100 records because `scripts/fleetio` never asked for page 2 on the
page-numbered endpoints, and those endpoints take `q[...]` filters. The main agent fixed both at
16:02; the entry "Fleetio API: filters ignored and lists cut at 100" still blames Fleetio. The
part 06/07 implementer accepted the wrong explanation without checking the paging.

## Security gaps came from the background review, not the build

Nine review notices, among them privilege escalation on `app_user`, a path traversal in the
Fleetio file import, and region leaks for limited managers. The agent reports them fixed, except
`root:root` in the datasource files (deferred as PROGRESS step 10). Asked for: the role-rule and
import skills carry these checks, so they are built in rather than found afterwards.

## A write outside a SurrealDB rule's `with_condition` "fails", not "refused"

A limited manager inserting an expense for another region's vehicle is stopped by the rule's
`surreal::expr` condition, but the error is "record does not belong to this set" (a patch: "patch
would move the record out of this set") and the access-test runner reports `the write failed,
not refused`, although `access-tests.md` promises `refused: outside ben's set`. A rule script also
can't read the row's vehicle (no `table()` in its closures, and `where(|t| …)` relation rules are
refused on SurrealDB), so a clear per-row refusal needs a table hook (`lib/scope.rhai`). Asked
for: classify the SurrealDB set error as a refusal, and let rule write checks follow a has_one.

# Vantage 1.20.2 (architecture review, 2026-12-15, agents/architecture-review.md)

## No declared roles on an action
- **Wanted:** say once which roles may run each action, and let a web or mobile client ask
  which actions the signed-in person may run, so it can hide buttons without copying the
  rules.
- **Tried:** a `roles: [admin, manager]` key on `action/<key>.yaml`, and something in the API
  that lists the actions a session may call.
- **Happened:** no such key or verb exists. 115 of the app's 145 actions open with a hand-written
  `if !(session.is_desktop() || …) { fail(…) }` line, in two spellings. The web client copies
  the same role sets in `auth.ts` (about 55 calls) and in 10 inline `role ===` checks.
- **Workaround (planned):** a `lib/roles.rhai` map from action to roles, one `r::may()` line
  per action, and a read-only `my_permissions` action that the clients call at sign-in.

## Rule scripts can't import lib/
- **Wanted:** the role rule in `datasource/fleeto.yaml` and the table rules use the same
  helpers and registries as the hooks and actions: the id helper `bare`, and the list of
  record types a comment can belong to.
- **Tried:** `import "stamp" as s;` at the top of an `invariants.<col>.script`.
- **Happened:** `Module not found` (documented in vantage-rhai: "datasource rule scripts: no").
- **Workaround:** `bare` is copied as a closure into three rule scripts. The registry of
  commentable records is kept twice, once in `datasource/fleeto.yaml:59-74` and once in
  `lib/comment.rhai parents()`, with comments pointing at each other. A record type added to
  one copy and not the other fails closed, but quietly.

## Sub-folders for actions and pages
- **Wanted:** group 145 actions and 49 pages by area (`action/fleetio/`, `action/parts/`), so
  a company customising the app can find, or delete, one area's files.
- **Tried:** sub-folders under `action/` and `page/`, as `table/` allows.
- **Happened:** only `table/` loads sub-folders (vantage-architect skill).
- **Workaround:** name prefixes (`import_*`, `save_*`, `delete_*`, `notify_*`) in one flat
  folder.

## No aggregates over the API
- **Wanted:** the web lists show totals under the rows (Fuel History: litres, cost, average
  economy; Expense History and Service History: the amount column) for every row the filters
  match, now that the lists are paged 50 rows at a time.
- **Tried:** the client's collections and windows (`count` exists, `useCount`), the protocol
  frames in vantage-client `references/protocol.md`, and `aggregates:` on the table, which
  desktop stats read as `<table>#<name>`.
- **Happened:** the API serves `count` but no sum or average over a filtered collection, and a
  table's `aggregates:` can't be named by a web client.
- **Workaround:** the count covers every match (`useCount`). Since the lists load as they scroll
  (no pages), a sum is shown only when the list holds every matching row (150 or fewer); over
  that the sum row is left out and a line says when sums show. A read-only action per list that
  sums the same filters would work, but repeats each list's filters in Rhai.

## Windows below `collection_limit` wait for the collection to grow
- **Wanted:** a list that loads as it scrolls jumps from row 0 to row 250 (a drag of the
  scrollbar) and gets rows 250–400 back in one window.
- **Tried:** `viewport {start: 250, count: 150}` on a 580-row `meter_entries` collection opened
  with `limit: 150` (vantage-server, `collection_limit` default 500).
- **Happened:** the server answers at once with an empty `members` (`total: 150`), grows its copy
  by one page, and sends the rows only when the next request arrives, or after 15 s with 50 rows
  (`window range=[250,400] rows=50 ms=15002`). Sorting by any column behaves the same.
- **Workaround:** the web list asks again every 600 ms, moving the window by one row (4 times).
  Tried later: `api: { collection_limit: 150 }` (and `0`, `1000`) does not avoid it; same cause
  as the next entry.

## Far windows come back empty
- **Wanted:** in a 100,580-row list, End or a jump to the middle loads those 150 rows.
- **Tried:** `viewport {start: 50250, count: 150}` and `{start: 100500, …}` on `meter_entries`.
- **Happened:** each answers 0 rows after 15 s (`window range=[50250,50400] rows=0 ms=15003`), and
  the query log shows no database query for them; the same query run in SurrealDB takes 91 ms.
  Scrolling row by row works (each step grows the server's copy by a page), so the first few
  hundred rows load as you scroll; a jump past them never does.
- **Workaround:** none in the page. The list stops asking after 4 retries and says "The server
  hasn't sent rows …" instead of loading for ever.
- **Root cause, found later (second load test, NOTES.md "Far windows"):** vantage-server fills a
  SurrealDB collection from the top, one page of the open's `limit` per query (`ORDER BY date
  DESC LIMIT 150 START 300`, `START 450`, …), and a `viewport` past the copied rows waits for
  that walk. Reproduction with a bare socket: sign in, `open_table {table: "meter_entries", sort:
  ["date","desc"], limit: 150}`, then `viewport {start: 50000, count: 150}`:
  `members start=50000 ids=0 total=23250` after 15,004 ms; debug feed `window
  range=[50000,50150] rows=0 ms=15004`; the query log shows `… LIMIT 150 START 300` up to
  `START 23100`, one every ~100 ms, and no `START 50000`. A `viewport {start: 2000}` gets 100 of
  its 150 rows after 15 s although the walk passed row 2,150 within 2 s; the next `viewport`
  (2001) is answered in 80 ms with all 150. SurrealDB answers `LIMIT 150 START 50000` itself in
  85 ms (with a `date` index).
- **Configuration tried, no change:** `api: { collection_limit: 150 | 0 | 1000 }`,
  `load: instant` and `load: manual` with `collection_limit: 150`, an open without `limit` (the
  walk steps 500 rows instead), indexes on `date` (the walk doubles to ~1,500 rows/s; asking every
  3 s, row 50,000 arrives after 78 s).
- **Side effect:** while one client's walk runs, other queries on the same database slow down
  (the desktop's vehicle window 9.4 s, service reminders 8.7 s).
- **Wanted from vantage-server:** a window past the copied rows is read directly (`LIMIT count
  START start`), as `collection_limit` says ("windows read past it"); a pending window is
  answered as soon as its rows are in, not after 15 s or on the next request.
- **Best behaviour for the web list until then:** don't let the scrollbar promise rows the server
  can't send. Size the scroll area from the rows the server has (the window's `length`, which
  grows by a page as the user nears the end), show the exact total from `useCount` in the count
  line ("Showing the newest 600 of 100,580 readings: filter or sort to reach older ones"), make
  End go to the last loaded row, and offer "Oldest first" (the reverse sort) instead of a jump to
  the bottom.

## `run_data_script` "no project is open yet" again
From about 20:19 to past 21:05 `run_data_script` and `list_models` answered "no project is open
yet" while `ui_tree` showed the project window open. The load test went through SurrealDB's SQL
endpoint instead (composer.yaml's local login).

## A null can't be named in an API filter
- **Wanted:** the Inspection Forms tabs Active / Archived filter on `archived_at` being empty
  or set.
- **Tried:** `where({ archived_at: null })` and `where({ archived_at: { ne: null } })`.
- **Happened:** both are accepted; the first matches no row, the second every row.
- **Workaround:** an `is_archived` `expr:` column on `inspection_form`, as the other archivable
  tables have, in the entity's `filter`.
