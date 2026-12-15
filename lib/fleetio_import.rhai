// Import from Fleetio: shared code for the import_* actions and pull_vehicle.
//
// Every imported row gets the record key `f<fleetio_id>`, so links are known before the target
// is loaded and a re-import updates instead of duplicating. Values are converted to Fleeto's
// fixed units: miles -> km, cents -> EUR. Hour meters stay hours.
//
// `t` is a map of table handles built by the action (helpers have no table() of their own):
//   runs, errors, vehicle_group, vehicle_status, vehicle_type, fuel_type, vehicle, meter_entry,
//   f_vehicle_group, f_vehicle_status, f_vehicle_type, f_fuel_type, f_vehicle, f_meter_entry

fn areas() { ["vehicle_groups", "vehicle_statuses", "vehicle_types", "fuel_types", "vehicles", "meter_entries"] }

fn area_label(area) {
    switch area {
        "vehicle_groups" => "Groups",
        "vehicle_statuses" => "Vehicle statuses",
        "vehicle_types" => "Vehicle types",
        "fuel_types" => "Fuel types",
        "vehicles" => "Vehicles",
        "meter_entries" => "Meter entries",
        "pull_vehicle" => "Pull one vehicle",
        _ => area
    }
}

// The Fleetio API list path of an area (for counts).
fn fleetio_path(area) {
    switch area {
        "vehicle_groups" => "groups",
        "vehicle_statuses" => "vehicle_statuses",
        "vehicle_types" => "vehicle_types",
        "fuel_types" => "fuel_types",
        "vehicles" => "vehicles",
        "meter_entries" => "meter_entries",
        _ => ()
    }
}

fn key(fid) { `f${fid}` }

fn link(table_name, fid) {
    if fid == () { () } else { `${table_name}:f${fid}` }
}

fn num(v) {
    if v == () { return (); }
    if type_of(v) == "string" { return parse_float(v); }
    v.to_float()
}

// A meter value in Fleetio's unit to Fleeto's (km or hours).
fn meter(v, unit) {
    let n = num(v);
    if n == () { return (); }
    if unit == "mi" { (n * 16.09344).round() / 10.0 } else { n }
}

fn date_only(v) {
    if v == () || v == "" { return (); }
    let s = v.to_string();
    if s.len() > 10 { s.sub_string(0, 10) } else { s }
}

// ---------- mapping: Fleetio record -> Fleeto row ----------

fn common(f, at) {
    #{ fleetio_id: f.id, fleetio_synced_at: at, source: "fleetio", created_at: f.created_at }
}

fn map_group(f, at) {
    let m = common(f, at);
    m.name = f.name;
    m.parent = link("vehicle_group", f.parent_id);
    m.path = f.ancestry;
    m
}

fn map_status(f, at) {
    let m = common(f, at);
    m.name = f.name;
    m.color = if f.color == () { "gray" } else { f.color };
    m.is_default = f["default"] == true;
    m
}

fn map_named(f, at) {
    let m = common(f, at);
    m.name = f.name;
    m
}

fn map_vehicle(f, at) {
    let unit = f.primary_meter_unit;
    let m = common(f, at);
    m.name = f.name;
    m.vin = f.vin;
    m.license_plate = f.license_plate;
    m.year = f.year;
    m.make = f.make;
    m.model = f.model;
    m.trim = f.trim;
    m.color = f.color;
    m.registration_state = f.registration_state;
    m.ownership = f.ownership;
    m.status = link("vehicle_status", f.vehicle_status_id);
    m.vehicle_type = link("vehicle_type", f.vehicle_type_id);
    m.group = link("vehicle_group", f.group_id);
    m.fuel_type = link("fuel_type", f.fuel_type_id);
    m.meter_unit = if unit == "hr" { "hr" } else { "km" };
    m.secondary_meter_unit = if f.secondary_meter_unit == "hr" { "hr" } else { "none" };
    m.in_service_date = date_only(f.in_service_date);
    m.in_service_meter = meter(f.in_service_meter_value, unit);
    m.out_of_service_date = date_only(f.out_of_service_date);
    m.out_of_service_meter = meter(f.out_of_service_meter_value, unit);
    m.estimated_service_months = f.estimated_service_months;
    m.estimated_replacement_meter = meter(f.estimated_replacement_mileage, unit);
    let cents = num(f.estimated_resale_price_cents);
    m.estimated_resale_price = if cents == () { () } else { cents / 100.0 };
    m.image_url = f.default_image_url_small;
    m.archived_at = f.archived_at;
    m
}

// `units` maps a Fleetio vehicle id (text) to #{ primary, secondary } meter units.
fn map_meter_entry(f, units, at) {
    let u = units[f.vehicle_id.to_string()];
    let sec = f.meter_type == "secondary";
    let unit = if u == () { "km" } else if sec { u.secondary } else { u.primary };
    let m = common(f, at);
    m.vehicle = link("vehicle", f.vehicle_id);
    m.date = date_only(f.date);
    m.value = meter(f.value, unit);
    m.is_secondary = sec;
    m["void"] = f["void"] == true;
    m
}

fn units_of(fleetio_vehicles) {
    let units = #{};
    for v in fleetio_vehicles {
        units[v.id.to_string()] = #{ primary: v.primary_meter_unit, secondary: v.secondary_meter_unit };
    }
    units
}

// ---------- runs ----------

fn begin(runs, area, scope) {
    runs.insert(#{ area: area, scope: scope, started_at: now(), status: "running",
                   fetched: 0, created: 0, updated: 0, failed: 0 })
}

fn finish(runs, run_id, c, message) {
    let status = if message != "" && c.created + c.updated == 0 { "failed" }
                 else if c.failed > 0 || message != "" { "partial" } else { "ok" };
    runs.patch(run_id, #{ finished_at: now(), status: status, fetched: c.fetched,
                          created: c.created, updated: c.updated, failed: c.failed,
                          message: if message == "" { () } else { message } });
    status
}

// started_at of the area's last successful full-scope run, or () for a first import.
fn since(runs, area) {
    let last = runs.where("area", area).where("scope", "all").where("status", "ok")
        .sort("started_at", "desc").first();
    if last == () { () } else { last.started_at }
}

fn counts() { #{ fetched: 0, created: 0, updated: 0, failed: 0 } }

// The map without its empty entries: a write sends () as NULL, which a record link refuses.
fn compact(m) {
    let out = #{};
    for k in m.keys() { if m[k] != () { out[k] = m[k]; } }
    out
}

// Upserts one mapped row by its `f<id>` key; counts it, or writes an import_error.
fn put(dst, errors, run_id, area, fid, row, c) {
    try {
        let k = key(fid);
        let existed = dst.get(k) != ();
        dst.upsert(k, compact(row));
        if existed { c.updated += 1; } else { c.created += 1; }
    } catch (e) {
        c.failed += 1;
        errors.insert(#{ run: run_id, area: area, fleetio_id: fid, message: e.to_string(), created_at: now() });
    }
    c
}

fn put_all(dst, errors, run_id, area, rows, c) {
    for r in rows { c = put(dst, errors, run_id, area, r.fleetio_id, r, c); }
    c
}

// ---------- one area ----------

// Imports one area; `full` ignores the last run and reads everything. Returns the run summary.
fn run_area(t, area, full) {
    let run_id = begin(t.runs, area, "all");
    let c = counts();
    let message = "";
    try {
        let at = now();
        let after = if full { () } else { since(t.runs, area) };
        switch area {
            "vehicle_groups" => {
                let src = t.f_vehicle_group.list();
                c.fetched = src.len();
                // parents first: by depth of the Fleetio ancestry path
                let rows = src.map(|f| map_group(f, at));
                rows.sort(|a, b| a.path.split(" / ").len() - b.path.split(" / ").len());
                c = put_all(t.vehicle_group, t.errors, run_id, area, rows, c);
            }
            "vehicle_statuses" => {
                let src = t.f_vehicle_status.list();
                c.fetched = src.len();
                c = put_all(t.vehicle_status, t.errors, run_id, area, src.map(|f| map_status(f, at)), c);
            }
            "vehicle_types" => {
                let src = t.f_vehicle_type.list();
                c.fetched = src.len();
                c = put_all(t.vehicle_type, t.errors, run_id, area, src.map(|f| map_named(f, at)), c);
            }
            "fuel_types" => {
                let src = t.f_fuel_type.list();
                c.fetched = src.len();
                c = put_all(t.fuel_type, t.errors, run_id, area, src.map(|f| map_named(f, at)), c);
            }
            "vehicles" => {
                let src = if after == () { t.f_vehicle.list() } else { t.f_vehicle.where("updated_after", after).list() };
                c.fetched = src.len();
                c = put_all(t.vehicle, t.errors, run_id, area, src.map(|f| map_vehicle(f, at)), c);
            }
            "meter_entries" => {
                let units = units_of(t.f_vehicle.list());
                let src = if after == () { t.f_meter_entry.list() } else { t.f_meter_entry.where("updated_after", after).list() };
                c.fetched = src.len();
                for f in src {
                    if t.vehicle.get(key(f.vehicle_id)) == () {
                        c.failed += 1;
                        t.errors.insert(#{ run: run_id, area: area, fleetio_id: f.id, created_at: now(),
                            message: `Vehicle ${f.vehicle_id} isn't imported yet; import vehicles first` });
                        continue;
                    }
                    c = put(t.meter_entry, t.errors, run_id, area, f.id, map_meter_entry(f, units, at), c);
                }
            }
            _ => { message = `Unknown import area ${area}`; }
        }
    } catch (e) {
        message = e.to_string();
    }
    let status = finish(t.runs, run_id, c, message);
    #{ area: area, run: run_id.to_string(), status: status, fetched: c.fetched, created: c.created,
       updated: c.updated, failed: c.failed, message: message }
}

// ---------- one vehicle ----------

// Refreshes one vehicle and its meter history from Fleetio (scope = the vehicle's id).
fn pull_vehicle(t, vehicle_id, fid) {
    let run_id = begin(t.runs, "pull_vehicle", vehicle_id.to_string());
    let c = counts();
    let message = "";
    try {
        let at = now();
        let f = t.f_vehicle.where("id", fid).first();
        if f == () {
            message = `Fleetio has no vehicle ${fid} any more`;
        } else {
            c.fetched += 1;
            c = put(t.vehicle, t.errors, run_id, "vehicles", f.id, map_vehicle(f, at), c);
            let units = units_of([f]);
            let src = t.f_meter_entry.where("vehicle_id", fid).list();
            c.fetched += src.len();
            for e in src {
                c = put(t.meter_entry, t.errors, run_id, "meter_entries", e.id, map_meter_entry(e, units, at), c);
            }
        }
    } catch (e) {
        message = e.to_string();
    }
    let status = finish(t.runs, run_id, c, message);
    #{ area: "pull_vehicle", run: run_id.to_string(), status: status, fetched: c.fetched,
       created: c.created, updated: c.updated, failed: c.failed, message: message }
}
