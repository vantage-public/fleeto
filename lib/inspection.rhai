// Inspection rules (chunk 09), shared by the inspection tables' hooks, the inspection actions,
// the import and the scenario tests: grading an answer, what stops a submission, the issue
// summary of a failure, a failure's status and a schedule's due date and status.
// agents/chunks/09-inspections/notes/

fn bare(id) {
    if id == () { return ""; }
    let s = id.to_string();
    let i = s.index_of(":");
    if i < 0 { s } else { s.sub_string(i + 1) }
}

fn blank(v) {
    if v == () { return true; }
    let s = v.to_string();
    s.trim();
    s == ""
}

// A row by id in either form ("vehicle:x" or "x"), or ().
fn find(tbl, id) {
    if blank(id) { return (); }
    let r = tbl.get(id.to_string());
    if r == () { r = tbl.get(bare(id)); }
    r
}

fn num(v) {
    if v == () || v == "" { return (); }
    if type_of(v) == "string" { return parse_float(v); }
    v.to_float()
}

// "2", "2.5"
fn show(v) {
    let f = num(v);
    if f == () { return ""; }
    if f == f.floor() { f.to_int().to_string() } else { f.to_string() }
}

// The non-blank lines of a choices text, trimmed.
fn lines(s) {
    if s == () { return []; }
    let out = [];
    for l in s.to_string().split("\n") {
        let x = l;
        x.trim();
        if x != "" { out.push(x); }
    }
    out
}

fn person(c) {
    if c == () { return "someone"; }
    let parts = [];
    for p in [c.first_name, c.last_name] { if p != () && p != "" { parts.push(p); } }
    parts.reduce(|acc, x| if acc == () { x } else { acc + " " + x }) ?? "someone"
}

// A list read leaves the bytes out: `has_file` (an expression column) says whether there are any.
fn has_file(a) { a.file != () || a.has_file == true || !blank(a.fleetio_file_url) }

fn answered(a) {
    !blank(a.value_text) || a.value_number != () || !blank(a.value_date) || has_file(a)
}

// pass / fail / na for an answer `a` of item `item` (the item's settings; the answer's own
// `kind`), or () while it is unanswered. A pass / fail item reads `a.choice` (pass, fail, na).
fn grade(item, a) {
    let kind = a.kind ?? item.kind;
    switch kind {
        "section" => (),
        "pass_fail" => {
            let c = a.choice;
            if blank(c) { () } else { c }
        }
        "number" => {
            let v = num(a.value_number);
            if v == () { return (); }
            let lo = num(item.min);
            let hi = num(item.max);
            if (lo != () && v < lo) || (hi != () && v > hi) { "fail" } else { "pass" }
        }
        "dropdown" => {
            if blank(a.value_text) { return (); }
            if lines(item.fail_choices).contains(a.value_text) { "fail" } else { "pass" }
        }
        "photo" => if has_file(a) { "pass" } else { () },
        _ => if answered(a) { "pass" } else { () }
    }
}

// The first reason one answer stops a submission, or "".
fn problem(item, a) {
    let kind = a.kind ?? item.kind;
    let label = a.label ?? item.label;
    if kind == "section" { return ""; }
    let empty = if kind == "pass_fail" { blank(a.result) } else if kind == "photo" { !has_file(a) }
                else if kind == "signature" { blank(a.value_text) && !has_file(a) } else { !answered(a) };
    if empty {
        if item.required == false { return ""; }
        return switch kind {
            "meter" => `Enter the ${label.to_lower()} reading`,
            "photo" => `Add the photo for ${label}`,
            "signature" => "Sign the inspection",
            _ => `Answer ${label}`
        };
    }
    let has_remark = !blank(a.remark) || has_file(a);
    if kind == "pass_fail" || kind == "number" || kind == "dropdown" {
        if a.result == "fail" && item.remark_on_fail == true && !has_remark { return `${label} failed: add a remark or a photo`; }
        if a.result == "pass" && item.remark_on_pass == true && !has_remark { return `${label} passed: add a remark or a photo`; }
    }
    ""
}

// "Lights: Fail — Left brake light out", "Tyre tread depth (mm): 2 (below 3)", "Fuel level: Low"
fn issue_summary(a, item) {
    let label = a.label ?? item.label;
    let kind = a.kind ?? item.kind;
    let answer = if kind == "number" {
        let v = num(a.value_number);
        let lo = if item == () { () } else { num(item.min) };
        let hi = if item == () { () } else { num(item.max) };
        let s = show(v);
        if v != () && lo != () && v < lo { s += ` (below ${show(lo)})`; }
        else if v != () && hi != () && v > hi { s += ` (above ${show(hi)})`; }
        s
    } else { a.value_text ?? "Fail" };
    let out = `${label}: ${answer}`;
    if !blank(a.remark) { out += ` — ${a.remark}`; }
    out
}

// needs_action, open_issue, acknowledged, resolved, or () for an answer that didn't fail.
// `issue` is the linked issue row, or () when there is none (or it wasn't read).
fn failure_status(a, issue) {
    if a.result != "fail" { return (); }
    if issue != () {
        return if issue.status == "open" { "open_issue" } else { "resolved" };
    }
    if !blank(a.issue) { return "open_issue"; }
    if !blank(a.acknowledged_at) { return "acknowledged"; }
    "needs_action"
}

// Why the form can't be used on the vehicle, or "". `t`: types (vehicle_type), groups.
fn form_problem(t, form, vehicle) {
    if form.archived_at != () { return `${form.title} is archived`; }
    if !blank(form.vehicle_type) && bare(form.vehicle_type) != bare(vehicle.vehicle_type) {
        let vt = find(t.types, vehicle.vehicle_type);
        let what = if vt == () { "this vehicle" } else { vt.name + "s" };
        return `${form.title} isn't used for ${what}`;
    }
    if !blank(form.group) {
        let fg = find(t.groups, form.group);
        let vg = if blank(vehicle.group) { () } else { find(t.groups, vehicle.group) };
        let fp = if fg == () { "" } else { fg.path ?? fg.name };
        let vp = if vg == () { "" } else { vg.path ?? vg.name };
        if fp != "" && !(vp == fp || vp.starts_with(fp + " / ")) { return `${form.title} isn't used for ${vehicle.name}'s group`; }
    }
    ""
}

// ---------- schedules ----------

// The next due date of a schedule: one interval after the last inspection, or after its start.
fn next_due(s) {
    import "reminder" as rm;
    let base = if !blank(s.last_inspected_on) { s.last_inspected_on } else if !blank(s.starts_on) { s.starts_on } else { () };
    if base == () || s.every == () { return (); }
    rm::add(base, s.every.to_int(), s.unit ?? "days")
}

// inactive, overdue (after the due day), due_soon (from due_soon_days before it, the due day
// included) or ok, on `day` (a date or date text). The `status` expression says the same.
fn schedule_status(s, day) {
    if s.active == false { return "inactive"; }
    if blank(s.next_due_date) { return "ok"; }
    let left = days_between(date(day).start_of_day(), date(s.next_due_date).start_of_day());
    if left < 0 { return "overdue"; }
    if left <= (s.due_soon_days ?? 0) { return "due_soon"; }
    "ok"
}

// Why a schedule can't be saved, or "". `t`: schedules, forms, vehicles, types, groups.
fn schedule_problem(t, record, stored) {
    if record.every == () || record.every.to_int() < 1 { return "Every must be at least 1"; }
    let f = find(t.forms, record.form);
    if f == () { return "Pick an inspection form"; }
    let v = find(t.vehicles, record.vehicle);
    if v == () { return "Pick a vehicle"; }
    if record.source != "fleetio" {
        if v.archived_at != () { return `${v.name} is archived`; }
        let p = form_problem(t, f, v);
        if p != "" { return p; }
    }
    let me = if stored == () { "" } else { bare(stored.id) };
    for o in t.schedules.where("vehicle", record.vehicle).list() {
        if bare(o.id) == me || bare(o.form) != bare(f.id) { continue; }
        return `${v.name} already has ${if ["a","e","i","o","u"].contains(f.title.to_lower().sub_string(0, 1)) { "an" } else { "a" }} ${f.title} schedule`;
    }
    ""
}

// ---------- form items ----------

// Why an item can't be saved, or "". `t`: items, forms.
fn item_problem(t, record, stored) {
    if blank(record.label) { return "Give the item a label"; }
    let label = record.label;
    if record.kind == "dropdown" {
        let cs = lines(record.choices);
        if cs.len() < 2 { return `${label} needs at least two choices`; }
        let seen = #{};
        for c in cs {
            if seen.contains(c) { return `${label} lists ${c} twice`; }
            seen[c] = true;
        }
        for c in lines(record.fail_choices) {
            if !cs.contains(c) { return `${c} isn't one of ${label}'s choices`; }
        }
    }
    if record.kind == "number" {
        let lo = num(record.min);
        let hi = num(record.max);
        if lo != () && hi != () && lo >= hi { return `The minimum of ${label} must be below its maximum`; }
    }
    if record.kind == "meter" && record.active != false {
        let me = if stored == () { "" } else { bare(stored.id) };
        for o in t.items.where("form", record.form).where("kind", "meter").list() {
            if bare(o.id) == me || o.active == false { continue; }
            let f = find(t.forms, record.form);
            return `${if f == () { "This form" } else { f.title }} already has a meter item`;
        }
    }
    ""
}
