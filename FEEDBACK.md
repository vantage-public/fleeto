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
