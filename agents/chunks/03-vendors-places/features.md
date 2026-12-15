# 03 Vendors and places: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our SurrealDB table. Notes in `notes/`, questions in
`questions.md` (all answered by default while the user is away).

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Vendor list: name, full address, phone, website, contact name and email | /vendors | vendors | vendor | specced | | vendors.md; 15 in sample |
| Vendor filters: tabs by classification (fuel, service, vehicle, charging, parts), archived; search | /vendors | vendors, vendors/archived | vendor | specced | | vendors.md, Q-03-4 |
| Add / edit vendor: address, phone, website, contact person, notes, classifications | /vendors/new | vendors/{id} | vendor | specced | vendor_place.yaml#vendor | vendors.md, Q-03-3; labels wait for 05 (Q-03-5) |
| Vendor location (latitude/longitude) on a small map, "Pick on map" | /vendors/:id | vendors (`latitude`, `longitude`) | vendor | specced | vendor_place.yaml#vendor-half-coordinates | vendors.md, Q-03-1, Q-03-2 |
| Vendor profile with tabs (later: fuel entries, service entries, work orders, parts, POs) | /vendors/:id | vendors/{id} | vendor | specced | | vendors.md |
| Archive / restore / delete a vendor | /vendors row menu | vendors/{id}/archive, /restore | vendor.archived_at | specced | vendor_place.yaml#vendor | vendors.md |
| Places list: name, address, geofence radius | /places | places | place | specced | | places.md; 0 in sample, 1 test place |
| Add / edit place (coordinates typed or picked on the map, geofence radius) | /places/new | places/{id} | place | specced | vendor_place.yaml#place | places.md, Q-03-2, Q-03-8 |
| Place profile: details and map (location entries need telematics) | /places/:id | places/{id} | place | specced | | places.md, Q-03-7 |
| Import vendors (active and archived) from Fleetio | (ours) | vendors, vendors/archived | vendor | specced | | vendors.md |
| Import places from Fleetio | (ours) | places | place | specced | | places.md |
| Find Shops, network invite, rating, watchers, merge, saved views | /vendors | | | postponed | | Q-03-6: in "Around the request" for the user to pick |
