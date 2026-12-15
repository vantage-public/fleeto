// Meter reading rules, used by table/meter_entry.yaml `validate`.

fn show(v) {
    let f = v.to_float();
    if f == f.floor() { f.to_int().to_string() } else { f.to_string() }
}

// Why a non-void reading goes backwards, or "" when it is fine: lower than a reading dated on
// or before it, or higher than a reading dated after it (same vehicle, same meter). Imported
// Fleetio history is taken as Fleetio recorded it. The hook throws the message (a throw inside
// a module function reaches the caller as a hook failure, not a refusal).
fn reading_problem(entries, record, self_id) {
    if record["void"] == true { return ""; }
    if record.source == "fleetio" { return ""; }
    let sec = record.is_secondary == true;
    let me = if self_id == () { "" } else { self_id.to_string() };

    let earlier = entries.where("vehicle", record.vehicle).where("is_secondary", sec)
        .where("void", false).where("date", "<=", record.date)
        .sort("value", "desc").limit(2).list();
    for e in earlier {
        if e.id.to_string() == me { continue; }
        if e.value.to_float() > record.value.to_float() {
            return `The reading ${show(record.value)} is lower than ${show(e.value)} recorded on ${e.date}. Enter a higher reading, or mark this one void.`;
        }
        break;
    }

    let later = entries.where("vehicle", record.vehicle).where("is_secondary", sec)
        .where("void", false).where("date", ">", record.date)
        .sort("value", "asc").limit(2).list();
    for e in later {
        if e.id.to_string() == me { continue; }
        if e.value.to_float() < record.value.to_float() {
            return `The reading ${show(record.value)} is higher than ${show(e.value)} recorded later, on ${e.date}. Check the date and reading, or mark this one void.`;
        }
        break;
    }
    ""
}
