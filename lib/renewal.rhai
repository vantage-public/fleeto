// Renewal rules (chunk 08), shared by table/renewal.yaml, table/renewal_type.yaml and the
// renew / notify_renewal actions. The status is lib/reminder.rhai status() (a renewal has
// active, next_due_date and due_soon_date like a service reminder).
// agents/chunks/08-renewals/notes/renewals.md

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

fn person(c) {
    if c == () { return "this contact"; }
    let parts = [];
    for p in [c.first_name, c.last_name] { if p != () && p != "" { parts.push(p); } }
    parts.reduce(|acc, x| if acc == () { x } else { acc + " " + x }) ?? "this contact"
}

fn article(word) {
    let w = word.to_lower();
    if ["a", "e", "i", "o", "u"].contains(w.sub_string(0, 1)) { "an" } else { "a" }
}

// The name of a renewal's vehicle or contact.
fn subject_name(t, r) {
    if !blank(r.vehicle) {
        let v = find(t.vehicles, r.vehicle);
        return if v == () { "This vehicle" } else { v.name };
    }
    person(find(t.contacts, r.contact))
}

// Why a renewal can't be saved, or "". `t`: renewals, types, vehicles, contacts. `stored` () on
// insert.
fn problem(t, record, stored) {
    let ty = find(t.types, record.renewal_type);
    if ty == () { return "Pick a renewal type"; }
    if ty.applies_to == "vehicle" {
        if blank(record.vehicle) { return `${ty.name} is a vehicle renewal: pick a vehicle`; }
        if !blank(record.contact) { return `${ty.name} is a vehicle renewal: remove the contact`; }
    } else {
        if blank(record.contact) { return `${ty.name} is a contact renewal: pick a contact`; }
        if !blank(record.vehicle) { return `${ty.name} is a contact renewal: remove the vehicle`; }
    }
    if blank(record.next_due_date) { return "Pick a due date"; }
    if record.due_soon != () && record.due_soon.to_int() < 0 { return "The due-soon threshold can't be negative"; }
    let name = subject_name(t, record);
    if stored == () && record.source != "fleetio" {
        let s = if ty.applies_to == "vehicle" { find(t.vehicles, record.vehicle) } else { find(t.contacts, record.contact) };
        if s == () { return if ty.applies_to == "vehicle" { "That vehicle doesn't exist" } else { "That contact doesn't exist" }; }
        if s.archived_at != () { return `${name} is archived`; }
    }
    // Fleetio's rows are taken as Fleetio has them
    if record.active != false && record.source != "fleetio" {
        let me = if stored == () { "" } else { bare(stored.id) };
        let col = if ty.applies_to == "vehicle" { "vehicle" } else { "contact" };
        for o in t.renewals.where(col, record[col]).list() {
            if bare(o.id) == me || o.active == false || bare(o.renewal_type) != bare(ty.id) { continue; }
            return `${name} already has ${article(ty.name)} ${ty.name} renewal`;
        }
    }
    ""
}

// "29 Dec 2026"
fn day(d) { date(d).format("%d %b %Y") }

// "in 14 days", "today", "5 days overdue"
fn days_text(d) {
    let n = days_between(today(), date(d).start_of_day());
    if n == 0 { "today" } else if n == 1 { "tomorrow" } else if n > 0 { `in ${n} days` }
    else if n == -1 { "1 day overdue" } else { `${-n} days overdue` }
}
