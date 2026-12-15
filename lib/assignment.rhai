// Vehicle assignment rules, shared by table/vehicle_assignment.yaml `validate` and the
// assign_vehicle / unassign_vehicle actions. Functions return a message ("" when fine).
// A start of () means "since always", an end of () means "open".

import "people" as p;

fn when(v) {
    if v == () || v == "" { return (); }
    if type_of(v) == "string" {
        let s = v;
        s.trim();
        // a form's "YYYY-MM-DD HH:MM" (or a web "YYYY-MM-DDTHH:MM") gets its seconds
        if s.len() == 16 { s = s.sub_string(0, 10) + " " + s.sub_string(11, 5) + ":00"; }
        return date(s);
    }
    date(v)
}

fn show(v) { if v == () { "always" } else { date(v).format("%d %b %Y %H:%M") } }

// true when the assignment covers the instant `at`.
fn covers(a, at) {
    let s = when(a.started_at);
    let e = when(a.ended_at);
    (s == () || s <= at) && (e == () || e > at)
}

// The vehicle's open assignment at `at` (other than `self_id`), or ().
fn open_at(assignments, vehicle, at, self_id) {
    let me = if self_id == () { "" } else { self_id.to_string() };
    for a in assignments.where("vehicle", vehicle).list() {
        if a.id.to_string() == me { continue; }
        if covers(a, at) { return a; }
    }
    ()
}

// Why this assignment can't be saved, or "". `t` is #{ assignments, contacts, vehicles }.
// Imported Fleetio history is taken as Fleetio recorded it.
fn problem(t, record, self_id) {
    if record.source == "fleetio" { return ""; }
    if record.vehicle == () || record.vehicle == "" { return "Pick the vehicle"; }
    if record.contact == () || record.contact == "" { return "Pick the operator"; }
    let c = t.contacts.get(record.contact.to_string());
    if c == () { return "That operator doesn't exist"; }
    let name = p::full_name(c);
    let v = t.vehicles.get(record.vehicle.to_string());
    if v == () { return "That vehicle doesn't exist"; }
    let s = when(record.started_at);
    let e = when(record.ended_at);
    if s != () && e != () && e <= s { return "The end must be after the start"; }
    if c.is_operator != true { return `${name} isn't an operator. Tick Operator on the contact first.`; }
    if c.archived_at != () && e == () { return `${name} is archived`; }
    if v.archived_at != () && e == () { return `${v.name} is archived`; }

    // No overlap with another assignment of the same vehicle; touching ends are fine.
    let me = if self_id == () { "" } else { self_id.to_string() };
    for a in t.assignments.where("vehicle", record.vehicle).list() {
        if a.id.to_string() == me { continue; }
        let other_s = when(a.started_at);
        let other_e = when(a.ended_at);
        let starts_before_other_ends = other_e == () || s == () || s < other_e;
        let other_starts_before_end = other_s == () || e == () || other_s < e;
        if starts_before_other_ends && other_starts_before_end {
            let other = t.contacts.get(a.contact.to_string());
            let who = if other == () { "someone else" } else { p::full_name(other) };
            let till = if other_e == () { "now on" } else { show(a.ended_at) };
            return `${v.name} is already assigned to ${who} from ${show(a.started_at)} to ${till}`;
        }
    }
    ""
}
