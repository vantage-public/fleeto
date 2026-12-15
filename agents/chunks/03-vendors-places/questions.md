# 03 Vendors and places: questions

## Open
- none

## Answered (by default, user away)
Decided 2026-12-15 from `agents/README.md` decisions and Fleetio's behaviour. Review and
overrule any of them.

- Q-03-1 (Maps): /vendors/:id Location card, /places/:id. Fleetio uses Google Maps. → **Leaflet
  with OpenStreetMap tiles** on the web (no key, no account). The tile server is the only outside
  service; a company can point it at its own tile server in the web settings.
- Q-03-2 (Geocoding): Fleetio turns a typed address into coordinates on save. → **No geocoding
  service.** Coordinates come from the import, are typed, or are set with "Pick on map". Without
  coordinates a vendor shows its address and no map; a place needs them.
- Q-03-3 (Vendor address required): Fleetio requires street, city, region, postal code and
  country. → **Only the name is required** (online shops and mobile mechanics have no address).
- Q-03-4 (Classifications): the form has Charging, Fuel, Service, Vehicle; the API has fuel,
  service, vehicle, parts. → **All five** as flags (`is_fuel`, `is_service`, `is_vehicle`,
  `is_charging`, `is_parts`); parts vendors feed purchase orders in chunk 10.
- Q-03-5 (Vendor labels): → wait for the shared labels of chunk 05, then add to vendors.
- Q-03-6 (Find Shops, Network Status / Invite, Rating, Watchers, Merge, Save View / Add Tab): →
  **left out**; listed in "Around the request".
- Q-03-7 (Places: location entries, visits, geofence alert policies): telematics data. → **Not
  built** (decision: telematics later); the place table and its radius are ready for it.
- Q-03-8 (Place polygons): → kept as imported and drawn on the map, not editable in Fleeto; new
  places use a radius.
- Q-03-9 (Who adds vendors): Fleetio's Technician may create vendors, Operator may only view. →
  **Same**: admin, manager and technician add; driver reads.

## Postponed
- none
