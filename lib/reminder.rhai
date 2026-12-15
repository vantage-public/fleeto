// Service reminder rules (chunk 07): the schedule, the status and the checks, shared by
// table/service_reminder.yaml, the reminder and program actions and the completion step
// (lib/service.rhai). agents/chunks/07-reminders/notes/service-reminders.md

fn num(v) {
    if v == () || v == "" { return (); }
    if type_of(v) == "string" { return parse_float(v); }
    v.to_float()
}

fn int_of(v) {
    if v == () || v == "" { return (); }
    if type_of(v) == "string" { return parse_int(v); }
    v.to_int()
}

// A date moved by n units (days, weeks, months, years); months and years clamp to the month's
// end (31 Jan + 1 month = 28 Feb). Whole days.
fn add(d, n, unit) {
    let x = date(d).start_of_day();
    switch unit {
        "days" => x.add_days(n),
        "weeks" => x.add_days(n * 7),
        "years" => x.add_years(n),
        _ => x.add_months(n)
    }
}

// Rough length of an interval in days, for comparing a threshold with its interval.
fn in_days(n, unit) {
    let k = switch unit { "days" => 1, "weeks" => 7, "years" => 365, _ => 30 };
    n * k
}

// The four due points from the row's own fields.
fn schedule(r) {
    let ti = int_of(r.time_interval);
    let mi = num(r.meter_interval);
    let next_date = if r.next_due_date_override != () && r.next_due_date_override != "" {
        date(r.next_due_date_override).start_of_day()
    } else if ti != () && ti > 0 && r.base_date != () {
        add(r.base_date, ti, r.time_unit ?? "months")
    } else { () };
    let soon_date = if next_date != () {
        let s = int_of(r.time_due_soon) ?? 0;
        add(next_date, -s, r.time_due_soon_unit ?? "weeks")
    } else { () };
    let next_meter = if num(r.next_due_meter_override) != () { num(r.next_due_meter_override) }
        else if mi != () && mi > 0.0 && num(r.base_meter) != () { num(r.base_meter) + mi } else { () };
    if next_meter != () { next_meter = (next_meter * 10.0).round() / 10.0; }
    let soon_meter = if next_meter != () { ((next_meter - (num(r.meter_due_soon) ?? 0.0)) * 10.0).round() / 10.0 } else { () };
    #{ next_due_date: next_date, due_soon_date: soon_date, next_due_meter: next_meter, due_soon_meter: soon_meter }
}

// inactive, snoozed, overdue, due_soon or ok, now, at the vehicle's meter `meter`. The
// `status` expression of table/service_reminder.yaml says the same in SurrealQL.
fn status(r, meter) {
    if r.active == false { return "inactive"; }
    if r.snooze_until != () && r.snooze_until != "" && date(r.snooze_until) > now() { return "snoozed"; }
    let t = today();
    let m = num(meter);
    let nm = num(r.next_due_meter);
    let sm = num(r.due_soon_meter);
    if (r.next_due_date != () && t >= date(r.next_due_date)) || (m != () && nm != () && m >= nm) { return "overdue"; }
    if (r.due_soon_date != () && t >= date(r.due_soon_date)) || (m != () && sm != () && m >= sm) { return "due_soon"; }
    "ok"
}

fn bare(id) {
    let s = id.to_string();
    let i = s.index_of(":");
    if i < 0 { s } else { s.sub_string(i + 1) }
}

fn find(tbl, id) {
    if id == () || id == "" { return (); }
    let r = tbl.get(id.to_string());
    if r == () { r = tbl.get(bare(id)); }
    r
}

// Why a reminder can't be saved, or "". `t`: reminders, vehicles, tasks; `self_id` () on insert.
fn problem(t, record, self_id) {
    let p = interval_problem(record);
    if p != "" { return p; }
    if record.active != false {
        let me = if self_id == () { "" } else { bare(self_id) };
        for o in t.reminders.where("vehicle", record.vehicle).where("service_task", record.service_task).list() {
            if bare(o.id) == me || o.active == false { continue; }
            let v = find(t.vehicles, record.vehicle);
            let k = find(t.tasks, record.service_task);
            let vn = if v == () { "This vehicle" } else { v.name };
            let kn = if k == () { "this task" } else { k.name };
            return `${vn} already has a reminder for ${kn}`;
        }
    }
    ""
}

// The interval checks a reminder and a program schedule share, or "".
fn interval_problem(record) {
    let ti = int_of(record.time_interval);
    let mi = num(record.meter_interval);
    if (ti == () || ti == 0) && (mi == () || mi == 0.0) && record.next_due_date_override == () && record.next_due_meter_override == () {
        return "Set a time interval, a meter interval, or both";
    }
    if ti != () && ti < 0 { return "The time interval must be above 0"; }
    if mi != () && mi < 0.0 { return "The meter interval must be above 0"; }
    let ts = int_of(record.time_due_soon);
    if ti != () && ti > 0 && ts != () && ts > 0
        && in_days(ts, record.time_due_soon_unit ?? "weeks") >= in_days(ti, record.time_unit ?? "months") {
        return "The due-soon threshold must be shorter than the interval";
    }
    let ms = num(record.meter_due_soon);
    if mi != () && mi > 0.0 && ms != () && ms >= mi { return "The due-soon threshold must be shorter than the interval"; }
    ""
}

// The latest non-void primary reading of a vehicle, or ().
fn current_meter(readings, vehicle) {
    let r = readings.where("vehicle", vehicle).where("is_secondary", false).where("void", false)
        .sort("date", "desc").sort("value", "desc").first();
    if r == () { () } else { r.value }
}

// "Every 1 month or 6,400 km", for messages.
fn interval_text(r, unit) {
    let parts = [];
    let ti = int_of(r.time_interval);
    if ti != () && ti > 0 {
        let u = r.time_unit ?? "months";
        if ti == 1 { u = u.sub_string(0, u.len() - 1); }
        parts.push(`${ti} ${u}`);
    }
    let mi = num(r.meter_interval);
    if mi != () && mi > 0.0 { parts.push(`${mi.to_int()} ${unit ?? "km"}`); }
    "Every " + parts.reduce(|acc, x| if acc == () { x } else { acc + " or " + x })
}
