# Fleeto

Self-hosted fleet management for one company: vehicles, meters, fuel, expenses, issues, work
orders, service reminders, renewals, inspections, parts and documents. Its screens follow the
layout and words of Fleetio, so a team that uses Fleetio today finds its way around. Fleeto
imports a Fleetio account over Fleetio's API, area by area or one vehicle at a time, so a
company can move over gradually and switch Fleetio off once the cut-over check says it is
ready.

Fleeto is independent of Fleetio and contains none of its code (see `NOTICE`). MIT licence.

Built with [Vantage](https://vantage-ui.com). The app is the YAML in this folder, so a company
can download it and change it to suit its own fleet.

![Vehicle list](docs/screenshots/01-vehicle-list.png)

## What's in it

| Area | What people do there |
|---|---|
| Vehicles | Vehicle list and profile, groups, statuses, types, meter history, assignments |
| Fuel and expenses | Fuel and charging entries with fuel economy (L/100 km), other expenses, cost per km |
| Issues | Report, assign, comment on, resolve and close issues; faults; recalls |
| Service | Work orders with labour and parts, service history, service tasks |
| Reminders | Service reminders by date and km, snooze, vehicle and contact renewals |
| Inspections | Form builder, inspections on a phone, failed items that open issues, schedules |
| Parts | Parts, stock per location, counts, transfers, purchase orders, low-stock notices |
| Documents | Photos and files on any record, a documents list |
| Home and reports | A home page per role, ten standard reports with CSV export |
| Migration | Import from Fleetio per area or per vehicle, import health, cut-over check |

Units are metric and money is in euros. Notifications appear in the app's bell. Email, SMS or
another channel plugs in by replacing one action (`action/send_notification.yaml`).

## Who uses what

- **Web app** (`web/fleeto/`) for everyone: admin, manager, technician and driver. A manager can
  be limited to one group or region. Drivers get a phone layout for fuel, issues and inspections.
- **Vantage desktop** for the person who looks after the installation: every table, the
  migration, users and sign-ins, and changes to the app itself. The desktop is not limited by
  the roles.
- **API** (`api/fleeto.yaml`) serves the web app, and later mobile apps, with the same rules.

What each role may read and change is set in one place: the rule script in
`datasource/fleeto.yaml`. To change it, edit that script.

## Run it locally

1. Install [Vantage](https://vantage-ui.com) and Docker, then open this folder in Vantage. It
   starts the local SurrealDB from `composer.yaml`.
2. Load the tables and demo data (development only; see `docs/demo-accounts.md`):

   ```
   docker compose -p <compose project> -f composer.yaml run --rm -T surreal-cli < tests/schema.surql
   docker compose -p <compose project> -f composer.yaml run --rm -T surreal-cli < tests/seed.surql
   ```

3. Start the web app from Vantage's Services panel and sign in with one of the demo accounts.

## Move over from Fleetio

1. In Fleetio, create an API key (Settings → API Keys) and copy the account token.
2. In Vantage, add both to the project's secrets as `SECRET_FLEETIO_API_KEY` and
   `SECRET_FLEETIO_ACCOUNT_TOKEN`.
3. Open Migration → Import from Fleetio. Run one area, or Import all. Each run shows what it
   fetched, created, updated and failed. Re-runs only fetch what changed.
4. On any vehicle, "Pull from Fleetio" brings that vehicle and its history across.
5. When the team works in Fleeto, run the Cut-over Check. It says, area by area, what still
   blocks switching Fleetio off.

Records created in Fleeto are numbered from 10001, so both systems can keep creating work orders
and issues during the move. The import respects Fleetio's rate limit of 50 requests a minute.
Recalls, service programs and tire readings have no Fleetio API and are entered by hand.

## For a production installation

- Point the database at your own SurrealDB through a profile's secrets. Use a database user
  limited to the app's namespace, not `root`.
- Never load `tests/seed.surql`; it holds the demo accounts.
- Leave the demo buttons off: the web app's `/config/settings.json` must not list demo accounts.
- Set `SECRET_FILES_ROUTE_KEY` (32 or more random bytes) so photo and document uploads work.

## For developers

- `tests/scenarios/` hold the business rules as what-if tests, and `tests/access/` holds what
  each role may do. Both run from Vantage (`test_run`, `access_test_run`).
- `agents/` holds the rebuild's specs, decisions and open questions, part by part.
- `NOTES.md` records the performance measurements. `FEEDBACK.md` lists gaps found in Vantage.
