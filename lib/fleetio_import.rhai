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
//   vendor, place, f_vendor, f_place (03),
//   expense_type, expense_entry, fuel_entry, f_expense_type, f_expense_entry, f_fuel_entry (04),
//   issue_priority, issue, issue_assignee, issue_label, label, fault, comment, f_issue_priority,
//   f_issue, f_fault, f_comment (05)

fn areas() { ["vehicle_groups", "vehicle_statuses", "vehicle_types", "fuel_types", "vehicles", "meter_entries",
               "contacts", "vehicle_assignments", "vendors", "places",
               "expense_types", "expense_entries", "fuel_entries",
               "issue_priorities", "faults", "issues", "comments"] }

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
        "expense_types" => "Expense types",
        "expense_entries" => "Expense entries",
        "fuel_entries" => "Fuel entries",
        "issue_priorities" => "Issue priorities",
        "faults" => "Faults",
        "issues" => "Issues",
        "comments" => "Comments",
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
        "expense_types" => "expense_entry_types",
        "expense_entries" => "expense_entries",
        "fuel_entries" => "fuel_entries",
        "issue_priorities" => "issue_priorities",
        "faults" => "faults",
        "issues" => "issues",
        "comments" => "comments",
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

// chunk 04: fuel and expenses. Litres from Fleetio's litres or US/UK gallons; the total from
// cents, else volume × unit price; the price per litre from the two (unrounded, so the
// fuel_entry hook's "any two give the third" check always agrees).
fn map_fuel_entry(f, units, at) {
    let u = units[f.vehicle_id.to_string()];
    let unit = if u == () { "km" } else { u.primary };
    let m = common(f, at);
    m.vehicle = link("vehicle", f.vehicle_id);
    m.date = f.date;
    m.fuel_type = link("fuel_type", f.fuel_type_id);
    m.vendor = link("vendor", f.vendor_id);
    m.reference = f.reference;
    m.is_partial = f.partial == true;
    m.is_reset = f.reset == true;
    m.is_personal = f.personal == true;
    let l = num(f.liters);
    let us = num(f.us_gallons);
    let uk = num(f.uk_gallons);
    let litres = if l != () { l } else if us != () { us * 3.785411784 } else if uk != () { uk * 4.54609 } else { () };
    if litres != () { litres = (litres * 1000.0).round() / 1000.0; }
    let in_units = if us != () { us } else if uk != () { uk } else { l };
    let cents = num(f.total_amount_cents);
    let price = num(f.price_per_volume_unit);
    let total = if cents != () { cents / 100.0 } else if in_units != () && price != () { ((in_units * price) * 100.0).round() / 100.0 } else { () };
    m.volume = litres;
    m.total = total;
    m.price_per_litre = if total != () && litres != () && litres > 0.0 { total / litres } else { () };
    m.meter = meter(f.meter_value, unit);
    m.meter_void = f.meter_void == true;
    m
}

// The fuel entry's (or issue's) embedded meter entry, owned by it.
fn map_owned_reading(f, units, at, owner_col, owner_id) {
    let u = units[f.vehicle_id.to_string()];
    let unit = if u == () { "km" } else { u.primary };
    let m = #{ fleetio_id: f.meter_entry_id, fleetio_synced_at: at, source: "fleetio" };
    m.vehicle = link("vehicle", f.vehicle_id);
    m.date = date_only(if f.date != () { f.date } else { f.reported_at });
    m.value = meter(f.meter_value, unit);
    m.is_secondary = false;
    m["void"] = f.meter_void == true;
    m[owner_col] = owner_id;
    m
}

fn map_expense_entry(f, at) {
    let m = common(f, at);
    m.vehicle = link("vehicle", f.vehicle_id);
    m.expense_type = link("expense_type", f.expense_entry_type_id);
    m.vendor = link("vendor", f.vendor_id);
    let cents = num(f.total_amount_cents);
    m.amount = if cents == () { () } else { cents / 100.0 };
    m.date = date_only(f.occurred_at);
    m.notes = f.notes;
    m
}

// chunk 05: issues, faults, comments
fn map_fault(f, at) {
    let m = common(f, at);
    m.vehicle = link("vehicle", f.vehicle_id);
    m.code = f.code;
    m.name = f.name;
    m.description = f.description;
    m.is_critical = false;
    m.status = if f.status == () { "open" } else { f.status };
    m.occurrences = f.count;
    m.first_occurred_at = f.created_at;
    m.last_occurred_at = f.last_occurred_at;
    m.external_id = f.external_id;
    m.provider = f.source;
    m
}

fn map_issue(f, units, at, default_priority) {
    let u = units[f.vehicle_id.to_string()];
    let unit = if u == () { "km" } else { u.primary };
    let m = common(f, at);
    let digits = f.number.to_string();
    digits.replace("#", "");
    m.number = parse_int(digits);
    m.vehicle = link("vehicle", f.vehicle_id);
    m.priority = default_priority;
    m.summary = if f.summary == () || f.summary == "" { f.name } else { f.summary };
    m.description = f.description;
    let state = if f.state == () { "open" } else { f.state.to_string() };
    state.make_lower();
    m.status = state;
    let s = m.summary.to_string();
    m.origin = if f.fault_id != () || s.starts_with("[Fault]") { "fault" }
               else if s.starts_with("[Recall]") { "recall" }
               else if f.submitted_inspection_form_id != () { "inspection" } else { "manual" };
    m.reported_at = f.reported_at;
    m.reported_by = link("contact", f.reported_by_id);
    m.meter = meter(f.meter_value, unit);
    m.due_date = date_only(f.due_date);
    m.due_meter = meter(f.due_meter_value, unit);
    m.resolved_at = f.resolved_at;
    m.closed_at = f.closed_at;
    m
}

// Fleetio commentable type -> Fleeto's comment column (later chunks add theirs).
fn comment_parent(kind) {
    switch kind {
        "Issue" => "issue",
        "Vehicle" => "vehicle",
        "FuelEntry" => "fuel_entry",
        "ChargingEntry" => "charging_entry",
        "ExpenseEntry" => "expense_entry",
        "Contact" => "contact",
        "Vendor" => "vendor",
        _ => ()
    }
}

fn map_comment(f, at) {
    let col = comment_parent(f.commentable_type);
    let m = common(f, at);
    m.kind = "comment";
    m.body = if f.comment != () && f.comment != "" { f.comment } else { f.html_content };
    m.title = if f.title == "" { () } else { f.title };
    m.author = link("contact", f.author_id);
    m[col] = link(col, f.commentable_id);
    m
}

// Links the issue to its assignees and labels (adding the missing ones) and its fault.
fn link_issue(t, run_id, f, issue_id, c) {
    for cid in (if f.assignee_ids == () { "" } else { f.assignee_ids }).split(",") {
        if cid == "" { continue; }
        let contact = link("contact", cid);
        if t.contact.get(key(cid)) == () { continue; }
        if t.issue_assignee.where("issue", issue_id).where("contact", contact).count() == 0 {
            t.issue_assignee.insert(#{ issue: issue_id, contact: contact });
        }
    }
    for pair in (if f.label_list == () { "" } else { f.label_list }).split("|") {
        if pair == "" { continue; }
        let i = pair.index_of(":");
        let lid = pair.sub_string(0, i);
        let name = pair.sub_string(i + 1);
        c = put(t.label, t.errors, run_id, "issues", parse_int(lid), #{ fleetio_id: parse_int(lid), fleetio_synced_at: now(), source: "fleetio", name: name }, c);
        let label = link("label", lid);
        if t.issue_label.where("issue", issue_id).where("label", label).count() == 0 {
            t.issue_label.insert(#{ issue: issue_id, label: label });
        }
    }
    if f.fault_id != () && t.fault.get(key(f.fault_id)) != () {
        t.fault.patch(key(f.fault_id), #{ issue: issue_id });
    }
    c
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
            // ---------- chunk 04 ----------
            "expense_types" => {
                let src = t.f_expense_type.list();
                c.fetched = src.len();
                c = put_all(t.expense_type, t.errors, run_id, area, src.map(|f| map_named(f, at)), c);
            }
            "expense_entries" => {
                let src = if after == () { t.f_expense_entry.list() } else { t.f_expense_entry.where("updated_after", after).list() };
                c.fetched = src.len();
                c = import_expenses(t, run_id, area, src, at, c);
            }
            "fuel_entries" => {
                let units = units_of(t.f_vehicle.list());
                let src = if after == () { t.f_fuel_entry.list() } else { t.f_fuel_entry.where("updated_after", after).list() };
                c.fetched = src.len();
                c = import_fuel(t, run_id, area, src, units, at, c);
            }
            // ---------- chunk 05 ----------
            "issue_priorities" => {
                // Fleetio's rows replace the seeded ones of the same name (their colour stays)
                let src = t.f_issue_priority.list();
                c.fetched = src.len();
                for f in src {
                    let mine = t.issue_priority.where("name", f.name).first();
                    let k = if mine == () { key(f.id) } else { bare(mine.id) };
                    let row = #{ fleetio_id: f.id, fleetio_synced_at: at, name: f.name, description: f.description,
                                 position: f.position, is_default: f["default"] == true };
                    try {
                        if mine == () { t.issue_priority.upsert(k, compact(row)); c.created += 1; }
                        else { t.issue_priority.patch(mine.id, compact(row)); c.updated += 1; }
                    } catch (e) {
                        c.failed += 1;
                        t.errors.insert(#{ run: run_id, area: area, fleetio_id: f.id, message: e.to_string(), created_at: now() });
                    }
                }
            }
            "faults" => {
                let src = if after == () { t.f_fault.list() } else { t.f_fault.where("updated_after", after).list() };
                c.fetched = src.len();
                c = put_all(t.fault, t.errors, run_id, area, src.map(|f| map_fault(f, at)), c);
            }
            "issues" => {
                let units = units_of(t.f_vehicle.list());
                let src = if after == () { t.f_issue.list() } else { t.f_issue.where("updated_after", after).list() };
                c.fetched = src.len();
                c = import_issues(t, run_id, area, src, units, at, c);
            }
            "comments" => {
                let src = if after == () { t.f_comment.list() } else { t.f_comment.where("updated_after", after).list() };
                c.fetched = src.len();
                let kept = #{};
                for f in src {
                    let col = comment_parent(f.commentable_type);
                    if col == () {
                        kept[f.commentable_type] = (kept[f.commentable_type] ?? 0) + 1;
                        continue;
                    }
                    c = put(t.comment, t.errors, run_id, area, f.id, map_comment(f, at), c);
                }
                for k in kept.keys() { message += `${kept[k]} comments on ${k} kept for a later chunk. `; }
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

fn bare(id) {
    let s = id.to_string();
    let i = s.index_of(":");
    if i < 0 { s } else { s.sub_string(i + 1) }
}

fn import_expenses(t, run_id, area, src, at, c) {
    for f in src {
        if t.vehicle.get(key(f.vehicle_id)) == () {
            c.failed += 1;
            t.errors.insert(#{ run: run_id, area: area, fleetio_id: f.id, created_at: now(),
                message: `Vehicle ${f.vehicle_id} isn't imported yet; import vehicles first` });
            continue;
        }
        c = put(t.expense_entry, t.errors, run_id, area, f.id, map_expense_entry(f, at), c);
    }
    c
}

// Fuel entries with their meter readings; then each touched vehicle's economy is recomputed.
fn import_fuel(t, run_id, area, src, units, at, c) {
    import "fuel" as fl;
    let touched = #{};
    for f in src {
        if t.vehicle.get(key(f.vehicle_id)) == () {
            c.failed += 1;
            t.errors.insert(#{ run: run_id, area: area, fleetio_id: f.id, created_at: now(),
                message: `Vehicle ${f.vehicle_id} isn't imported yet; import vehicles first` });
            continue;
        }
        let before = c.failed;
        c = put(t.fuel_entry, t.errors, run_id, area, f.id, map_fuel_entry(f, units, at), c);
        if c.failed == before && f.meter_entry_id != () {
            try { t.meter_entry.upsert(key(f.meter_entry_id), compact(map_owned_reading(f, units, at, "fuel_entry", link("fuel_entry", f.id)))); }
            catch (e) { t.errors.insert(#{ run: run_id, area: area, fleetio_id: f.id, created_at: now(), message: `Meter reading: ${e}` }); }
        }
        touched[f.vehicle_id.to_string()] = true;
    }
    for vid in touched.keys() {
        let v = t.vehicle.get(key(vid));
        if v != () { fl::recalc_vehicle(t.fuel_entry, v.id, v.meter_unit, false); }
    }
    c
}

fn import_issues(t, run_id, area, src, units, at, c) {
    let d = t.issue_priority.where("is_default", true).first();
    let default_priority = if d == () { () } else { d.id };
    for f in src {
        if t.vehicle.get(key(f.vehicle_id)) == () {
            c.failed += 1;
            t.errors.insert(#{ run: run_id, area: area, fleetio_id: f.id, created_at: now(),
                message: `Vehicle ${f.vehicle_id} isn't imported yet; import vehicles first` });
            continue;
        }
        let had = t.issue.get(key(f.id));
        let m = map_issue(f, units, at, if had != () && had.priority != () { had.priority } else { default_priority });
        if t.contact.get(key(f.reported_by_id)) == () { m.reported_by = (); }
        let before = c.failed;
        c = put(t.issue, t.errors, run_id, area, f.id, m, c);
        if c.failed > before { continue; }
        let issue_id = link("issue", f.id);
        if f.meter_entry_id != () && num(f.meter_value) != () {
            try { t.meter_entry.upsert(key(f.meter_entry_id), compact(map_owned_reading(f, units, at, "issue", issue_id))); }
            catch (e) { t.errors.insert(#{ run: run_id, area: area, fleetio_id: f.id, created_at: now(), message: `Meter reading: ${e}` }); }
        }
        c = link_issue(t, run_id, f, issue_id, c);
    }
    c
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
            // chunks 04/05: the vehicle's fuel entries, expenses and issues
            let fuel = t.f_fuel_entry.where("vehicle_id", fid).list();
            let exp = t.f_expense_entry.where("vehicle_id", fid).list();
            let iss = t.f_issue.where("vehicle_id", fid).list();
            c.fetched += fuel.len() + exp.len() + iss.len();
            c = import_fuel(t, run_id, "fuel_entries", fuel, units, at, c);
            c = import_expenses(t, run_id, "expense_entries", exp, at, c);
            c = import_issues(t, run_id, "issues", iss, units, at, c);
        }
    } catch (e) {
        message = e.to_string();
    }
    let status = finish(t.runs, run_id, c, message);
    #{ area: "pull_vehicle", run: run_id.to_string(), status: status, fetched: c.fetched,
       created: c.created, updated: c.updated, failed: c.failed, message: message }
}
