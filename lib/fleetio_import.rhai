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
//   f_issue, f_fault, f_comment (05),
//   service_task, service_task_category, vmrs_code, work_order_status, work_order,
//   work_order_line, work_order_item, work_order_issue, service_entry, service_entry_line,
//   service_entry_issue, service_reminder, f_service_task, f_vmrs_reason, f_work_order_status,
//   f_work_order, f_service_entry, f_service_reminder (06, 07)

fn areas() { ["vehicle_groups", "vehicle_statuses", "vehicle_types", "fuel_types", "vehicles", "meter_entries",
               "contacts", "vehicle_assignments", "vendors", "places",
               "expense_types", "expense_entries", "fuel_entries",
               "issue_priorities", "faults", "issues",
               "vmrs_codes", "service_tasks", "work_order_statuses", "service_reminders",
               "part_settings", "parts", "work_orders", "service_entries", "inventory", "purchase_orders",
               "renewal_types", "renewals", "inspections", "inspection_schedules",
               "comments", "attachments"] }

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
        "vmrs_codes" => "VMRS codes",
        "service_tasks" => "Service tasks",
        "work_order_statuses" => "Work order statuses",
        "service_reminders" => "Service reminders",
        "work_orders" => "Work orders",
        "service_entries" => "Service entries",
        "renewal_types" => "Renewal types",
        "renewals" => "Renewals",
        "inspections" => "Inspections",
        "inspection_schedules" => "Inspection schedules",
        "part_settings" => "Part settings",
        "parts" => "Parts",
        "inventory" => "Inventory history",
        "purchase_orders" => "Purchase orders",
        "attachments" => "Documents and photos",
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
        "vmrs_codes" => "vmrs_reason_for_repairs",
        "service_tasks" => "service_tasks",
        "work_order_statuses" => "work_order_statuses",
        "service_reminders" => "service_reminders",
        "work_orders" => "work_orders",
        "service_entries" => "service_entries",
        // chunks 08/09: two Fleetio lists count as one area ("+" joins them)
        "renewal_types" => "vehicle_renewal_types+contact_renewal_types",
        "renewals" => "vehicle_renewal_reminders+contact_renewal_reminders",
        "inspections" => "submitted_inspection_forms",
        "inspection_schedules" => "inspection_schedules",
        // chunks 10/11
        "part_settings" => "part_categories+part_manufacturers+part_locations",
        "parts" => "parts",
        "inventory" => "inventory_journal_entries",
        "purchase_orders" => "purchase_orders",
        "attachments" => "images+documents",
        _ => ()
    }
}

// The Fleeto tables an area imports into (chunk 12's cut-over check and import health report);
// the first is the area's main table.
fn area_tables(area) {
    switch area {
        "vehicle_groups" => ["vehicle_group"],
        "vehicle_statuses" => ["vehicle_status"],
        "vehicle_types" => ["vehicle_type"],
        "fuel_types" => ["fuel_type"],
        "vehicles" => ["vehicle"],
        "meter_entries" => ["meter_entry"],
        "contacts" => ["contact"],
        "vehicle_assignments" => ["vehicle_assignment"],
        "vendors" => ["vendor"],
        "places" => ["place"],
        "expense_types" => ["expense_type"],
        "expense_entries" => ["expense_entry"],
        "fuel_entries" => ["fuel_entry"],
        "issue_priorities" => ["issue_priority"],
        "faults" => ["fault"],
        "issues" => ["issue"],
        "comments" => ["comment"],
        "vmrs_codes" => ["vmrs_code"],
        "service_tasks" => ["service_task"],
        "work_order_statuses" => ["work_order_status"],
        "service_reminders" => ["service_reminder"],
        "work_orders" => ["work_order"],
        "service_entries" => ["service_entry"],
        "renewal_types" => ["renewal_type"],
        "renewals" => ["renewal"],
        "inspections" => ["inspection"],
        "inspection_schedules" => ["inspection_schedule"],
        "part_settings" => ["part_category", "part_manufacturer", "part_location", "inventory_reason"],
        "parts" => ["part"],
        "inventory" => ["inventory_entry"],
        "purchase_orders" => ["purchase_order"],
        "attachments" => ["attachment"],
        _ => []
    }
}

fn area_table(area) { let t = area_tables(area); if t.len() == 0 { () } else { t[0] } }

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
    // chunk 09: an issue a failed inspection item opened points at its inspection (linked to
    // the answer when the inspection is imported, lib: import_inspections)
    m.inspection = link("inspection", f.submitted_inspection_form_id);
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
        "WorkOrder" => "work_order",
        "ServiceEntry" => "service_entry",
        "ServiceReminder" => "service_reminder",
        "SubmittedInspectionForm" => "inspection",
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

// `full`: a full re-import (every record read again), which the cut-over check relies on.
fn begin(runs, area, scope, full) {
    runs.insert(#{ area: area, scope: scope, full: full == true, started_at: now(), status: "running",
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

// True when the stored row already holds every value of the mapped row (the sync stamp aside).
// A re-pull then skips the write: each write wakes every open list of the table, and a re-pull
// that rewrote 100 unchanged meter readings re-listed them 118 times a minute (NOTES.md).
fn unchanged(old, row) {
    if old == () { return false; }
    for k in row.keys() {
        // stamps: the sync time, and created/updated, which the tables' hooks may set themselves
        if k == "fleetio_synced_at" || k == "updated_at" || k == "created_at" { continue; }
        let a = old[k];
        let b = row[k];
        if a == b { continue; }
        // record links read back as "table:key" text; instants as text ending in Z, not +00:00
        if a != () && b != () && utc_text(a) == utc_text(b) { continue; }
        return false;
    }
    true
}

// Writes a mapped row only when it differs from the stored one (see `unchanged`).
fn upsert_if_changed(dst, k, m) {
    if !unchanged(dst.get(k), m) { dst.upsert(k, m); }
}

fn utc_text(v) {
    let s = v.to_string();
    if s.ends_with("+00:00") { s = s.sub_string(0, s.len() - 6) + "Z"; }
    s
}

// Upserts one mapped row by its `f<id>` key; counts it, or writes an import_error.
fn put(dst, errors, run_id, area, fid, row, c) {
    try {
        let k = key(fid);
        let old = dst.get(k);
        let existed = old != ();
        let m = compact(row);
        if !unchanged(old, m) { dst.upsert(k, m); }
        if existed { c.updated += 1; } else { c.created += 1; }
    } catch (e) {
        c.failed += 1;
        errors.insert(#{ run: run_id, area: area, fleetio_id: fid, message: e.to_string(), created_at: now() });
    }
    c
}

// Upserts one row under a key of its own (vmrs codes "fr<id>", fill-in items "fl<id>").
fn put_keyed(dst, errors, run_id, area, fid, k, row, c) {
    try {
        let old = dst.get(k);
        let existed = old != ();
        let m = compact(row);
        if !unchanged(old, m) { dst.upsert(k, m); }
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
    let run_id = begin(t.runs, area, "all", full);
    let c = counts();
    let message = "";
    // a note that isn't a failure ("not available on this Fleetio plan")
    let info = "";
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
                        if mine == () { upsert_if_changed(t.issue_priority, k, compact(row)); c.created += 1; }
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
                    // a remark on an inspection answer is imported with the answer (chunk 09)
                    if f.commentable_type == "SubmittedInspectionItem" { continue; }
                    let col = comment_parent(f.commentable_type);
                    if col == () {
                        kept[f.commentable_type] = (kept[f.commentable_type] ?? 0) + 1;
                        continue;
                    }
                    c = put(t.comment, t.errors, run_id, area, f.id, map_comment(f, at), c);
                }
                for k in kept.keys() { message += `${kept[k]} comments on ${k} kept for a later chunk. `; }
            }
            // ---------- chunks 06 / 07 ----------
            "vmrs_codes" => {
                let src = t.f_vmrs_reason.list();
                c.fetched = src.len();
                for f in src {
                    c = put_keyed(t.vmrs_code, t.errors, run_id, area, f.id, `fr${f.id}`,
                        #{ fleetio_id: f.id, fleetio_synced_at: at, source: "fleetio", kind: "reason",
                           code: f.code, name: f.name, repair_type: f.repair_type }, c);
                }
            }
            "service_tasks" => {
                let src = if after == () { t.f_service_task.list() } else { t.f_service_task.where("updated_after", after).list() };
                c.fetched = src.len();
                let merged = 0;
                for f in src {
                    if f.merged_service_task_id != () { merged += 1; continue; }
                    if f.category_id != () {
                        try {
                            upsert_if_changed(t.service_task_category, key(f.category_id), compact(#{ name: f.category_name,
                                parent: if f.category_parent_id == () || t.service_task_category.get(key(f.category_parent_id)) == () { () } else { link("service_task_category", f.category_parent_id) },
                                fleetio_id: f.category_id, fleetio_synced_at: at, source: "fleetio" }));
                        } catch (e) { }
                    }
                    let m = common(f, at);
                    m.name = f.name;
                    m.description = f.description;
                    m.category = link("service_task_category", f.category_id);
                    m.is_standard = f.standard == true;
                    m.archived_at = f.archived_at;
                    if f.vmrs_reason_id != () && t.vmrs_code.get(`fr${f.vmrs_reason_id}`) != () { m.vmrs_reason = `vmrs_code:fr${f.vmrs_reason_id}`; }
                    if f.vmrs_system_id != () && t.vmrs_code.get(`fs${f.vmrs_system_id}`) != () { m.vmrs_system = `vmrs_code:fs${f.vmrs_system_id}`; }
                    c = put(t.service_task, t.errors, run_id, area, f.id, m, c);
                }
                if merged > 0 { message = `${merged} merged tasks skipped`; }
            }
            "work_order_statuses" => {
                // Fleetio's rows replace the seeded ones of the same name (their keys stay)
                let src = t.f_work_order_status.list();
                c.fetched = src.len();
                let colours = ["teal", "orange", "olive", "grey", "blue", "yellow", "red", "green", "purple"];
                for f in src {
                    let mine = t.work_order_status.where("name", f.name).first();
                    let row = #{ fleetio_id: f.id, fleetio_synced_at: at, name: f.name, description: f.description,
                                 color: if colours.contains(f.color) { f.color } else { "grey" }, position: f.position,
                                 is_default: f["default"] == true, is_completed: f.completed == true };
                    try {
                        if mine == () { upsert_if_changed(t.work_order_status, key(f.id), compact(row)); c.created += 1; }
                        else { t.work_order_status.patch(mine.id, compact(row)); c.updated += 1; }
                    } catch (e) {
                        c.failed += 1;
                        t.errors.insert(#{ run: run_id, area: area, fleetio_id: f.id, message: e.to_string(), created_at: now() });
                    }
                }
            }
            "service_reminders" => {
                let units = units_of(t.f_vehicle.list());
                let src = if after == () { t.f_service_reminder.list() } else { t.f_service_reminder.where("updated_after", after).list() };
                c.fetched = src.len();
                let r = import_reminders(t, run_id, area, src, units, at, c);
                c = r.c;
                message = r.message;
            }
            "work_orders" => {
                let units = units_of(t.f_vehicle.list());
                let src = if after == () { t.f_work_order.list() } else { t.f_work_order.where("updated_after", after).list() };
                c.fetched = src.len();
                c = import_work_orders(t, run_id, area, src, units, at, c);
            }
            "service_entries" => {
                let units = units_of(t.f_vehicle.list());
                let src = if after == () { t.f_service_entry.list() } else { t.f_service_entry.where("updated_after", after).list() };
                c.fetched = src.len();
                c = import_service_entries(t, run_id, area, src, units, at, c);
            }
            // ---------- chunks 08 / 09 ----------
            "renewal_types" => {
                let r = import_renewal_types(t, run_id, area, at, c);
                c = r.c;
                message = r.message;
            }
            "renewals" => {
                let vs = if after == () { t.f_vehicle_renewal.list() } else { t.f_vehicle_renewal.where("updated_after", after).list() };
                let cs = if after == () { t.f_contact_renewal.list() } else { t.f_contact_renewal.where("updated_after", after).list() };
                c.fetched = vs.len() + cs.len();
                c = import_renewals(t, run_id, area, vs, cs, at, c);
            }
            "inspections" => {
                let units = units_of(t.f_vehicle.list());
                let src = if after == () { t.f_submitted_inspection.list() } else { t.f_submitted_inspection.where("updated_after", after).list() };
                c.fetched = src.len();
                c = import_inspections(t, run_id, area, src, units, at, c);
            }
            "inspection_schedules" => {
                let src = if after == () { t.f_inspection_schedule.list() } else { t.f_inspection_schedule.where("updated_after", after).list() };
                c.fetched = src.len();
                let r = import_inspection_schedules(t, run_id, area, src, at, c);
                c = r.c;
                message = r.message;
            }
            // ---------- chunks 10 / 11 ----------
            "part_settings" => {
                c = import_part_settings(t, run_id, area, at, c);
            }
            "parts" => {
                if t.part_location.list().len() == 0 { c = import_part_settings(t, run_id, "part_settings", at, c); }
                let src = if after == () { t.f_part.list() } else { t.f_part.where("updated_after", after).list() };
                c.fetched += src.len();
                c = import_parts(t, run_id, area, src, at, c);
                opening_balances(t, at);
            }
            "inventory" => {
                let src = if after == () { t.f_inventory_entry.list() } else { t.f_inventory_entry.where("updated_after", after).list() };
                c.fetched = src.len();
                c = import_inventory(t, run_id, area, src, at, c);
                opening_balances(t, at);
            }
            "purchase_orders" => {
                let src = [];
                let refused = false;
                try {
                    src = if after == () { t.f_purchase_order.list() } else { t.f_purchase_order.where("updated_after", after).list() };
                } catch (e) {
                    if e.to_string().contains("HTTP 403") { refused = true; } else { throw e; }
                }
                if refused { info = "Purchase orders are not available on this Fleetio plan"; }
                c.fetched = src.len();
                c = import_purchase_orders(t, run_id, area, src, at, c);
            }
            "attachments" => {
                let imgs = if after == () { t.f_file.where("kind", "image").list() } else { t.f_file.where("kind", "image").where("updated_after", after).list() };
                let docs = if after == () { t.f_file.where("kind", "document").list() } else { t.f_file.where("kind", "document").where("updated_after", after).list() };
                c.fetched = imgs.len() + docs.len();
                c = import_attachments(t, run_id, area, imgs + docs, at, c);
            }
            _ => { message = `Unknown import area ${area}`; }
        }
    } catch (e) {
        message = e.to_string();
    }
    let status = finish(t.runs, run_id, c, message);
    if info != "" && message == "" { t.runs.patch(run_id, #{ message: info }); message = info; }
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
            try { upsert_if_changed(t.meter_entry, key(f.meter_entry_id), compact(map_owned_reading(f, units, at, "fuel_entry", link("fuel_entry", f.id)))); }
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
            try { upsert_if_changed(t.meter_entry, key(f.meter_entry_id), compact(map_owned_reading(f, units, at, "issue", issue_id))); }
            catch (e) { t.errors.insert(#{ run: run_id, area: area, fleetio_id: f.id, created_at: now(), message: `Meter reading: ${e}` }); }
        }
        c = link_issue(t, run_id, f, issue_id, c);
    }
    c
}

// ---------- chunks 06 / 07: service ----------

fn repair_priority(code) {
    switch code { "1" => "scheduled", "2" => "non_scheduled", "3" => "emergency", _ => () }
}

// Fleetio's discount, two taxes and warranty credits folded into one discount and one tax:
// tax 2 makes the tax a fixed tax 1 + tax 2; credits make the discount a fixed discount + credits.
fn money_of(f) {
    let m = #{};
    let credits = num(f.warranty_credits) ?? 0.0;
    if f.discount_type == "fixed" || credits != 0.0 {
        m.discount_type = "fixed";
        m.discount_value = (num(f.discount) ?? 0.0) + credits;
    } else {
        m.discount_type = "percent";
        m.discount_value = num(f.discount_percentage) ?? 0.0;
    }
    // service entries' fees and markups ride on the tax line too (fixed), so the total matches
    let tax2 = (num(f.tax_2) ?? 0.0) + (num(f.fees) ?? 0.0) + (num(f.parts_markup) ?? 0.0) + (num(f.labor_markup) ?? 0.0);
    if f.tax_1_type == "fixed" || tax2 != 0.0 {
        m.tax_type = "fixed";
        m.tax_value = (num(f.tax_1) ?? 0.0) + tax2;
    } else {
        m.tax_type = "percent";
        m.tax_value = num(f.tax_1_percentage) ?? 0.0;
    }
    m
}

// The VMRS system code of an embedded line (the deepest level given) as vmrs_code:fs<id>,
// created on first sight; and the reason for repair as vmrs_code:fr<id>.
fn vmrs_links(t, l, at) {
    let out = #{ system: (), reason: () };
    let deepest = ();
    for k in ["vmrs_component", "vmrs_assembly", "vmrs_system", "vmrs_system_group"] {
        if deepest == () && type_of(l[k]) == "map" { deepest = l[k]; }
    }
    if deepest != () {
        let codes = [deepest.system_group_code, deepest.system_code, deepest.assembly_code, deepest.component_code];
        while codes.len() > 1 && (codes[codes.len() - 1] == () || codes[codes.len() - 1] == "000") { codes.pop(); }
        let names = [];
        for n in [deepest.system_group_name, deepest.system_name, deepest.assembly_name, deepest.component_name] {
            if n != () && n != "" { names.push(n); }
        }
        let k = `fs${deepest.id}`;
        try {
            if t.vmrs_code.get(k) == () {
                upsert_if_changed(t.vmrs_code, k, #{ kind: "system", code: codes.reduce(|a, x| if a == () { x } else { a + "-" + x }),
                    name: names.reduce(|a, x| if a == () { x } else { a + " › " + x }) ?? "VMRS",
                    fleetio_id: deepest.id, fleetio_synced_at: at, source: "fleetio" });
            }
            out.system = `vmrs_code:${k}`;
        } catch (e) { }
    }
    let r = l.vmrs_reason_for_repair;
    if type_of(r) == "map" {
        let k = `fr${r.id}`;
        try {
            if t.vmrs_code.get(k) == () {
                upsert_if_changed(t.vmrs_code, k, compact(#{ kind: "reason", code: r.code, name: r.name, repair_type: r.repair_type,
                    fleetio_id: r.id, fleetio_synced_at: at, source: "fleetio" }));
            }
            out.reason = `vmrs_code:${k}`;
        } catch (e) { }
    }
    out
}

fn err_row(t, run_id, area, fid, msg) {
    t.errors.insert(#{ run: run_id, area: area, fleetio_id: fid, created_at: now(), message: msg });
}

fn cents(x) { (x * 100.0).round() / 100.0 }

// Our total with the formula of lib/service.rhai; a difference from Fleetio's total over a cent
// is written to import_error (the row is kept).
fn check_total(t, run_id, area, fid, labor, parts, money, fleetio_total) {
    import "service" as sv;
    let tot = sv::totals(labor, parts, money.discount_type, money.discount_value, money.tax_type, money.tax_value);
    let theirs = num(fleetio_total);
    // Fleetio's sample totals round each line on its own, so a few cents apart is not reported
    if theirs != () && (tot.total - theirs).abs() > 0.05 {
        err_row(t, run_id, area, fid, `Totals differ: Fleetio ${theirs}, Fleeto ${tot.total}`);
    }
}

fn import_reminders(t, run_id, area, src, units, at, c) {
    import "reminder" as rm;
    let secondary = 0;
    for f in src {
        if t.vehicle.get(key(f.vehicle_id)) == () { c.failed += 1; err_row(t, run_id, area, f.id, `Vehicle ${f.vehicle_id} isn't imported yet; import vehicles first`); continue; }
        if t.service_task.get(key(f.service_task_id)) == () { c.failed += 1; err_row(t, run_id, area, f.id, `Service task ${f.service_task_id} isn't imported yet; import service tasks first`); continue; }
        let u = units[f.vehicle_id.to_string()];
        let unit = if u == () { "km" } else { u.primary };
        let m = common(f, at);
        m.vehicle = link("vehicle", f.vehicle_id);
        m.service_task = link("service_task", f.service_task_id);
        m.active = f.active != false;
        m.notify = true;
        let ti = f.time_interval;
        if ti != () && ti > 0 {
            m.time_interval = ti;
            m.time_unit = f.time_frequency ?? "months";
            m.time_due_soon = f.due_soon_time_threshold_interval;
            m.time_due_soon_unit = f.due_soon_time_threshold_frequency ?? "weeks";
        }
        let mi = meter(f.meter_interval, unit);
        if mi != () && mi > 0.0 {
            m.meter_interval = mi;
            m.meter_due_soon = meter(f.due_soon_meter_threshold, unit);
        }
        // the base taken back from Fleetio's own due points, so ours match
        if f.next_due_at != () {
            if m.time_interval != () { m.base_date = rm::add(date_only(f.next_due_at), -m.time_interval, m.time_unit); }
            else { m.next_due_date_override = date_only(f.next_due_at); }
        }
        if m.base_date == () { m.base_date = date_only(f.created_at); }
        let nm = meter(f.next_due_meter_value, unit);
        if nm != () {
            if m.meter_interval != () { m.base_meter = nm - m.meter_interval; } else { m.next_due_meter_override = nm; }
        }
        if f.snooze_until != () { m.snooze_until = f.snooze_until; }
        m.last_service_entry = link("service_entry", f.latest_occurrence_id);
        if f.secondary_meter == true { secondary += 1; }
        c = put(t.service_reminder, t.errors, run_id, area, f.id, m, c);
    }
    #{ c: c, message: if secondary > 0 { `${secondary} reminders kept their primary schedule only (no secondary meter)` } else { "" } }
}

fn import_work_orders(t, run_id, area, src, units, at, c) {
    let statuses = #{};
    let default_status = ();
    for s in t.work_order_status.list() {
        if s.fleetio_id != () { statuses[s.fleetio_id.to_string()] = s.id; }
        if s.is_default == true { default_status = s.id; }
    }
    for f in src {
        if t.vehicle.get(key(f.vehicle_id)) == () { c.failed += 1; err_row(t, run_id, area, f.id, `Vehicle ${f.vehicle_id} isn't imported yet; import vehicles first`); continue; }
        let u = units[f.vehicle_id.to_string()];
        let unit = if u == () { "km" } else { u.primary };
        let m = common(f, at);
        let digits = f.number.to_string();
        digits.replace("#", "");
        m.number = parse_int(digits);
        m.vehicle = link("vehicle", f.vehicle_id);
        m.status = statuses[f.work_order_status_id.to_string()] ?? default_status;
        m.repair_priority = repair_priority(f.priority_code);
        m.issued_at = f.issued_at ?? f.created_at;
        if f.issued_by_id != () && t.contact.get(key(f.issued_by_id)) != () { m.issued_by = link("contact", f.issued_by_id); }
        if f.contact_id != () && t.contact.get(key(f.contact_id)) != () { m.assigned_to = link("contact", f.contact_id); }
        if f.vendor_id != () && t.vendor.get(key(f.vendor_id)) != () { m.vendor = link("vendor", f.vendor_id); }
        m.scheduled_start_at = f.scheduled_at;
        m.started_at = f.started_at;
        m.expected_completion_at = f.expected_completed_at;
        m.completed_at = f.completed_at;
        m.invoice_number = f.invoice_number;
        m.po_number = f.purchase_order_number;
        m.description = f.description;
        let money = money_of(f);
        m += money;
        m.start_meter = if f.start_meter_id != () { meter(f.start_meter_value, unit) } else { () };
        let end = if f.end_meter_id != () { meter(f.end_meter_value, unit) } else { () };
        m.completion_meter = if end != () { end } else if f.completed_at != () { m.start_meter } else { () };
        let before = c.failed;
        c = put(t.work_order, t.errors, run_id, area, f.id, m, c);
        if c.failed > before { continue; }
        let wid = link("work_order", f.id);
        if f.start_meter_id != () && m.start_meter != () {
            try {
                upsert_if_changed(t.meter_entry, key(f.start_meter_id), compact(#{ vehicle: m.vehicle, date: date_only(f.start_meter_date ?? f.started_at ?? f.issued_at),
                    value: m.start_meter, is_secondary: false, "void": f.start_meter_void == true, work_order: wid,
                    note: `Work order #${m.number}`, fleetio_id: f.start_meter_id, fleetio_synced_at: at, source: "fleetio" }));
            } catch (e) { err_row(t, run_id, area, f.id, `Meter reading: ${e}`); }
        }
        // lines and their labour and part items; amounts Fleetio typed on a line without items
        // become one fill-in item, so the line adds up
        let labor_total = 0.0;
        let parts_total = 0.0;
        let pos = 0;
        for l in parse_json(f.lines_json ?? "{\"items\":[]}").items {
            if l.item_type != "ServiceTask" { continue; }
            if t.service_task.get(key(l.item_id)) == () { c.failed += 1; err_row(t, run_id, area, f.id, `Service task ${l.item_id} (${l.item_name}) isn't imported; import service tasks first`); continue; }
            let v = vmrs_links(t, l, at);
            let lid = link("work_order_line", l.id);
            try {
                upsert_if_changed(t.work_order_line, key(l.id), compact(#{ work_order: wid, service_task: link("service_task", l.item_id),
                    description: if l.description == "" { () } else { l.description }, position: l.position ?? pos,
                    vmrs_system: v.system, vmrs_reason: v.reason, fleetio_id: l.id, fleetio_synced_at: at, source: "fleetio" }));
            } catch (e) { c.failed += 1; err_row(t, run_id, area, f.id, `Line ${l.id}: ${e}`); continue; }
            pos += 1;
            let lab = 0.0;
            let par = 0.0;
            for s in l.work_order_sub_line_items ?? [] {
                let q = num(s.quantity) ?? 0.0;
                let uc = num(s.unit_cost) ?? 0.0;
                let row = #{ work_order: wid, line: lid, quantity: q, unit_cost: uc, amount: q * uc,
                             fleetio_id: s.id, fleetio_synced_at: at, source: "fleetio" };
                if s.item_type == "Contact" {
                    row.kind = "labor";
                    if t.contact.get(key(s.item_id)) != () { row.contact = link("contact", s.item_id); }
                    else { row.description = s.item_name; }
                    lab += row.amount;
                } else {
                    row.kind = "part";
                    row.description = if s.item_name != () && s.item_name != "" { s.item_name } else { s.description };
                    par += row.amount;
                    // chunk 10: the catalogue part and the stock row it comes from (in our units;
                    // the amount stays Fleetio's); taken out once the work order is completed
                    if s.item_type == "Part" && t.contains("part") && t.part.get(key(s.item_id)) != () {
                        let p = t.part.get(key(s.item_id));
                        let factor = p.fleetio_unit_factor ?? 1.0;
                        row.part = p.id;
                        row.quantity = (q * factor * 1000.0).round() / 1000.0;
                        row.unit_cost = uc / factor;
                        let st = stock_by_detail(t, s.part_location_detail_id);
                        if st != () { row.stock = st.id; }
                        row.consumed = f.completed_at != ();
                    }
                }
                if q <= 0.0 { err_row(t, run_id, area, f.id, `Sub-line ${s.id} has no quantity; skipped`); continue; }
                try { upsert_if_changed(t.work_order_item, key(s.id), compact(row)); }
                catch (e) { err_row(t, run_id, area, f.id, `Item ${s.id}: ${e}`); }
            }
            for x in [["labor", "fl", num(l.labor_cost) ?? 0.0, lab, "Labour"], ["part", "fp", num(l.parts_cost) ?? 0.0, par, "Parts"]] {
                let diff = cents(x[2] - x[3]);
                let k = `${x[1]}${l.id}`;
                if diff > 0.0 {
                    try {
                        upsert_if_changed(t.work_order_item, k, #{ work_order: wid, line: lid, kind: x[0], description: x[4], quantity: 1.0,
                            unit_cost: diff, amount: diff, fleetio_synced_at: at, source: "fleetio" });
                    } catch (e) { err_row(t, run_id, area, f.id, `Line ${l.id} amount: ${e}`); }
                    if x[0] == "labor" { lab += diff; } else { par += diff; }
                } else if t.work_order_item.get(k) != () { t.work_order_item.delete(k); }
            }
            labor_total += lab;
            parts_total += par;
        }
        for iid in (f.issue_ids ?? "").split(",") {
            if iid == "" || t.issue.get(key(iid)) == () { continue; }
            let isl = link("issue", iid);
            if t.work_order_issue.where("work_order", wid).where("issue", isl).count() == 0 {
                try { t.work_order_issue.insert(#{ work_order: wid, issue: isl, created_at: now() }); } catch (e) { }
            }
        }
        check_total(t, run_id, area, f.id, labor_total, parts_total, money, f.total_amount);
    }
    c
}

fn import_service_entries(t, run_id, area, src, units, at, c) {
    for f in src {
        if t.vehicle.get(key(f.vehicle_id)) == () { c.failed += 1; err_row(t, run_id, area, f.id, `Vehicle ${f.vehicle_id} isn't imported yet; import vehicles first`); continue; }
        let u = units[f.vehicle_id.to_string()];
        let unit = if u == () { "km" } else { u.primary };
        let m = common(f, at);
        m.vehicle = link("vehicle", f.vehicle_id);
        m.completed_at = f.completed_at ?? f.created_at;
        m.started_at = f.started_at;
        m.reference = f.reference;
        m.general_notes = f.general_notes;
        if f.vendor_id != () && t.vendor.get(key(f.vendor_id)) != () { m.vendor = link("vendor", f.vendor_id); }
        let has_wo = f.work_order_id != () && t.work_order.get(key(f.work_order_id)) != ();
        if has_wo { m.work_order = link("work_order", f.work_order_id); }
        m.repair_priority = repair_priority(f.priority_code);
        let money = money_of(f);
        m += money;
        m.meter = if f.meter_id != () { meter(f.meter_value, unit) } else { () };
        let before = c.failed;
        c = put(t.service_entry, t.errors, run_id, area, f.id, m, c);
        if c.failed > before { continue; }
        let eid = link("service_entry", f.id);
        if has_wo {
            try { let w = t.work_order.get(m.work_order); if w == () || utc_text(w.service_entry ?? "") != utc_text(eid) { t.work_order.patch(m.work_order, #{ service_entry: eid, fleetio_synced_at: at }); } }
            catch (e) { err_row(t, run_id, area, f.id, `Work order link: ${e}`); }
        }
        if f.meter_id != () && m.meter != () {
            try {
                upsert_if_changed(t.meter_entry, key(f.meter_id), compact(#{ vehicle: m.vehicle, date: date_only(f.meter_date ?? m.completed_at),
                    value: m.meter, is_secondary: false, "void": f.meter_void == true, service_entry: eid, note: "Service entry",
                    fleetio_id: f.meter_id, fleetio_synced_at: at, source: "fleetio" }));
            } catch (e) { err_row(t, run_id, area, f.id, `Meter reading: ${e}`); }
        }
        let labor = 0.0;
        let parts = 0.0;
        for l in parse_json(f.lines_json ?? "{\"items\":[]}").items {
            // child labour and part lines are already inside their task line's amounts
            if l.type != "ServiceEntryServiceTaskLineItem" { continue; }
            let task = if type_of(l.service_task) == "map" { l.service_task.id } else { () };
            if task == () || t.service_task.get(key(task)) == () { c.failed += 1; err_row(t, run_id, area, f.id, `Service task ${task} isn't imported; import service tasks first`); continue; }
            let v = vmrs_links(t, l, at);
            let row = #{ service_entry: eid, service_task: link("service_task", task),
                description: if l.description == "" { () } else { l.description },
                labor_cost: num(l.labor_cost) ?? 0.0, parts_cost: num(l.parts_cost) ?? 0.0,
                vmrs_system: v.system, vmrs_reason: v.reason, fleetio_id: l.id, fleetio_synced_at: at, source: "fleetio" };
            if l.service_reminder_id != () && t.service_reminder.get(key(l.service_reminder_id)) != () { row.service_reminder = link("service_reminder", l.service_reminder_id); }
            try { upsert_if_changed(t.service_entry_line, key(l.id), compact(row)); }
            catch (e) { err_row(t, run_id, area, f.id, `Line ${l.id}: ${e}`); }
            labor += row.labor_cost;
            parts += row.parts_cost;
        }
        for iid in (f.issue_ids ?? "").split(",") {
            if iid == "" || t.issue.get(key(iid)) == () { continue; }
            let isl = link("issue", iid);
            if t.service_entry_issue.where("service_entry", eid).where("issue", isl).count() == 0 {
                try { t.service_entry_issue.insert(#{ service_entry: eid, issue: isl, created_at: now() }); } catch (e) { }
            }
            try { let i = t.issue.get(isl); if i == () || utc_text(i.resolved_by_service_entry ?? "") != utc_text(eid) { t.issue.patch(isl, #{ resolved_by_service_entry: eid, fleetio_synced_at: at }); } } catch (e) { }
        }
        check_total(t, run_id, area, f.id, labor, parts, money, f.total_amount);
    }
    c
}

// ---------- chunk 08: renewals ----------

// Fleetio's vehicle and contact renewal types. A type whose name matches one of ours (same
// subject, case-insensitive) becomes that row (it keeps our interval and expense type); the
// rest are added as renewal_type:fv<id> / fc<id>.
fn import_renewal_types(t, run_id, area, at, c) {
    let pairs = [["vehicle", "fv", t.f_vehicle_renewal_type.list()], ["contact", "fc", t.f_contact_renewal_type.list()]];
    for p in pairs {
        c.fetched += p[2].len();
        for f in p[2] {
            let mine = ();
            for r in t.renewal_type.where("applies_to", p[0]).list() {
                if r.fleetio_id == f.id || (r.fleetio_id == () && r.name.to_lower() == f.name.to_lower()) { mine = r; break; }
            }
            let row = #{ name: f.name, applies_to: p[0], fleetio_id: f.id, fleetio_synced_at: at };
            try {
                if mine == () {
                    row.source = "fleetio";
                    let k = `${p[1]}${f.id}`;
                    let existed = t.renewal_type.get(k) != ();
                    upsert_if_changed(t.renewal_type, k, row);
                    if existed { c.updated += 1; } else { c.created += 1; }
                } else {
                    t.renewal_type.patch(mine.id, row);
                    c.updated += 1;
                }
            } catch (e) {
                c.failed += 1;
                err_row(t, run_id, area, f.id, e.to_string());
            }
        }
    }
    #{ c: c, message: "" }
}

// Renewal type ids by Fleetio id, per subject: #{ vehicle: #{ "828364": "renewal_type:insurance" }, contact: … }
fn renewal_type_map(types) {
    let m = #{ vehicle: #{}, contact: #{} };
    for r in types.list() {
        if r.fleetio_id != () { m[r.applies_to][r.fleetio_id.to_string()] = r.id.to_string(); }
    }
    m
}

fn map_renewal(f, subject, type_id, at) {
    let m = common(f, at);
    m.renewal_type = type_id;
    m[subject] = link(subject, f[`${subject}_id`]);
    // the due date as Fleetio's screen shows it: the date part, in its own offset
    m.next_due_date = date_only(f.next_due_at);
    m.due_soon = f.due_soon_time_threshold_interval ?? 3;
    let u = f.due_soon_time_threshold_frequency ?? "weeks";
    if u == "years" { m.due_soon = m.due_soon * 12; u = "months"; }
    m.due_soon_unit = if ["days", "weeks", "months"].contains(u) { u } else { "weeks" };
    m.active = f.active != false;
    m.notify = true;
    m
}

// Vehicle renewals `vs` and contact renewals `cs` -> renewal:fv<id> / renewal:fc<id>.
fn import_renewals(t, run_id, area, vs, cs, at, c) {
    let types = renewal_type_map(t.renewal_type);
    for p in [["vehicle", "fv", vs, t.vehicle], ["contact", "fc", cs, t.contact]] {
        let subject = p[0];
        for f in p[2] {
            let sid = f[`${subject}_id`];
            let tid = types[subject][f[`${subject}_renewal_type_id`].to_string()];
            if p[3].get(key(sid)) == () { c.failed += 1; err_row(t, run_id, area, f.id, `${if subject == "vehicle" { "Vehicle" } else { "Contact" }} ${sid} isn't imported yet; import ${subject}s first`); continue; }
            if tid == () { c.failed += 1; err_row(t, run_id, area, f.id, "Its renewal type isn't imported yet; import renewal types first"); continue; }
            c = put_keyed(t.renewal, t.errors, run_id, area, f.id, `${p[1]}${f.id}`, map_renewal(f, subject, tid, at), c);
        }
    }
    c
}

// ---------- chunk 09: inspections ----------

fn item_kind(fleetio_type) {
    switch fleetio_type {
        "InspectionMeterEntryItem" => "meter",
        "InspectionPassFailItem" => "pass_fail",
        "InspectionNumericItem" => "number",
        "InspectionDropdownItem" => "dropdown",
        "InspectionFreeTextItem" => "text",
        "InspectionPhotoItem" => "photo",
        "InspectionSignatureItem" => "signature",
        "InspectionDateTimeItem" => "date",
        "InspectionSectionItem" => "section",
        _ => "text"
    }
}

// An item definition copied inside a submission -> our inspection_item row.
fn map_item(d, form_id, n, at) {
    let kind = item_kind(d.type);
    let m = #{ form: form_id, position: n, kind: kind, label: d.label ?? `Item ${n}`, required: true, active: true,
               fleetio_synced_at: at, source: "fleetio" };
    if kind == "pass_fail" {
        m.pass_label = d.pass_label ?? "Pass";
        m.fail_label = d.fail_label ?? "Fail";
        m.allow_na = d.na_label != () && d.na_label != "";
    }
    if kind == "number" { m.min = num(d.numeric_range_min); m.max = num(d.numeric_range_max); }
    if kind == "dropdown" {
        let opts = d.dropdown_options ?? [];
        opts.sort(|a, b| (a.position ?? 0) - (b.position ?? 0));
        let all = opts.map(|o| o.label);
        let bad = opts.filter(|o| o.fail_if_chosen == true).map(|o| o.label);
        m.choices = all.reduce(|acc, x| if acc == () { x } else { acc + "\n" + x });
        m.fail_choices = bad.reduce(|acc, x| if acc == () { x } else { acc + "\n" + x });
    }
    m
}

// A submitted item -> our answer row (values, remark, graded result).
fn map_answer(it, item, insp_id, item_id, n, unit, at) {
    import "inspection" as ins;
    let r = it.result ?? #{};
    let a = #{ inspection: insp_id, item: item_id, position: n, label: item.label, kind: item.kind,
               draft_of: "-", fleetio_id: it.id, fleetio_synced_at: at, source: "fleetio" };
    switch item.kind {
        "pass_fail" => {
            a.value_text = r.label;
            a.choice = if r.label == () { () } else if r.label == item.fail_label { "fail" } else if r.label == item.pass_label { "pass" } else { "na" };
        }
        "number" => { a.value_number = num(r.value); }
        "meter" => { a.value_number = meter(it.meter_entry_value, unit); }
        "dropdown" => { a.value_text = r.label; }
        "date" => { a.value_date = r.value ?? r.date ?? r.datetime; }
        "photo" => { a.fleetio_file_url = r.file_url; }
        _ => { a.value_text = r.text; }
    }
    if a.fleetio_file_url == () {
        let imgs = it.images ?? [];
        if imgs.len() > 0 && type_of(imgs[0]) == "map" { a.fleetio_file_url = imgs[0].full_url ?? imgs[0].url; }
    }
    let remarks = (it.comments ?? []).map(|x| x.comment).filter(|x| x != () && x != "");
    a.remark = remarks.reduce(|acc, x| if acc == () { x } else { acc + "\n" + x });
    a.result = ins::grade(item, a);
    a.remove("choice");
    a
}

// Submissions (with their items) -> the form and its items (rebuilt from the copies Fleetio
// keeps in each submission: its API doesn't give a form's items), inspection:f<id>, its answers
// inspection_answer:f<item id>, and the links to the issues Fleetio opened for its failures.
fn import_inspections(t, run_id, area, src, units, at, c) {
    for f in src {
        if t.vehicle.get(key(f.vehicle_id)) == () { c.failed += 1; err_row(t, run_id, area, f.id, `Vehicle ${f.vehicle_id} isn't imported yet; import vehicles first`); continue; }
        if f.form_id == () { c.failed += 1; err_row(t, run_id, area, f.id, "The submission names no inspection form"); continue; }
        let u = units[f.vehicle_id.to_string()];
        let unit = if u == () { "km" } else { u.primary };
        let form_id = link("inspection_form", f.form_id);
        try {
            let had = t.inspection_form.get(key(f.form_id));
            let row = #{ title: f.form_title, description: f.form_description, fleetio_id: f.form_id, fleetio_synced_at: at, source: "fleetio" };
            if had == () { row.creates_issues = true; }
            upsert_if_changed(t.inspection_form, key(f.form_id), compact(row));
        } catch (e) { c.failed += 1; err_row(t, run_id, area, f.id, `Form ${f.form_id}: ${e}`); continue; }
        let items = parse_json(f.items_json ?? "{\"items\":[]}").items;
        let insp_id = link("inspection", f.id);
        let insp = #{ vehicle: link("vehicle", f.vehicle_id), form: form_id, status: "submitted",
                      started_at: f.started_at ?? f.submitted_at, submitted_at: f.submitted_at,
                      latitude: num(f.submitted_latitude), longitude: num(f.submitted_longitude),
                      fleetio_id: f.id, fleetio_synced_at: at, source: "fleetio" };
        if f.contact_id != () && t.contact.get(key(f.contact_id)) != () { insp.inspector = link("contact", f.contact_id); }
        // grade first: a submitted inspection is written once per run (its hook refuses a
        // second write with the same sync time)
        let failed = [];
        let rows = [];
        let n = 0;
        for it in items {
            n += 1;
            let ik = `f${f.form_id}_${n}`;
            let item = map_item(it.inspection_item ?? #{}, form_id, n, at);
            let a = map_answer(it, item, insp_id, `inspection_item:${ik}`, n, unit, at);
            if item.kind == "meter" && a.value_number != () { insp.meter = a.value_number; }
            if a.result == "fail" { failed.push(a.label); }
            rows.push(#{ ik: ik, item: item, a: a, fid: it.id });
        }
        insp.failed_count = f.failed_items ?? failed.len();
        if failed.len() > 0 { insp.failed_labels = failed.reduce(|acc, x| if acc == () { x } else { acc + ", " + x }); }
        let before = c.failed;
        c = put(t.inspection, t.errors, run_id, area, f.id, insp, c);
        if c.failed > before { continue; }
        for r in rows {
            let item = r.item;
            let a = r.a;
            a.inspector_key = if insp.inspector == () { "desktop" } else { bare(insp.inspector) };
            let it = #{ id: r.fid };
            try { upsert_if_changed(t.inspection_item, r.ik, compact(item)); }
            catch (e) { err_row(t, run_id, area, f.id, `Item ${item.label}: ${e}`); }
            try { upsert_if_changed(t.inspection_answer, key(it.id), compact(a)); }
            catch (e) { err_row(t, run_id, area, f.id, `Answer ${item.label}: ${e}`); continue; }
            // the issue Fleetio opened for this failure: "[Inspection Item] <label> [Answer] …"
            if a.result == "fail" {
                for iss in t.issue.where("inspection", insp_id).list() {
                    if !iss.summary.starts_with(`[Inspection Item] ${a.label} [`) { continue; }
                    try {
                        t.inspection_answer.patch(key(it.id), #{ issue: iss.id, fleetio_synced_at: at });
                        t.issue.patch(iss.id, #{ inspection_answer: link("inspection_answer", it.id), origin: "inspection", fleetio_synced_at: at });
                    } catch (e) { err_row(t, run_id, area, f.id, `Issue link: ${e}`); }
                    break;
                }
            }
        }
    }
    c
}

// "Daily with no reminder currently set" -> #{ every: 1, unit: "days" }; () when unreadable.
fn parse_rule(text) {
    if text == () { return (); }
    let s = text.to_lower();
    let first = s.split(" ")[0];
    switch first {
        "daily" => #{ every: 1, unit: "days" },
        "weekly" => #{ every: 1, unit: "weeks" },
        "monthly" => #{ every: 1, unit: "months" },
        "yearly" | "annually" => #{ every: 1, unit: "years" },
        "every" => {
            let w = s.split(" ");
            if w.len() < 3 { return (); }
            let n = parse_int(w[1]);
            let u = w[2];
            if u.starts_with("day") { #{ every: n, unit: "days" } }
            else if u.starts_with("week") { #{ every: n, unit: "weeks" } }
            else if u.starts_with("month") { #{ every: n, unit: "months" } }
            else if u.starts_with("year") { #{ every: n, unit: "years" } }
            else { () }
        }
        _ => ()
    }
}

// Active schedules -> inspection_schedule:f<id> (Fleetio's inactive rows are skipped).
fn import_inspection_schedules(t, run_id, area, src, at, c) {
    let skipped = 0;
    let unread = 0;
    for f in src {
        if f.active != true { skipped += 1; continue; }
        if t.vehicle.get(key(f.vehicle_id)) == () { c.failed += 1; err_row(t, run_id, area, f.id, `Vehicle ${f.vehicle_id} isn't imported yet; import vehicles first`); continue; }
        if t.inspection_form.get(key(f.inspection_form_id)) == () { c.failed += 1; err_row(t, run_id, area, f.id, `Form ${f.inspection_form_id} has no inspections in Fleetio, so it can't be imported; recreate it in Fleeto`); continue; }
        let rule = parse_rule(f.recurring_rule_description);
        let m = common(f, at);
        m.form = link("inspection_form", f.inspection_form_id);
        m.vehicle = link("vehicle", f.vehicle_id);
        if rule == () { unread += 1; m.every = 1; m.unit = "days"; m.active = false; }
        else { m.every = rule.every; m.unit = rule.unit; m.active = true; }
        m.starts_on = date_only(f.recurring_schedule_start_at ?? f.created_at);
        m.last_inspected_on = date_only(f.last_inspected_at);
        if f.last_submission_id != () && t.inspection.get(key(f.last_submission_id)) != () { m.last_inspection = link("inspection", f.last_submission_id); }
        m.notify = true;
        c = put(t.inspection_schedule, t.errors, run_id, area, f.id, m, c);
    }
    // Fleetio's inactive rows (one per vehicle and form) are skipped silently: they aren't schedules
    #{ c: c, message: if unread > 0 { `${unread} schedules with an interval Fleeto can't read imported switched off` } else { "" } }
}

// ---------- chunk 10: parts, stock, inventory history, purchase orders ----------

// A Fleetio settings row onto ours: the same-name row of ours first (it keeps its key), else
// <table>:f<id>. `extra` adds columns.
fn put_named(dst, errors, run_id, area, f, extra, at, c) {
    let mine = dst.where("name", f.name).first();
    let row = #{ name: f.name, fleetio_id: f.id, fleetio_synced_at: at } + extra;
    try {
        if mine != () && (mine.fleetio_id == () || mine.fleetio_id == f.id) {
            dst.patch(mine.id, compact(row));
            c.updated += 1;
        } else {
            row.source = "fleetio";
            let existed = dst.get(key(f.id)) != ();
            upsert_if_changed(dst, key(f.id), compact(row));
            if existed { c.updated += 1; } else { c.created += 1; }
        }
    } catch (e) {
        c.failed += 1;
        errors.insert(#{ run: run_id, area: area, fleetio_id: f.id, message: e.to_string(), created_at: now() });
    }
    c
}

// Categories, manufacturers, part locations and adjustment reasons.
fn import_part_settings(t, run_id, area, at, c) {
    let cats = t.f_part_setting.where("list", "part_categories").list();
    let mans = t.f_part_setting.where("list", "part_manufacturers").list();
    let locs = t.f_part_setting.where("list", "part_locations").list();
    let reasons = t.f_part_setting.where("list", "inventory_adjustment_reasons").list();
    c.fetched += cats.len() + mans.len() + locs.len() + reasons.len();
    for f in cats { c = put_named(t.part_category, t.errors, run_id, area, f, #{ description: f.description }, at, c); }
    for f in mans { c = put_named(t.part_manufacturer, t.errors, run_id, area, f, #{}, at, c); }
    for f in locs {
        c = put_named(t.part_location, t.errors, run_id, area, f,
            #{ description: if f.description == "" { () } else { f.description }, archived_at: f.archived_at }, at, c);
    }
    // the seeded reasons get Fleetio's ids (matched by name), for the journal's links
    for f in reasons { c = put_named(t.inventory_reason, t.errors, run_id, area, f, #{ description: f.description }, at, c); }
    c
}

// Our id of a Fleetio settings row by its Fleetio id, or ().
fn by_fleetio_id(tbl, fid) {
    if fid == () { return (); }
    let r = tbl.get(key(fid));
    if r == () { r = tbl.where("fleetio_id", fid).first(); }
    if r == () { () } else { r.id }
}

// Parts with their stock rows (Fleetio's part location details).
fn import_parts(t, run_id, area, src, at, c) {
    import "parts" as pt;
    import "attachment" as at2;
    let units = #{};
    for u in t.f_part_setting.where("list", "measurement_units").list() { units[u.id.to_string()] = u.name; }
    for f in src {
        let uname = if f.measurement_unit_id == () { "Each" } else { units[f.measurement_unit_id.to_string()] ?? "Each" };
        let um = pt::unit_map(uname);
        if um.unknown == true { err_row(t, run_id, area, f.id, `Unit '${uname}' of ${f.number} kept as Each`); }
        let factor = um.factor;
        let m = common(f, at);
        m.number = f.number;
        m.description = f.description;
        m.category = by_fleetio_id(t.part_category, f.part_category_id);
        m.manufacturer = by_fleetio_id(t.part_manufacturer, f.part_manufacturer_id);
        m.manufacturer_part_number = f.manufacturer_part_number;
        m.upc = f.upc;
        m.unit = um.unit;
        m.fleetio_unit_factor = factor;
        m.unit_cost = if f.unit_cost_cents == () { () } else { cents(f.unit_cost_cents.to_float() / 100.0 / factor) };
        m.archived_at = f.archived_at;
        let h = at2::fleetio_handle(f.default_image_url);
        m.fleetio_photo_handle = if h == "" { () } else { h };
        // a part with the same number made in Fleeto keeps its key
        let mine = t.part.where("number", f.number).first();
        let before = c.failed;
        if mine != () && mine.fleetio_id == () {
            try { t.part.patch(mine.id, compact(m)); c.updated += 1; }
            catch (e) { c.failed += 1; err_row(t, run_id, area, f.id, e.to_string()); }
        } else {
            c = put(t.part, t.errors, run_id, area, f.id, m, c);
        }
        if c.failed > before { continue; }
        let pid = if mine != () && mine.fleetio_id == () { mine.id } else { link("part", f.id) };
        for d in parse_json(f.locations_json ?? "{\"items\":[]}").items {
            let loc = by_fleetio_id(t.part_location, d.part_location_id);
            if loc == () { err_row(t, run_id, area, f.id, `Part location ${d.part_location_id} isn't imported yet; import part settings first`); continue; }
            let k = pt::stock_key(pid, loc);
            let n = |v| { let x = num(v); if x == () { () } else { (x * factor * 1000.0).round() / 1000.0 } };
            let s = #{ part: pid, location: loc, aisle: d.aisle, row: d.row, bin: d.bin, active: d.active != false,
                       reorder_point: if d.reorder_point_enabled == true { n.call(d.reorder_point) } else { () },
                       max_quantity: n.call(d.max_quantity), fleetio_available: n.call(d.available_quantity),
                       fleetio_id: d.id, fleetio_synced_at: at, source: "fleetio" };
            try { upsert_if_changed(t.part_stock, k, compact(s)); }
            catch (e) { err_row(t, run_id, area, f.id, `Stock at ${d.part_location_name}: ${e}`); }
        }
    }
    c
}

fn stock_by_detail(t, detail_id) {
    if detail_id == () { return (); }
    t.part_stock.where("fleetio_id", detail_id).first()
}

// Opening balances: a stock row Fleetio counts (available_quantity) gets inventory_entry:fb<id>
// with what the journal doesn't explain, so on hand equals Fleetio's. Imported quietly (no stock
// rule, no alerts).
fn opening_balances(t, at) {
    for s in t.part_stock.where("source", "fleetio").list() {
        if s.fleetio_id == () { continue; }
        let k = `fb${s.fleetio_id}`;
        if s.fleetio_available == () {
            if t.inventory_entry.get(k) != () { t.inventory_entry.delete(k); }
            continue;
        }
        let other = 0.0;
        for e in t.inventory_entry.where("stock", s.id).list() {
            if e.id.to_string().ends_with(k) { continue; }
            other += num(e.quantity) ?? 0.0;
        }
        let diff = ((s.fleetio_available - other) * 1000.0).round() / 1000.0;
        if diff == 0.0 {
            if t.inventory_entry.get(k) != () { t.inventory_entry.delete(k); }
        } else {
            upsert_if_changed(t.inventory_entry, k, #{ stock: s.id, part: s.part, location: s.location, occurred_at: s.created_at ?? at,
                kind: "initial", quantity: diff, balance_after: s.fleetio_available, reason: "inventory_reason:checked",
                note: "Opening stock from Fleetio", fleetio_synced_at: at, source: "fleetio" });
        }
    }
}

// Fleetio's inventory journal -> inventory_entry:f<id> (quantities in our units).
fn import_inventory(t, run_id, area, src, at, c) {
    for f in src {
        let s = stock_by_detail(t, f.part_location_detail_id);
        if s == () { c.failed += 1; err_row(t, run_id, area, f.id, `Stock row ${f.part_location_detail_id} isn't imported yet; import parts first`); continue; }
        let p = t.part.get(bare(s.part));
        let factor = if p == () || p.fleetio_unit_factor == () { 1.0 } else { p.fleetio_unit_factor };
        let reason = by_fleetio_id(t.inventory_reason, f.inventory_adjustment_reason_id);
        let rname = if reason == () { "" } else { (t.inventory_reason.get(bare(reason)) ?? #{}).name ?? "" };
        let kind = switch f.adjustment_type {
            "initial" => "initial",
            "bulk_update" => "count",
            "transfer" => "transfer",
            "work_order" => "work_order",
            "purchase_order" => "purchase_order",
            "manual" => if rname == "Checked Inventory" { "count" } else { "adjustment" },
            _ => "adjustment"
        };
        let q = num(f.adjustment_quantity) ?? 0.0;
        if q == 0.0 { continue; }
        let m = common(f, at);
        m.stock = s.id;
        m.part = s.part;
        m.location = s.location;
        m.occurred_at = f.created_at;
        m.kind = kind;
        m.quantity = (q * factor * 1000.0).round() / 1000.0;
        m.balance_after = if num(f.current_quantity) == () { () } else { (num(f.current_quantity) * factor * 1000.0).round() / 1000.0 };
        m.reason = if reason == () && kind == "adjustment" { "inventory_reason:misc" } else { reason };
        m.unit_cost = if f.unit_cost_cents == () { () } else { cents(f.unit_cost_cents.to_float() / 100.0 / factor) };
        m.note = f.comment;
        m.transfer_location = by_fleetio_id(t.part_location, f.transfer_part_location_id);
        if f.work_order_id != () && t.work_order.get(key(f.work_order_id)) != () { m.work_order = link("work_order", f.work_order_id); }
        if f.work_order_part_line_item_id != () && t.work_order_item.get(key(f.work_order_part_line_item_id)) != () {
            m.work_order_item = link("work_order_item", f.work_order_part_line_item_id);
        }
        if f.purchase_order_id != () && t.purchase_order.get(key(f.purchase_order_id)) != () { m.purchase_order = link("purchase_order", f.purchase_order_id); }
        if f.purchase_order_line_item_id != () && t.purchase_order_line.get(key(f.purchase_order_line_item_id)) != () {
            m.purchase_order_line = link("purchase_order_line", f.purchase_order_line_item_id);
        }
        let before = c.failed;
        c = put(t.inventory_entry, t.errors, run_id, area, f.id, m, c);
        if c.failed == before && m.work_order_item != () {
            try { t.work_order_item.patch(m.work_order_item, #{ consumed: true, inventory_entry: link("inventory_entry", f.id), fleetio_synced_at: at }); }
            catch (e) { err_row(t, run_id, area, f.id, `Work order item: ${e}`); }
        }
    }
    c
}

// Purchase orders with their lines (Premium; written from Fleetio's API schema, Q-10-5).
fn import_purchase_orders(t, run_id, area, src, at, c) {
    for f in src {
        let v = by_fleetio_id(t.vendor, f.vendor_id);
        let loc = by_fleetio_id(t.part_location, f.part_location_id);
        if v == () { c.failed += 1; err_row(t, run_id, area, f.id, `Vendor ${f.vendor_id} isn't imported yet; import vendors first`); continue; }
        if loc == () { c.failed += 1; err_row(t, run_id, area, f.id, `Part location ${f.part_location_id} isn't imported yet; import part settings first`); continue; }
        let digits = f.number.to_string();
        digits.replace("#", "");
        digits.replace("PO-", "");
        let m = common(f, at);
        m.number = parse_int(digits);
        m.vendor = v;
        m.location = loc;
        m.description = f.description;
        m.status = switch f.state {
            "purchased" => "ordered",
            "received_partial" => "partial",
            "received_full" => "received",
            "closed" => "closed",
            _ => "draft"
        };
        m.ordered_at = f.purchased_at;
        m.received_at = f.received_full_at;
        m.closed_at = f.closed_at;
        if f.discount_type == "fixed" { m.discount_type = "fixed"; m.discount_value = (num(f.discount_cents) ?? 0.0) / 100.0; }
        else { m.discount_type = "percent"; m.discount_value = num(f.discount_percentage) ?? 0.0; }
        let tax2 = (num(f.tax_2_cents) ?? 0.0) / 100.0;
        if f.tax_1_type == "fixed" || tax2 > 0.0 { m.tax_type = "fixed"; m.tax_value = cents((num(f.tax_1_cents) ?? 0.0) / 100.0 + tax2); }
        else { m.tax_type = "percent"; m.tax_value = num(f.tax_1_percentage) ?? 0.0; }
        m.shipping = (num(f.shipping_cents) ?? 0.0) / 100.0;
        let before = c.failed;
        c = put(t.purchase_order, t.errors, run_id, area, f.id, m, c);
        if c.failed > before { continue; }
        let pos = 0;
        for l in parse_json(f.lines_json ?? "{\"items\":[]}").items {
            let p = t.part.get(key(l.part_id));
            if p == () { err_row(t, run_id, area, f.id, `Part ${l.part_id} isn't imported yet; import parts first`); continue; }
            let factor = p.fleetio_unit_factor ?? 1.0;
            let uc = num(l.unit_cost);
            try {
                upsert_if_changed(t.purchase_order_line, key(l.id), compact(#{ purchase_order: link("purchase_order", f.id), part: p.id,
                    quantity: ((num(l.quantity) ?? 0.0) * factor * 1000.0).round() / 1000.0,
                    unit_cost: if uc == () { () } else { cents(uc / factor) }, position: pos,
                    fleetio_id: l.id, fleetio_synced_at: at, source: "fleetio" }));
            } catch (e) { err_row(t, run_id, area, f.id, `Line ${l.id}: ${e}`); }
            pos += 1;
        }
    }
    c
}

// ---------- chunk 11: documents and photos ----------

fn subject_of_fleetio(owner_type) {
    switch owner_type {
        "Vehicle" => "vehicle",
        "Contact" => "contact",
        "Vendor" => "vendor",
        "Issue" => "issue",
        "WorkOrder" => "work_order",
        "ServiceEntry" => "service_entry",
        "FuelEntry" => "fuel_entry",
        "ChargingEntry" => "charging_entry",
        "SubmittedInspectionForm" => "inspection",
        "Part" => "part",
        "PurchaseOrder" => "purchase_order",
        _ => ()
    }
}

// Fleetio's images and documents (index lists, `t.f_file` rows) -> attachment:fi<id> /
// attachment:fd<id>, state `download` (the download_fleetio_files workflow fetches the bytes).
// A record's default photo (its handle) becomes the main photo.
fn import_attachments(t, run_id, area, src, at, c) {
    import "attachment" as at2;
    let mains = [];
    for f in src {
        let col = subject_of_fleetio(f.owner_type);
        let what = if f.kind == "image" { "Photo" } else { "Document" };
        if col == () { c.failed += 1; err_row(t, run_id, area, f.id, `${what} ${f.id} is attached to a ${f.owner_type}; Fleeto keeps no files there`); continue; }
        if t[col].get(key(f.owner_id)) == () {
            let words = col;
            words.replace("_", " ");
            c.failed += 1;
            err_row(t, run_id, area, f.id, `${what} ${f.id}: ${words} ${f.owner_id} isn't imported yet; import ${words}s first`);
            continue;
        }
        let k = if f.kind == "image" { `fi${f.id}` } else { `fd${f.id}` };
        let name = if f.name != () && f.name != "" { f.name } else { f.file_name ?? "file" };
        let had = t.attachment.where("id", `attachment:${k}`).first();
        try {
            if had != () && had.state == "ready" && had.size == f.file_size {
                t.attachment.patch(had.id, compact(#{ name: name, description: f.description, fleetio_synced_at: at }));
                c.updated += 1;
            } else {
                let row = #{ name: name, description: f.description, content_type: (f.file_mime_type ?? "application/octet-stream").to_lower(),
                             size: f.file_size, state: "download", uploaded_at: f.created_at, fleetio_file_url: f.file_url, attempts: 0,
                             fleetio_id: f.id, fleetio_synced_at: at, source: "fleetio" };
                row[col] = link(col, f.owner_id);
                if had != () { row.created_at = had.created_at; row.is_main = had.is_main; }
                let p = at2::prepare(t[col], row);
                if p.error != "" { throw p.error; }
                upsert_if_changed(t.attachment, k, compact(p.row));
                if had == () { c.created += 1; } else { c.updated += 1; }
            }
        } catch (e) {
            c.failed += 1;
            err_row(t, run_id, area, f.id, e.to_string());
            continue;
        }
        if f.kind == "image" && at2::photo_subjects().contains(col) { mains.push(#{ col: col, owner: f.owner_id, k: k, url: f.file_url }); }
    }
    // the main photo: the image whose file handle is the record's default image's
    for x in mains {
        let s = t[x.col].get(key(x.owner));
        if s == () { continue; }
        let want = if x.col == "part" { s.fleetio_photo_handle ?? "" } else { at2::fleetio_handle(s.image_url) };
        if want == "" || at2::fleetio_handle(x.url) != want { continue; }
        try {
            for o in t.attachment.where(x.col, s.id).where("is_main", true).list() {
                if bare(o.id) != x.k { t.attachment.patch(o.id, #{ is_main: false }); }
            }
            t.attachment.patch(`attachment:${x.k}`, #{ is_main: true });
        } catch (e) { err_row(t, run_id, area, x.owner, `Main photo: ${e}`); }
    }
    c
}

// ---------- one vehicle ----------

// Refreshes one vehicle and its meter history from Fleetio (scope = the vehicle's id).
fn pull_vehicle(t, vehicle_id, fid) {
    let run_id = begin(t.runs, "pull_vehicle", vehicle_id.to_string(), false);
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
            // the vehicle shows when it was last synced, even when nothing in it changed
            try { t.vehicle.patch(key(f.id), #{ fleetio_synced_at: at }); } catch (e) { }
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
            // chunks 06/07: its reminders, work orders and service entries (statuses and tasks
            // come from their own areas)
            let rem = t.f_service_reminder.where("vehicle_id", fid).list();
            let wos = t.f_work_order.where("vehicle_id", fid).list();
            let ses = t.f_service_entry.where("vehicle_id", fid).list();
            c.fetched += rem.len() + wos.len() + ses.len();
            c = import_reminders(t, run_id, "service_reminders", rem, units, at, c).c;
            c = import_work_orders(t, run_id, "work_orders", wos, units, at, c);
            c = import_service_entries(t, run_id, "service_entries", ses, units, at, c);
            // chunks 08/09: its renewals, inspections (with their forms) and schedules
            let vr = t.f_vehicle_renewal.where("vehicle_id", fid).list();
            let si = t.f_submitted_inspection.where("vehicle_id", fid).list();
            let sc = t.f_inspection_schedule.where("vehicle_id", fid).list();
            c.fetched += vr.len() + si.len() + sc.len();
            c = import_renewals(t, run_id, "renewals", vr, [], at, c);
            c = import_inspections(t, run_id, "inspections", si, units, at, c);
            c = import_inspection_schedules(t, run_id, "inspection_schedules", sc, at, c).c;
            // chunk 11: photos and documents of the vehicle and of the records just pulled. The
            // index lists can't be filtered by record: read what changed since the last import
            // of the area and keep this vehicle's here.
            if t.contains("f_file") {
                let mine = #{ Vehicle: [fid.to_string()], Issue: iss.map(|x| x.id.to_string()), WorkOrder: wos.map(|x| x.id.to_string()),
                              ServiceEntry: ses.map(|x| x.id.to_string()), FuelEntry: fuel.map(|x| x.id.to_string()),
                              SubmittedInspectionForm: si.map(|x| x.id.to_string()) };
                let after = since(t.runs, "attachments");
                let files = [];
                for kind in ["image", "document"] {
                    let rows = if after == () { t.f_file.where("kind", kind).list() } else { t.f_file.where("kind", kind).where("updated_after", after).list() };
                    for r in rows {
                        let ids = mine[r.owner_type];
                        if ids != () && ids.contains(r.owner_id.to_string()) { files.push(r); }
                    }
                }
                c.fetched += files.len();
                c = import_attachments(t, run_id, "attachments", files, at, c);
            }
        }
    } catch (e) {
        message = e.to_string();
    }
    let status = finish(t.runs, run_id, c, message);
    #{ area: "pull_vehicle", run: run_id.to_string(), status: status, fetched: c.fetched,
       created: c.created, updated: c.updated, failed: c.failed, message: message }
}
