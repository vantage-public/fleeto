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
