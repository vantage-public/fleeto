// A group-limited manager writes rows only for vehicles in their groups (security review).
// The role rule (datasource/fleeto.yaml) already confines every write to the rows it shows, but
// a rule script can't read a vehicle's group when a row is written, and SurrealDB takes no
// relation rules, so its refusal reads "record does not belong to this set". Every
// vehicle-scoped table's `validate` hook (normalise has no table()) calls this for a clear refusal:
//   import "scope" as sc;
//   let sp = sc::vehicle_problem(table("vehicle"), record, session);
//   if sp != "" { throw sp; }
// It reads the session as the rule does, failing closed: a limited manager whose group ids are
// missing writes for no vehicle. A new vehicle-scoped table adds the same three lines.

// Why this session can't write `record` for its vehicle, or "".
fn vehicle_problem(vehicles, record, session) {
    if session == () || session.role != "manager" { return ""; }
    if record.vehicle == () || record.vehicle == "" { return ""; }
    let ids = if session.group_ids == () { "" } else { session.group_ids.to_string() };
    if session.limited != "yes" && ids == "" { return ""; }
    let refuse = "That vehicle isn't in your groups";
    if ids == "" { return refuse; }
    let v = vehicles.get(record.vehicle.to_string());
    if v == () { v = vehicles.get(bare(record.vehicle)); }
    if v == () || v.group == () { return refuse; }
    let g = bare(v.group);
    for x in ids.split(",") {
        if bare(x) == g { return ""; }
    }
    refuse
}

fn bare(id) {
    let s = id.to_string();
    s.trim();
    let i = s.index_of(":");
    if i < 0 { s } else { s.sub_string(i + 1) }
}
