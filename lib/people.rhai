// People: contacts and their sign-ins. Used by table/contact.yaml, table/app_user.yaml and the
// contact actions. Functions return a message ("" when fine); the caller throws it (a throw
// inside a module function reaches the caller as a hook failure, not a refusal).

// trim() changes the string in place and returns nothing, so trim a copy first.
fn blank(v) {
    if v == () { return true; }
    let s = v.to_string();
    s.trim();
    s == ""
}

// "Jacob Silva": first, middle and last name joined.
fn full_name(c) {
    let parts = [];
    for k in ["first_name", "middle_name", "last_name"] {
        if !blank(c[k]) { parts += [c[k].to_string()]; }
    }
    parts.reduce(|acc, p| if acc == () { p } else { acc + " " + p })
}

fn active_admin(u) { u.role == "admin" && u.status != "disabled" }

// Why this sign-in change is refused, or "". `stored` is () on insert.
fn user_problem(users, record, stored) {
    if stored == () || !active_admin(stored) || active_admin(record) { return ""; }
    let others = users.where("role", "admin").list()
        .filter(|u| active_admin(u) && u.id.to_string() != stored.id.to_string());
    if others.len() == 0 { return "Keep at least one active admin"; }
    ""
}

// Why a contact can't be saved, or "". `stored` is () on insert.
fn contact_problem(record, stored) {
    if blank(record.first_name) { return "Enter a first name"; }
    // A re-import (a new fleetio_synced_at) may refresh an archived contact.
    if stored != () && stored.archived_at != () && record.fleetio_synced_at == stored.fleetio_synced_at {
        // Only archiving / restoring changes an archived contact.
        for k in record.keys() {
            if ["archived_at", "updated_at", "fleetio_synced_at"].contains(k) { continue; }
            if record[k] != stored[k] { return "This contact is archived. Restore it to make changes."; }
        }
    }
    ""
}
