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
