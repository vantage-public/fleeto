# Brief

## Who uses it
The company's fleet team: fleet managers and office staff who today work in Fleetio, plus
technicians and drivers who log fuel, issues and inspections.

## What it's for
A self-hosted production replacement for Fleetio, so the company stops paying rising licence
fees. It covers vehicles, meters, fuel, maintenance, issues, inspections, parts, renewals and
contacts, and looks familiar to Fleetio users while being modern and professional.

## The data
A new SurrealDB database that the company hosts. Existing data moves over gradually from
Fleetio's API: a migration page with one import per area, and a "pull from Fleetio" action on
a single vehicle, so users can check results and gain confidence before switching. Imports
respect Fleetio's rate limits and go through Vantage's own REST connection to Fleetio.

2026-12-15: one company per installation, not SaaS. The admin uses the Vantage desktop to adjust
the app, maintain data and manage users; everyone else uses the web frontend with roles; mobile
apps may come later through the same API. Published on apps.vantage-ui.com under MIT, so any
company can download and customise it. Units are fixed metric and money is fixed EUR (EU audience).
Notifications go through one channel-neutral flow. No custom fields: admins add columns in Vantage.

## Organisation and design guide
No organisation named yet; the git email is personal. The look follows Fleetio's layout and
wording closely enough for its users, without its logo or name.

## Look and feel
Professional and compact: dense lists, a left sidebar like Fleetio's, clear status colours.

## Defaults taken
- Look and feel: Professional and compact (no answer)
- App name: "Fleeto", from the repository name (no answer)
