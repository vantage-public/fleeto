// Issue rules (chunk 05), shared by table/issue.yaml and the issue actions.
// agents/chunks/05-issues/notes/issues.md, faults.md, recalls.md

fn blank(v) {
    if v == () { return true; }
    let s = v.to_string();
    s.trim();
    s == ""
}

// Why an issue row can't be saved, or "". A resolved or closed issue is read-only until it is
// reopened; a Fleetio re-import may still refresh it.
fn save_problem(record, stored) {
    if blank(record.summary) { return "Enter a summary"; }
    if record.due_meter != () && record.due_meter.to_float() < 0.0 { return "The due meter can't be negative"; }
    if stored != () && stored.status != () && stored.status != "open" && record.status != "open" {
        let reimport = record.source == "fleetio" && record.fleetio_synced_at != stored.fleetio_synced_at;
        // chunk 09: deleting an inspection clears its links on the issues it opened
        let only_links = true;
        for k in record.keys() {
            if ["inspection", "inspection_answer", "updated_at"].contains(k) { continue; }
            if record[k] != stored[k] { only_links = false; break; }
        }
        if !reimport && !only_links { return `Issue #${stored.number} is ${stored.status}. Reopen it to make changes.`; }
    }
    ""
}

// The next issue number. Issues made in Fleeto count up from 10001 while imported ones keep
// Fleetio's numbers, so both systems can open issues during a gradual migration without taking
// the same number. (The same rule is in lib/service.rhai.)
fn next_number(issues) {
    let top = issues.where("number", ">=", 10001).sort("number", "desc").first();
    if top == () || top.number == () { 10001 } else { top.number.to_int() + 1 }
}

// The latest non-void primary reading of a vehicle, or ().
fn current_meter(readings, vehicle) {
    let r = readings.where("vehicle", vehicle).where("is_secondary", false).where("void", false)
        .sort("date", "desc").sort("value", "desc").first();
    if r == () { () } else { r.value }
}

// Moves the faults and the recall linked to an issue: resolve -> resolved / resolved,
// close -> ignored / acknowledged, reopen -> pending / open, delete -> open / needs_action
// (and unlinked).
fn move_linked(faults, recalls, issue_id, what) {
    let fs = switch what { "resolve" => "resolved", "close" => "ignored", "reopen" => "pending", _ => "open" };
    let rs = switch what { "resolve" => "resolved", "close" => "acknowledged", "reopen" => "open", _ => "needs_action" };
    for f in faults.where("issue", issue_id).list() {
        let p = #{ status: fs };
        if what == "delete" { p.issue = (); }
        faults.patch(f.id, p);
    }
    for r in recalls.where("issue", issue_id).list() {
        let p = #{ status: rs };
        if what == "delete" { p.issue = (); }
        recalls.patch(r.id, p);
    }
}

fn person_name(c) {
    if c == () { return "someone"; }
    let parts = [];
    for p in [c.first_name, c.last_name] { if p != () && p != "" { parts.push(p); } }
    parts.reduce(|acc, x| if acc == () { x } else { acc + " " + x }) ?? "someone"
}

fn id_list(v) {
    if v == () || v == "" { return []; }
    if type_of(v) == "array" { return v.filter(|x| x != () && x != "").map(|x| x.to_string()); }
    v.to_string().split(",").filter(|x| x != "")
}

fn bare(id) {
    let s = id.to_string();
    let i = s.index_of(":");
    if i < 0 { s } else { s.sub_string(i + 1) }
}

// Reports or edits an issue (save_issue, and issues made from faults and recalls). `t` holds
// table handles: issues, readings, assignees, labels, comments, contacts, vehicles, priorities.
// `actor` is the session's contact or (). Returns #{ issue, number, error } (error "" when it
// saved). Writes: the issue, its meter reading, the assignee and label links, timeline events.
fn save(t, args, actor) {
    let err = |msg| #{ issue: (), number: (), error: msg };
    if blank(args.vehicle) { return err.call("Pick a vehicle"); }
    let v = t.vehicles.get(args.vehicle.to_string());
    if v == () { return err.call("That vehicle doesn't exist"); }
    let editing = !blank(args.id);
    let old = if editing { t.issues.get(args.id.to_string()) } else { () };
    if editing && old == () { return err.call("That issue doesn't exist"); }
    if editing && old.status != "open" { return err.call(`Issue #${old.number} is ${old.status}. Reopen it to make changes.`); }
    if blank(args.summary) { return err.call("Enter a summary"); }
    if !editing && v.archived_at != () { return err.call("This vehicle is archived"); }

    let priority = args.priority;
    if blank(priority) {
        priority = if editing && old.priority != () { old.priority } else {
            let d = t.priorities.where("is_default", true).first();
            if d == () { () } else { d.id }
        };
    }
    // assignees: existing contacts that aren't archived
    let wanted = id_list(args.assignees);
    let people = #{};
    for cid in wanted {
        let c = t.contacts.get(cid);
        if c == () { return err.call("An assignee doesn't exist"); }
        if c.archived_at != () { return err.call(`${person_name(c)} is archived`); }
        people[bare(cid)] = c;
    }
    // the odometer at report time is a reading owned by the issue (01's reading rule)
    let when = if blank(args.reported_at) { if editing { old.reported_at } else { now().to_string() } } else { args.reported_at };
    let reading = if editing { t.readings.where("issue", old.id).first() } else { () };
    if args.meter != () {
        let r = #{ vehicle: v.id, date: when.to_string().sub_string(0, 10), value: args.meter.to_float(),
                   is_secondary: false, note: "Issue", source: "fleeto" };
        r["void"] = args.meter_void == true;
        let problem = reading_problem_of(t.readings, r, if reading == () { () } else { reading.id });
        if problem != "" { return err.call(problem); }
    }
    let summary = args.summary.to_string();
    summary.trim();
    let row = #{
        vehicle: v.id, priority: priority, summary: summary,
        description: if blank(args.description) { () } else { args.description },
        reported_at: when,
        meter: args.meter,
        due_date: if blank(args.due_date) { () } else { args.due_date.to_string().sub_string(0, 10) },
        due_meter: args.due_meter,
    };
    let id = ();
    let number = ();
    if editing {
        id = old.id;
        number = old.number;
        if !blank(args.reported_by) { row.reported_by = args.reported_by; }
        t.issues.patch(id, row);
    } else {
        number = next_number(t.issues);
        row.number = number;
        row.status = "open";
        row.origin = if blank(args.origin) { "manual" } else { args.origin };
        row.reported_by = if blank(args.reported_by) { actor } else { args.reported_by };
        for k in row.keys() { if row[k] == () { row.remove(k); } }
        id = t.issues.insert(row);
        t.comments.insert(event(id, "reported this issue", actor));
    }
    let r = ();
    if args.meter != () {
        r = #{ vehicle: v.id, date: when.to_string().sub_string(0, 10), value: args.meter.to_float(),
               is_secondary: false, note: `Issue #${number}`, issue: id, source: "fleeto" };
        r["void"] = args.meter_void == true;
    }
    // t.may_change_readings: false for technicians and drivers (readings are never changed in place)
    let problem = sync_reading_of(t.readings, reading, r, t.may_change_readings != false);
    if problem != "" { return err.call(problem); }
    // assignee links: replace the set; an event per person newly assigned
    if args.assignees != () || !editing {
        let have = #{};
        for a in t.assignees.where("issue", id).list() {
            let k = bare(a.contact);
            if people.contains(k) { have[k] = true; } else { t.assignees.delete(a.id); }
        }
        for k in people.keys() {
            if have.contains(k) { continue; }
            let c = people[k];
            t.assignees.insert(#{ issue: id, contact: c.id });
            t.comments.insert(event(id, `assigned ${person_name(c)}`, actor));
            // chunk 07: tell the person (not when they assigned themselves)
            if t.notifications != () {
                notify_of(#{ notifications: t.notifications, contacts: t.contacts }, #{
                    recipient: c.id, kind: "issue_assigned", title: `Issue #${number} assigned to you: ${summary}`,
                    link: `/issues/issue:${bare(id)}`, vehicle: v.id, issue: id, actor: actor, scheduled: false });
            }
        }
    }
    // label links: replace the set
    if args.labels != () {
        let want = #{};
        for l in id_list(args.labels) { want[bare(l)] = l; }
        let have = #{};
        for a in t.labels.where("issue", id).list() {
            let k = bare(a.label);
            if want.contains(k) { have[k] = true; } else { t.labels.delete(a.id); }
        }
        for k in want.keys() { if !have.contains(k) { t.labels.insert(#{ issue: id, label: want[k] }); } }
    }
    #{ issue: id.to_string(), number: number, error: "" }
}

fn notify_of(t, n) {
    import "notify" as nt;
    nt::notify(t, n)
}

// Resolves an open issue (resolve_issue by hand; chunk 06's work order and service entry
// completion). `t`: issues, comments, faults, recalls, readings, notifications, contacts,
// assignees. `how`: #{ note, event, when, meter, who, service_entry }; `event` is the timeline
// text. Its faults and recall become resolved; the reporter and assignees are told (07).
fn resolve(t, issue, how) {
    let when = how.when ?? now();
    let meter = if how.meter != () { how.meter } else { current_meter(t.readings, issue.vehicle) };
    let p = #{ status: "resolved", resolved_at: when, resolved_by: how.who, resolution_note: how.note, resolved_meter: meter };
    if how.service_entry != () { p.resolved_by_service_entry = how.service_entry; }
    t.issues.patch(issue.id, p);
    t.comments.insert(event(issue.id, how.event, how.who));
    move_linked(t.faults, t.recalls, issue.id, "resolve");
    if t.notifications != () {
        import "notify" as nt;
        nt::issue_changed(#{ notifications: t.notifications, contacts: t.contacts, assignees: t.assignees },
                          issue, "issue_resolved", how.note, how.who);
    }
}

fn sync_reading_of(readings, stored, r, may_change) {
    import "fuel" as f;
    f::sync_reading(readings, stored, r, may_change)
}

// 01's reading rule (lib/meter.rhai), reached from here.
fn reading_problem_of(readings, record, self_id) {
    import "meter" as m;
    m::reading_problem(readings, record, self_id)
}

fn event(issue_id, body, author) {
    let e = #{ kind: "event", body: body, issue: issue_id };
    if author != () && author != "" { e.author = author; }
    e
}

// The person acting: the session's contact, or () on the desktop.
fn actor(session) {
    if session.contact_id == () || session.contact_id == "" { () } else { session.contact_id }
}
