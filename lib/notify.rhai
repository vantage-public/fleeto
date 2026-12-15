// Notifications (chunk 07): the only code that writes `notification` rows. One row per
// recipient and fact; a channel delivers it later (action/send_notification.yaml: the app's
// bell now, email or SMS by replacing that one action).
// agents/chunks/07-reminders/notes/notifications.md

fn bare(id) {
    if id == () { return ""; }
    let s = id.to_string();
    let i = s.index_of(":");
    if i < 0 { s } else { s.sub_string(i + 1) }
}

// The web path of a record: "/issues/issue:f21072181" (the web app's routes take full ids).
fn path(route, table_name, id) {
    `/${route}/${table_name}:${bare(id)}`
}

fn find(tbl, id) {
    if id == () || id == "" { return (); }
    let r = tbl.get(id.to_string());
    if r == () { r = tbl.get(bare(id)); }
    r
}

// Writes one notification unless it is the actor's own doing (not for scheduled kinds), the
// recipient is archived or missing, or the same fact went to the same person today.
// `t`: notifications, contacts. `n`: recipient, kind, title, message, link, vehicle, issue,
// work_order, service_reminder, renewal, inspection_schedule (08/09), actor (the session's
// contact or ()), scheduled (bool).
// Returns true when a row was written.
fn notify(t, n) {
    if n.recipient == () || n.recipient == "" { return false; }
    if n.scheduled != true && n.actor != () && n.actor != "" && bare(n.actor) == bare(n.recipient) { return false; }
    let c = find(t.contacts, n.recipient);
    if c == () || c.archived_at != () { return false; }
    let subject = if n.issue != () { n.issue } else if n.work_order != () { n.work_order }
                  else if n.renewal != () { n.renewal } else if n.inspection_schedule != () { n.inspection_schedule }
                  else if n.part_stock != () { n.part_stock } else { n.service_reminder };
    let key = `${n.kind}:${bare(subject)}:${bare(n.recipient)}:${today().to_date_string()}`;
    if t.notifications.where("dedup_key", key).count() > 0 { return false; }
    let row = #{ recipient: c.id, kind: n.kind, title: n.title, dedup_key: key, created_at: now(), attempts: 0 };
    for k in ["message", "link", "vehicle", "issue", "work_order", "service_reminder", "renewal", "inspection_schedule", "part_stock"] {
        if n[k] != () && n[k] != "" { row[k] = n[k]; }
    }
    if n.scheduled != true && n.actor != () && n.actor != "" { row.actor = n.actor; }
    t.notifications.insert(row);
    true
}

// The people told about a vehicle's reminders: the contacts of active admins and managers; a
// manager limited to a group only for vehicles in that group or below it.
// `t`: users (app_user), groups (vehicle_group), vehicles.
fn recipients_for_vehicle(t, vehicle_id) {
    let v = find(t.vehicles, vehicle_id);
    let vpath = "";
    if v != () && v.group != () {
        let g = find(t.groups, v.group);
        if g != () { vpath = g.path ?? g.name ?? ""; }
    }
    let out = [];
    let seen = #{};
    for u in t.users.list() {
        if u.status == "disabled" || u.contact == () || u.contact == "" { continue; }
        if u.role != "admin" && u.role != "manager" { continue; }
        if u.role == "manager" && u.group != () && u.group != "" {
            let g = find(t.groups, u.group);
            if g == () { continue; }
            let gp = g.path ?? g.name ?? "";
            if vpath == "" || !(vpath == gp || vpath.starts_with(gp + " / ")) { continue; }
        }
        let k = bare(u.contact);
        if seen.contains(k) { continue; }
        seen[k] = true;
        out.push(u.contact);
    }
    out
}

// The reporter and assignees of an issue (for issue_resolved / issue_closed).
fn issue_people(assignees, issue) {
    let out = [];
    let seen = #{};
    if issue.reported_by != () && issue.reported_by != "" { out.push(issue.reported_by); seen[bare(issue.reported_by)] = true; }
    for a in assignees.where("issue", issue.id).list() {
        let k = bare(a.contact);
        if seen.contains(k) { continue; }
        seen[k] = true;
        out.push(a.contact);
    }
    out
}

// Tells the reporter and assignees that an issue was resolved or closed (`kind`
// issue_resolved / issue_closed). `t`: notifications, contacts, assignees.
fn issue_changed(t, issue, kind, note, actor) {
    let verb = if kind == "issue_closed" { "closed" } else { "resolved" };
    for p in issue_people(t.assignees, issue) {
        notify(t, #{ recipient: p, kind: kind, title: `Issue #${issue.number} ${verb}: ${issue.summary}`,
                     message: note, link: path("issues", "issue", issue.id), vehicle: issue.vehicle, issue: issue.id,
                     actor: actor, scheduled: false });
    }
}

// chunk 08: the people told about a contact's renewal (a licence, a medical card): the contact
// themselves when they have an active sign-in, every active admin, and the managers with no
// group or the contact's group (or one above it). `t`: users, groups, contacts.
fn recipients_for_contact(t, contact_id) {
    let c = find(t.contacts, contact_id);
    let cpath = "";
    if c != () && c.group != () {
        let g = find(t.groups, c.group);
        if g != () { cpath = g.path ?? g.name ?? ""; }
    }
    let out = [];
    let seen = #{};
    for u in t.users.list() {
        if u.status == "disabled" || u.contact == () || u.contact == "" { continue; }
        let mine = bare(u.contact) == bare(contact_id);
        if !mine && u.role != "admin" && u.role != "manager" { continue; }
        if !mine && u.role == "manager" && u.group != () && u.group != "" {
            let g = find(t.groups, u.group);
            if g == () { continue; }
            let gp = g.path ?? g.name ?? "";
            if cpath == "" || !(cpath == gp || cpath.starts_with(gp + " / ")) { continue; }
        }
        let k = bare(u.contact);
        if seen.contains(k) { continue; }
        seen[k] = true;
        out.push(u.contact);
    }
    out
}

// chunk 10: the people told about parts running low: contacts with an active admin or manager
// sign-in (parts belong to the company, so no group limit). Read through contact.user_role (an
// expression over app_user): a signed-in person's action can't open app_user itself.
// `contacts`: the contact table.
fn recipients_for_parts(contacts) {
    let out = [];
    for c in contacts.where("user_role", "in", ["admin", "manager"]).list() {
        if c.archived_at != () { continue; }
        out.push(c.id);
    }
    out
}

// chunk 09: the drivers a vehicle is assigned to right now (open assignments).
fn current_drivers(assignments, vehicle_id) {
    let out = [];
    for a in assignments.where("vehicle", vehicle_id).list() {
        let started = a.started_at == () || date(a.started_at) <= now();
        let open = a.ended_at == () || date(a.ended_at) > now();
        if started && open && a.contact != () { out.push(a.contact); }
    }
    out
}
