# Places

Covers "Places list", "Add / edit place", "Place profile" and "Import places". Studied
2026-12-15; test place 264384 "Fleeto Test Depot" created in the trial account (the sample has
none).

## What the user sees
- **/places/new**: Name *, Description; "Adding a Location: Use the address search below, or
  input the latitude and longitude of the location. You can also draw a geofence directly on the
  map after address or coordinates are input."; Address * (search box, geocoded), Latitude *,
  Longitude *; Geofence Radius * ("Please select or input a radius (in meters)", options 100, 200,
  500, 1000 meters, or typed) with help "The geofence radius is used to determine the location
  entries that are associated to this place. You can use this geofence to send an alert when a
  location entry is here."; a map where a circle or polygon can be drawn. Cancel, Save & Add
  Another, Save Place.
- **/places/:id**: Edit; tabs Overview, Location Entries. Details: Name, Address (as geocoded:
  "1 Brīvības iela, Rīga, 1010, LV"), Description, Geofence Radius "200 meters"; a map with the
  circle; "Latest Location Entries"; "Geofence Alert Policy" (Add Alert Policy: Policy, Email
  notification; "No results to show.").

## What the API shows
- `places`: id, name, description, address (Fleetio rewrote our typed "Brivibas iela 1, Riga" to
  "Brīvības iela 1, Centra rajons, Rīga, LV-1010, Latvia"), latitude, longitude,
  radius_in_meters, polygon_coordinates (null for a circle), place_visits_count, created_at,
  updated_at. No archive endpoint: places are deleted.

## Anti-patterns
- None beyond the outside geocoder (as vendors: ours takes coordinates typed, imported or picked
  on the map).

## What Vantage already does
- Desktop binder over `place`; live updates.

## Our design
Table `place`: name (required, title), description, address (one text line), latitude and
longitude (float, required), radius_m (int, required, default 200; form offers 100 / 200 / 500 /
1000 or any value), polygon (object, optional: Fleetio's `polygon_coordinates` kept as imported,
shown on the map, not editable in Fleeto), plus fleetio_id, fleetio_synced_at, source,
created_at, updated_at.

Hook (`validate`, `lib/geo.rhai`): name not blank ("Enter the place's name"); coordinates as for
vendors but required ("Enter the place's latitude and longitude"); radius 10…50,000 m ("The
geofence radius must be between 10 and 50,000 metres").

Location entries, visits and geofence alert policies need telematics: not built (decision). When a
provider plugs in, its `location_entry` rows (with `source`) are matched to places by radius; the
place profile then gets the "Location entries" tab.

Who: admin and manager write (Fleetio Fleet Manager: full; Technician and Operator: view).
Delete: admin and manager (no history depends on places yet).

Import (`import_places`, area `places`): `table/fleetio_place.yaml` (cmd, read-only, condition
`updated_after`). Upsert `place:f<id>`; `radius_in_meters` → `radius_m`; polygon kept. Migration
screen row: "Places".

Web: **Places** list (Name, Address, Radius; search), **place form** (Name, Description,
Address, Latitude, Longitude with "Pick on map", Geofence radius select-or-type), **place
profile** (Details, map with the circle or polygon). Same Leaflet/OpenStreetMap map as vendors.

## Scenario
`tests/scenarios/vendor_place.yaml`, scenario `place`: coordinates required and in range, radius
range.
