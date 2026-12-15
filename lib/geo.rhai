// Coordinates and geofences, shared by table/vendor.yaml and table/place.yaml `validate`.
// Functions return a message ("" when fine); the hook throws it.

fn present(v) { v != () && v.to_string() != "" }

// true for (), "" or only spaces (trim() changes a string in place and returns nothing).
fn blank(v) {
    if v == () { return true; }
    let s = v.to_string();
    s.trim();
    s == ""
}

// Latitude and longitude in range, both or neither (`required`: both must be given).
fn coords_problem(lat, lng, required, what) {
    if !present(lat) && !present(lng) {
        return if required { `Enter the ${what}'s latitude and longitude` } else { "" };
    }
    if !present(lat) || !present(lng) { return "Enter both latitude and longitude, or neither"; }
    let la = lat.to_float();
    let lo = lng.to_float();
    if la < -90.0 || la > 90.0 { return "Latitude must be between -90 and 90"; }
    if lo < -180.0 || lo > 180.0 { return "Longitude must be between -180 and 180"; }
    ""
}

fn radius_problem(r) {
    if r == () { return "Enter the geofence radius"; }
    if r < 10 || r > 50000 { return "The geofence radius must be between 10 and 50,000 metres"; }
    ""
}

// An archived row changes only by archiving or restoring.
fn archived_problem(record, stored, what) {
    if stored == () || stored.archived_at == () { return ""; }
    // A re-import (a new fleetio_synced_at) may refresh an archived row.
    if record.fleetio_synced_at != stored.fleetio_synced_at { return ""; }
    for k in record.keys() {
        if ["archived_at", "updated_at", "fleetio_synced_at"].contains(k) { continue; }
        if record[k] != stored[k] { return `This ${what} is archived. Restore it to make changes.`; }
    }
    ""
}
