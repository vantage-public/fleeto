// Import from Fleetio: shared code for the import_* actions and pull_vehicle.
//
// Every imported row gets the record key `f<fleetio_id>`, so links are known before the target
// is loaded and a re-import updates instead of duplicating. Values are converted to Fleeto's
// fixed units: miles -> km, cents -> EUR. Hour meters stay hours.
//
// `t` is a map of table handles built by the action (helpers have no table() of their own):
//   runs, errors, vehicle_group, vehicle_status, vehicle_type, fuel_type, vehicle, meter_entry,
//   f_vehicle_group, f_vehicle_status, f_vehicle_type, f_fuel_type, f_vehicle, f_meter_entry,
//   contact, vehicle_assignment, f_contact, f_vehicle_assignment (02),
//   vendor, place, f_vendor, f_place (03)

fn areas() { ["vehicle_groups", "vehicle_statuses", "vehicle_types", "fuel_types", "vehicles", "meter_entries",
               "contacts", "vehicle_assignments", "vendors", "places"] }

fn area_label(area) {
    switch area {
        "vehicle_groups" => "Groups",
        "vehicle_statuses" => "Vehicle statuses",
        "vehicle_types" => "Vehicle types",
        "fuel_types" => "Fuel types",
        "vehicles" => "Vehicles",
        "meter_entries" => "Meter entries",
        "contacts" => "Contacts",
        "vehicle_assignments" => "Vehicle assignments",
        "vendors" => "Vendors",
        "places" => "Places",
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
        "contacts" => "contacts",
        "vehicle_assignments" => "vehicle_assignments",
        "vendors" => "vendors",
        "places" => "places",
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

// chunk 02: contacts. `archived_at` is set for rows read from contacts/archived (Fleetio's
// own archive time isn't in its API) unless Fleeto already has one.
fn map_contact(f, at) {
    let m = common(f, at);
    m.first_name = if f.first_name == () || f.first_name == "" { f.name } else { f.first_name };
    m.middle_name = f.middle_name;
    m.last_name = f.last_name;
    m.email = f.email;
    m.group = link("vehicle_group", f.group_id);
    m.image_url = f.default_image_url;
    m.is_operator = f.vehicle_operator == true;
    m.is_technician = f.technician == true;
    m.is_employee = f.employee == true;
    m.mobile_phone = f.mobile_phone_number;
    m.home_phone = f.home_phone_number;
    m.work_phone = f.work_phone_number;
    m.other_phone = f.other_phone_number;
    m.street_address = f.street_address;
    m.street_address_2 = f.street_address_line_2;
    m.city = f.city;
    m.region = f.region;
    m.postal_code = f.postal_code;
    m.country = f.country;
    m.job_title = f.job_title;
    let num_ = f.employee_number;
    if num_ != () && num_.starts_with("#") { num_ = num_.sub_string(1); }
    m.employee_number = num_;
    m.birth_date = date_only(f.birth_date);
    m.start_date = date_only(f.start_date);
    m.leave_date = date_only(f.leave_date);
    m.license_number = f.license_number;
    m.license_class = f.license_class;
    m.license_region = f.license_state;
    m.hourly_labor_rate = num(f.hourly_labor_rate);
    m.fleetio_user_type = f.user_type;
    m
}

// `units` maps a Fleetio vehicle id (text) to #{ primary, secondary } meter units.
fn map_assignment(f, units, at) {
    let u = units[f.vehicle_id.to_string()];
    let unit = if u == () { "km" } else { u.primary };
    let m = common(f, at);
    m.vehicle = link("vehicle", f.vehicle_id);
    m.contact = link("contact", f.contact_id);
    m.started_at = f.started_at;
    m.ended_at = f.ended_at;
    m.start_meter = meter(f.starting_meter_entry_value, unit);
    m.end_meter = meter(f.ending_meter_entry_value, unit);
    m
}

// chunk 03: vendors and places
fn map_vendor(f, at) {
    let m = common(f, at);
    m.name = f.name;
    m.phone = f.phone;
    m.website = f.website;
    m.notes = f.notes;
    m.street_address = f.street_address;
    m.street_address_2 = f.street_address_line_2;
    m.city = f.city;
    m.region = f.region;
    m.postal_code = f.postal_code;
    m.country = f.country;
    m.latitude = num(f.latitude);
    m.longitude = num(f.longitude);
    m.contact_name = f.contact_name;
    m.contact_phone = f.contact_phone;
    m.contact_email = f.contact_email;
    m.is_fuel = f.fuel == true;
    m.is_service = f.service == true;
    m.is_vehicle = f.vehicle == true;
    m.is_parts = f.parts == true;
    m.is_charging = false;
    m.archived_at = if f.archived_at != () { f.archived_at } else if f.archived == true { at } else { () };
    m
}

fn map_place(f, at) {
    let m = common(f, at);
    m.name = f.name;
    m.description = f.description;
    m.address = f.address;
    m.latitude = num(f.latitude);
    m.longitude = num(f.longitude);
    m.radius_m = f.radius_in_meters;
    m.polygon = f.polygon;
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
            "contacts" => {
                // active ones changed since the last run, plus the (short) archived list whole
                let src = if after == () { t.f_contact.list() } else { t.f_contact.where("updated_after", after).list() };
                let archived = t.f_contact.where("archived", true).list();
                c.fetched = src.len() + archived.len();
                c = put_all(t.contact, t.errors, run_id, area, src.map(|f| map_contact(f, at)), c);
                for f in archived {
                    let m = map_contact(f, at);
                    let had = t.contact.get(key(f.id));
                    if had == () || had.archived_at == () { m.archived_at = at; }
                    c = put(t.contact, t.errors, run_id, area, f.id, m, c);
                }
            }
            "vehicle_assignments" => {
                let units = units_of(t.f_vehicle.list());
                let src = if after == () { t.f_vehicle_assignment.list() } else { t.f_vehicle_assignment.where("updated_after", after).list() };
                c.fetched = src.len();
                for f in src {
                    let missing = if t.vehicle.get(key(f.vehicle_id)) == () { `Vehicle ${f.vehicle_id} isn't imported yet; import vehicles first` }
                                  else if t.contact.get(key(f.contact_id)) == () { `Contact ${f.contact_id} isn't imported yet; import contacts first` }
                                  else { "" };
                    if missing != "" {
                        c.failed += 1;
                        t.errors.insert(#{ run: run_id, area: area, fleetio_id: f.id, created_at: now(), message: missing });
                        continue;
                    }
                    c = put(t.vehicle_assignment, t.errors, run_id, area, f.id, map_assignment(f, units, at), c);
                }
            }
            "vendors" => {
                let src = if after == () { t.f_vendor.list() } else { t.f_vendor.where("updated_after", after).list() };
                let archived = t.f_vendor.where("archived", true).list();
                c.fetched = src.len() + archived.len();
                c = put_all(t.vendor, t.errors, run_id, area, (src + archived).map(|f| map_vendor(f, at)), c);
            }
            "places" => {
                let src = if after == () { t.f_place.list() } else { t.f_place.where("updated_after", after).list() };
                c.fetched = src.len();
                c = put_all(t.place, t.errors, run_id, area, src.map(|f| map_place(f, at)), c);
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
            // chunk 02: the vehicle's assignments, and their operators when Fleeto lacks them
            let asg = t.f_vehicle_assignment.where("vehicle_id", fid).list();
            c.fetched += asg.len();
            for a in asg {
                if t.contact.get(key(a.contact_id)) == () {
                    let fc = t.f_contact.where("id", a.contact_id).first();
                    if fc != () { c = put(t.contact, t.errors, run_id, "contacts", fc.id, map_contact(fc, at), c); }
                }
                c = put(t.vehicle_assignment, t.errors, run_id, "vehicle_assignments", a.id, map_assignment(a, units, at), c);
            }
        }
    } catch (e) {
        message = e.to_string();
    }
    let status = finish(t.runs, run_id, c, message);
    #{ area: "pull_vehicle", run: run_id.to_string(), status: status, fetched: c.fetched,
       created: c.created, updated: c.updated, failed: c.failed, message: message }
}
