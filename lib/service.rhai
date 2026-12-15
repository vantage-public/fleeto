// Work orders and service entries (chunk 06), shared by their actions.
// agents/chunks/06-service/notes/work-orders.md, work-order-completion.md, service-entries.md
//
// `t` is a map of table handles the action builds (helpers have no table() of their own):
//   work_orders, statuses, lines, items, wo_issues, entries, entry_lines, entry_issues, issues,
//   readings, vehicles, contacts, tasks, reminders, comments, notifications, faults, recalls,
//   assignees
// Each function returns a map with `error` ("" when it worked); the action fails with it, so
// its atomic transaction rolls back.

fn blank(v) {
    if v == () { return true; }
    let s = v.to_string();
    s.trim();
    s == ""
}

fn bare(id) {
    if id == () { return ""; }
    let s = id.to_string();
    let i = s.index_of(":");
    if i < 0 { s } else { s.sub_string(i + 1) }
}

fn same(a, b) { bare(a) == bare(b) && bare(a) != "" }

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

fn cents(x) { (x * 100.0).round() / 100.0 }

// A time typed on the desktop ("2026-12-15 13:00" or a date) as RFC 3339; other values as given.
fn ts(v) {
    if blank(v) { return (); }
    if type_of(v) != "string" { return v; }
    let s = v;
    s.trim();
    if s.len() == 10 { return `${s}T00:00:00Z`; }
    if s.len() == 16 && s.sub_string(10, 1) == " " { return `${s.sub_string(0, 10)}T${s.sub_string(11)}:00Z`; }
    s
}

fn time_keys() { ["issued_at", "scheduled_start_at", "started_at", "expected_completion_at", "completed_at"] }

fn day(v) {
    let s = v.to_string();
    if s.len() > 10 { s.sub_string(0, 10) } else { s }
}

fn show(v) {
    let f = v.to_float();
    if f == f.floor() { f.to_int().to_string() } else { f.to_string() }
}

fn id_list(v) {
    if v == () || v == "" { return []; }
    if type_of(v) == "array" { return v.filter(|x| x != () && x != "").map(|x| x.to_string()); }
    v.to_string().split(",").filter(|x| x != "")
}

fn person_name(c) {
    if c == () { return "someone"; }
    let parts = [];
    for p in [c.first_name, c.last_name] { if p != () && p != "" { parts.push(p); } }
    parts.reduce(|acc, x| if acc == () { x } else { acc + " " + x }) ?? "someone"
}

fn compact(m) {
    let out = #{};
    for k in m.keys() { if m[k] != () { out[k] = m[k]; } }
    out
}

// The one formula for work order and service entry totals (the `expr:` columns say the same
// in SurrealQL): tax applies after the discount, each amount rounded to cents.
fn totals(labor, parts, discount_type, discount_value, tax_type, tax_value) {
    let sub = cents(labor + parts);
    let dv = num(discount_value) ?? 0.0;
    let tv = num(tax_value) ?? 0.0;
    let disc = if discount_type == "fixed" { dv } else { cents(sub * dv / 100.0) };
    let tax = if tax_type == "fixed" { tv } else { cents((sub - disc) * tv / 100.0) };
    #{ subtotal: sub, discount_amount: disc, tax_amount: tax, total: cents(sub - disc + tax) }
}

// Why the discount or tax can't be saved, or "".
fn money_problem(r) {
    for k in [["discount_type", "discount_value"], ["tax_type", "tax_value"]] {
        let v = num(r[k[1]]);
        if v == () { continue; }
        if r[k[0]] == "fixed" {
            if v < 0.0 { return "A discount or tax can't be negative"; }
        } else if v < 0.0 || v > 100.0 { return "A percentage is between 0 and 100"; }
    }
    ""
}

fn event(col, id, body, author) {
    let e = #{ kind: "event", body: body, created_at: now() };
    e[col] = id;
    if !blank(author) { e.author = author; }
    e
}

fn reading_problem(readings, r, self_id) {
    import "meter" as m;
    m::reading_problem(readings, r, self_id)
}

fn sync_reading(readings, stored, r, may_change) {
    import "fuel" as f;
    f::sync_reading(readings, stored, r, may_change)
}

// ---------- work orders ----------

fn is_completed(t, wo) {
    let s = find(t.statuses, wo.status);
    s != () && s.is_completed == true
}

// Checks one line's items and fills each item's rate and amount. Returns #{ items, error }.
fn check_items(t, line) {
    let out = [];
    for it in (line.items ?? []) {
        let kind = it.kind ?? "labor";
        if kind != "labor" && kind != "part" { return #{ items: [], error: "An item is labour or a part" }; }
        let q = num(it.quantity);
        if q == () || q <= 0.0 { return #{ items: [], error: if kind == "labor" { "Enter hours above 0" } else { "Enter a quantity above 0" } }; }
        let rate = num(it.unit_cost);
        // chunk 10: a part from the catalogue, taken from a location's stock (or bought for the
        // job when no location is given); its cost and description default from the part
        let part = ();
        let stock = ();
        if kind == "part" && (!blank(it.part) || !blank(it.stock)) && t.contains("parts") {
            import "parts" as pt;
            let is_new = blank(it.part) || !(t.existing_parts ?? #{}).contains(bare(it.part));
            let pc = pt::check_part_item(t, #{ part: it.part, stock: it.stock, unit_cost: rate, description: it.description }, is_new);
            if pc.error != "" { return #{ items: [], error: pc.error }; }
            part = pc.item.part;
            stock = pc.item.stock;
            rate = num(pc.item.unit_cost);
            if blank(it.description) { it.description = pc.item.description; }
        }
        let c = ();
        if kind == "labor" && !blank(it.contact) {
            c = find(t.contacts, it.contact);
            if c == () { return #{ items: [], error: "That technician doesn't exist" }; }
            if rate == () { rate = num(c.hourly_labor_rate); }
        }
        if rate == () {
            return #{ items: [], error: if kind == "labor" { `Enter the hourly rate${if c == () { "" } else { " for " + person_name(c) }}` } else { "Enter the unit cost of each part" } };
        }
        if rate < 0.0 { return #{ items: [], error: if kind == "labor" { "The rate can't be negative" } else { "The unit cost can't be negative" } }; }
        out.push(compact(#{ kind: kind, contact: if c == () { () } else { c.id },
            description: if blank(it.description) { () } else { it.description },
            part: part, stock: stock, consumed: if kind == "part" { false } else { () },
            quantity: q, unit_cost: rate, amount: cents(q * rate) }));
    }
    #{ items: out, error: "" }
}

// The next work order number. Work orders made in Fleeto count up from 10001 while imported
// ones keep Fleetio's numbers, so both systems can create work orders during a gradual
// migration without taking the same number. (The same rule is in lib/issue.rhai.)
fn next_number(work_orders) {
    let top = work_orders.where("number", ">=", 10001).sort("number", "desc").first();
    if top == () || top.number == () { 10001 } else { top.number.to_int() + 1 }
}

// Creates or edits a work order (save_work_order). Lines, items and issue links are replaced
// by the lists given; the start odometer is the work order's own meter reading.
fn save_work_order(t, args, actor, may_change_readings) {
    let err = |msg| #{ work_order: (), number: (), error: msg };
    let editing = !blank(args.id);
    let old = if editing { find(t.work_orders, args.id) } else { () };
    if editing && old == () { return err.call("That work order doesn't exist"); }
    if editing && is_completed(t, old) { return err.call(`Work order #${old.number} is completed. Change its service entry instead.`); }
    let vid = if blank(args.vehicle) { if editing { old.vehicle } else { () } } else { args.vehicle };
    if blank(vid) { return err.call("Pick a vehicle"); }
    let v = find(t.vehicles, vid);
    if v == () { return err.call("That vehicle doesn't exist"); }
    if !editing && v.archived_at != () { return err.call("This vehicle is archived"); }
    let has = |k| args.contains(k);
    // chunk 10: parts already on this work order (an archived part may stay on it)
    if editing && t.contains("parts") {
        let ep = #{};
        for it in t.items.where("work_order", old.id).list() { if !blank(it.part) { ep[bare(it.part)] = true; } }
        t.existing_parts = ep;
    }

    // lines and their items
    let lines = [];
    let seen = #{};
    if has.call("lines") && args.lines != () {
        for l in args.lines {
            if blank(l.service_task) { return err.call("Pick a service task for each line"); }
            let task = find(t.tasks, l.service_task);
            if task == () { return err.call("That service task doesn't exist"); }
            if seen.contains(bare(task.id)) { return err.call(`${task.name} is on this work order twice`); }
            seen[bare(task.id)] = true;
            let ci = check_items(t, l);
            if ci.error != "" { return err.call(ci.error); }
            lines.push(#{ task: task, line: l, items: ci.items });
        }
    }
    // issues: open ones of this vehicle
    let issues = [];
    if has.call("issues") {
        for iid in id_list(args.issues) {
            let iss = find(t.issues, iid);
            if iss == () { return err.call("That issue doesn't exist"); }
            if !same(iss.vehicle, v.id) { return err.call(`Issue #${iss.number} is on another vehicle`); }
            let linked = editing && t.wo_issues.where("work_order", old.id).where("issue", iss.id).count() > 0;
            if iss.status != "open" && !linked { return err.call(`Issue #${iss.number} is not open`); }
            issues.push(iss);
        }
    }
    let row = #{};
    for k in ["repair_priority", "issued_at", "issued_by", "assigned_to", "vendor", "scheduled_start_at", "started_at",
              "expected_completion_at", "start_meter", "invoice_number", "po_number", "description",
              "discount_type", "discount_value", "tax_type", "tax_value"] {
        if has.call(k) { row[k] = if blank(args[k]) { () } else if time_keys().contains(k) { ts(args[k]) } else { args[k] }; }
    }
    row.vehicle = v.id;
    if !editing {
        if row.issued_at == () { row.issued_at = now(); }
        if row.issued_by == () { row.issued_by = actor; }
        if row.discount_type == () { row.discount_type = "percent"; }
        if row.tax_type == () { row.tax_type = "percent"; }
        if row.discount_value == () { row.discount_value = 0.0; }
        if row.tax_value == () { row.tax_value = 0.0; }
    }
    let merged = if editing { old + row } else { row };
    let mp = money_problem(merged);
    if mp != "" { return err.call(mp); }
    let start_meter = num(merged.start_meter);
    if start_meter != () && blank(merged.started_at) { return err.call("Enter the actual start date for the start odometer"); }
    if !blank(merged.assigned_to) {
        let a = find(t.contacts, merged.assigned_to);
        if a == () { return err.call("That person doesn't exist"); }
        if a.archived_at != () && !(editing && same(old.assigned_to, a.id)) { return err.call(`${person_name(a)} is archived`); }
    }
    let reading = if editing { t.readings.where("work_order", old.id).first() } else { () };
    let r = ();
    if start_meter != () {
        r = #{ vehicle: v.id, date: day(merged.started_at), value: start_meter, is_secondary: false, source: "fleeto" };
        r["void"] = args.start_meter_void == true;
        let p = reading_problem(t.readings, r, if reading == () { () } else { reading.id });
        if p != "" { return err.call(p); }
    }

    // writes
    let id = ();
    let number = ();
    if editing {
        id = old.id;
        number = old.number;
        t.work_orders.patch(id, row);
    } else {
        number = next_number(t.work_orders);
        row.number = number;
        let d = t.statuses.where("is_default", true).first();
        if d == () { d = t.statuses.sort("position", "asc").first(); }
        if d == () { return err.call("Add a work order status first (Settings)"); }
        row.status = d.id;
        id = t.work_orders.insert(compact(row));
        t.comments.insert(event("work_order", id, "created this work order", actor));
    }
    if r != () { r.note = `Work order #${number}`; r.work_order = id; }
    let p = sync_reading(t.readings, reading, r, may_change_readings);
    if p != "" { return err.call(p); }
    if has.call("lines") && args.lines != () {
        for it in t.items.where("work_order", id).list() { t.items.delete(it.id); }
        for l in t.lines.where("work_order", id).list() { t.lines.delete(l.id); }
        let pos = 0;
        for x in lines {
            let l = x.line;
            let lid = t.lines.insert(compact(#{ work_order: id, service_task: x.task.id, position: pos,
                description: if blank(l.description) { () } else { l.description },
                vmrs_system: if blank(l.vmrs_system) { x.task.vmrs_system } else { l.vmrs_system },
                vmrs_reason: if blank(l.vmrs_reason) { x.task.vmrs_reason } else { l.vmrs_reason },
                service_reminder: if blank(l.service_reminder) { () } else { l.service_reminder } }));
            for it in x.items {
                it.work_order = id;
                it.line = lid;
                t.items.insert(it);
                // touch the stock row so open pages refresh its allocation (chunk 10)
                if it.stock != () && t.contains("stocks") { t.stocks.patch(it.stock, #{ updated_at: now() }); }
            }
            pos += 1;
        }
    }
    if has.call("issues") {
        let want = #{};
        for iss in issues { want[bare(iss.id)] = iss; }
        let have = #{};
        for l in t.wo_issues.where("work_order", id).list() {
            let k = bare(l.issue);
            if want.contains(k) { have[k] = true; } else { t.wo_issues.delete(l.id); }
        }
        for k in want.keys() {
            if !have.contains(k) { t.wo_issues.insert(#{ work_order: id, issue: want[k].id, created_at: now() }); }
        }
    }
    // a new assignee hears about it (chunk 07), and the timeline says so
    let was = if editing { old.assigned_to } else { () };
    if !blank(merged.assigned_to) && !same(was, merged.assigned_to) {
        let a = find(t.contacts, merged.assigned_to);
        t.comments.insert(event("work_order", id, `assigned ${person_name(a)}`, actor));
        import "notify" as nt;
        nt::notify(#{ notifications: t.notifications, contacts: t.contacts }, #{
            recipient: a.id, kind: "work_order_assigned", title: `Work order #${number} on ${v.name} assigned to you`,
            link: `/work-orders/work_order:${bare(id)}`, vehicle: v.id, work_order: id, actor: actor, scheduled: false });
    }
    #{ work_order: id.to_string(), number: number, error: "" }
}

// Completes a work order: the service entry with the amounts frozen, then apply_service_entry.
// `how`: completed_at, completion_meter, meter_void, status (a completed status, optional).
fn complete_work_order(t, wo, how, actor, may_change_readings) {
    let err = |msg| #{ service_entry: (), error: msg };
    if is_completed(t, wo) || wo.service_entry != () { return err.call(`Work order #${wo.number} is already completed`); }
    let lines = t.lines.where("work_order", wo.id).sort("position", "asc").list();
    if lines.len() == 0 { return err.call("Add at least one service task before completing"); }
    let at = if blank(how.completed_at) { now() } else { ts(how.completed_at) };
    if !blank(wo.started_at) && date(at) < date(wo.started_at) { return err.call("The completion date can't be before the start"); }
    let meter = if num(how.completion_meter) != () { num(how.completion_meter) } else { num(wo.start_meter) };
    let status = if blank(how.status) { () } else { find(t.statuses, how.status) };
    if status == () || status.is_completed != true {
        status = t.statuses.where("is_completed", true).sort("position", "asc").first();
    }
    if status == () { return err.call("Add a completed work order status first (Settings)"); }
    let v = find(t.vehicles, wo.vehicle);
    let entry = compact(#{ vehicle: wo.vehicle, work_order: wo.id, vendor: wo.vendor, repair_priority: wo.repair_priority,
        started_at: wo.started_at, completed_at: at, meter: meter, reference: wo.invoice_number,
        general_notes: wo.description, discount_type: wo.discount_type ?? "percent", discount_value: num(wo.discount_value) ?? 0.0,
        tax_type: wo.tax_type ?? "percent", tax_value: num(wo.tax_value) ?? 0.0, source: "fleeto" });
    let eid = t.entries.insert(entry);
    for l in lines {
        let labor = 0.0;
        let parts = 0.0;
        for it in t.items.where("line", l.id).list() {
            if it.kind == "labor" { labor += num(it.amount) ?? 0.0; } else { parts += num(it.amount) ?? 0.0; }
        }
        t.entry_lines.insert(compact(#{ service_entry: eid, service_task: l.service_task, description: l.description,
            vmrs_system: l.vmrs_system, vmrs_reason: l.vmrs_reason, service_reminder: l.service_reminder,
            labor_cost: cents(labor), parts_cost: cents(parts) }));
    }
    for l in t.wo_issues.where("work_order", wo.id).list() {
        t.entry_issues.insert(#{ service_entry: eid, issue: l.issue, created_at: now() });
    }
    // chunk 10: the parts leave their locations' stock (refused, and nothing written, when a
    // location hasn't enough)
    if t.contains("parts") {
        import "parts" as pt;
        let p = pt::consume_work_order(t, wo, actor);
        if p != "" { return err.call(p); }
    }
    t.work_orders.patch(wo.id, #{ status: status.id, completed_at: at, completion_meter: meter, service_entry: eid });
    t.comments.insert(event("work_order", wo.id, "completed this work order", actor));
    let e = find(t.entries, eid);
    let p = apply_service_entry(t, e, #{ meter_void: how.meter_void == true,
        note: `Resolved by work order #${wo.number}`, event: `resolved this issue with work order #${wo.number}` },
        actor, may_change_readings);
    if p != "" { return err.call(p); }
    #{ service_entry: eid.to_string(), error: "" }
}

// ---------- service entries ----------

// After a service entry is saved (typed in, or made by a completed work order): its meter
// reading, its issues resolved, its reminders reset. Running it again is harmless.
// Returns "" or the refusal.
fn apply_service_entry(t, e, how, actor, may_change_readings) {
    let meter = num(e.meter);
    let when = e.completed_at;
    // the meter reading: not when the vehicle already has this reading that day (a work
    // order's start reading)
    let own = t.readings.where("service_entry", e.id).first();
    if meter != () {
        let dup = false;
        for r in t.readings.where("vehicle", e.vehicle).where("void", false).where("value", meter).list() {
            if day(r.date) == day(when) && !same(r.service_entry, e.id) { dup = true; }
        }
        if dup {
            if own != () {
                let p = sync_reading(t.readings, own, (), may_change_readings);
                if p != "" { return p; }
            }
        } else {
            let r = #{ vehicle: e.vehicle, date: day(when), value: meter, is_secondary: false, note: "Service entry",
                       service_entry: e.id, source: "fleeto" };
            r["void"] = how.meter_void == true;
            let p = reading_problem(t.readings, r, if own == () { () } else { own.id });
            if p != "" { return p; }
            p = sync_reading(t.readings, own, r, may_change_readings);
            if p != "" { return p; }
        }
    }
    // issues still open are resolved by this entry
    import "issue" as i;
    for l in t.entry_issues.where("service_entry", e.id).list() {
        let iss = find(t.issues, l.issue);
        if iss == () || iss.status != "open" { continue; }
        i::resolve(t, iss, #{ note: how.note, event: how.event, when: when, meter: meter, who: actor, service_entry: e.id });
    }
    // reminders count again from this entry; an older entry leaves them alone
    import "reminder" as rm;
    let done = date(when).start_of_day();
    for l in t.entry_lines.where("service_entry", e.id).list() {
        let r = if blank(l.service_reminder) { () } else { find(t.reminders, l.service_reminder) };
        if r == () {
            r = t.reminders.where("vehicle", e.vehicle).where("service_task", l.service_task).where("active", true).first();
        }
        if r == () { continue; }
        if r.base_date != () && done < date(r.base_date).start_of_day() { continue; }
        if same(r.last_service_entry, e.id) { continue; }
        let due_date = r.next_due_date;
        let due_meter = num(r.next_due_meter);
        let on_time = (due_date == () || done <= date(due_date)) && (due_meter == () || meter == () || meter <= due_meter);
        t.entry_lines.patch(l.id, compact(#{ service_reminder: r.id, reminder_due_date: due_date,
                                             reminder_due_meter: due_meter, on_time: on_time }));
        let p = #{ base_date: done, last_service_entry: e.id, snooze_until: (), next_due_date_override: (),
                   next_due_meter_override: (), notified_status: (), notified_at: () };
        if meter != () { p.base_meter = meter; }
        t.reminders.patch(r.id, p);
    }
    ""
}

// Creates or edits a service entry typed in directly (save_service_entry).
fn save_service_entry(t, args, actor, may_change_readings) {
    let err = |msg| #{ service_entry: (), error: msg };
    let editing = !blank(args.id);
    let old = if editing { find(t.entries, args.id) } else { () };
    if editing && old == () { return err.call("That service entry doesn't exist"); }
    let vid = if blank(args.vehicle) { if editing { old.vehicle } else { () } } else { args.vehicle };
    if blank(vid) { return err.call("Pick a vehicle"); }
    let v = find(t.vehicles, vid);
    if v == () { return err.call("That vehicle doesn't exist"); }
    if !editing && v.archived_at != () { return err.call("This vehicle is archived"); }
    let lines = [];
    let seen = #{};
    for l in (args.lines ?? []) {
        if blank(l.service_task) { return err.call("Pick a service task for each line"); }
        let task = find(t.tasks, l.service_task);
        if task == () { return err.call("That service task doesn't exist"); }
        if seen.contains(bare(task.id)) { return err.call(`${task.name} is on this service entry twice`); }
        seen[bare(task.id)] = true;
        let lc = num(l.labor_cost) ?? 0.0;
        let pc = num(l.parts_cost) ?? 0.0;
        if lc < 0.0 || pc < 0.0 { return err.call("Labour and parts can't be negative"); }
        lines.push(compact(#{ service_task: task.id, labor_cost: cents(lc), parts_cost: cents(pc),
            description: if blank(l.description) { () } else { l.description },
            vmrs_system: if blank(l.vmrs_system) { task.vmrs_system } else { l.vmrs_system },
            vmrs_reason: if blank(l.vmrs_reason) { task.vmrs_reason } else { l.vmrs_reason },
            service_reminder: if blank(l.service_reminder) { () } else { l.service_reminder } }));
    }
    if lines.len() == 0 && !(editing && args.lines == ()) { return err.call("Add at least one service task"); }
    let issues = [];
    for iid in id_list(args.issues) {
        let iss = find(t.issues, iid);
        if iss == () { return err.call("That issue doesn't exist"); }
        if !same(iss.vehicle, v.id) { return err.call(`Issue #${iss.number} is on another vehicle`); }
        let linked = editing && t.entry_issues.where("service_entry", old.id).where("issue", iss.id).count() > 0;
        if iss.status != "open" && !linked { return err.call(`Issue #${iss.number} is not open`); }
        issues.push(iss);
    }
    let row = #{ vehicle: v.id };
    for k in ["completed_at", "started_at", "meter", "vendor", "reference", "repair_priority", "general_notes",
              "discount_type", "discount_value", "tax_type", "tax_value"] {
        if args.contains(k) { row[k] = if blank(args[k]) { () } else if time_keys().contains(k) { ts(args[k]) } else { args[k] }; }
    }
    if !editing {
        if row.completed_at == () { row.completed_at = now(); }
        if row.discount_type == () { row.discount_type = "percent"; }
        if row.tax_type == () { row.tax_type = "percent"; }
        if row.discount_value == () { row.discount_value = 0.0; }
        if row.tax_value == () { row.tax_value = 0.0; }
    }
    let merged = if editing { old + row } else { row };
    if blank(merged.completed_at) { return err.call("Enter the completion date"); }
    let mp = money_problem(merged);
    if mp != "" { return err.call(mp); }
    let id = ();
    if editing {
        id = old.id;
        t.entries.patch(id, row);
    } else {
        id = t.entries.insert(compact(row));
    }
    if !(editing && args.lines == ()) {
        for l in t.entry_lines.where("service_entry", id).list() { t.entry_lines.delete(l.id); }
        for l in lines { l.service_entry = id; t.entry_lines.insert(l); }
    }
    if args.contains("issues") || !editing {
        for l in t.entry_issues.where("service_entry", id).list() { t.entry_issues.delete(l.id); }
        for iss in issues { t.entry_issues.insert(#{ service_entry: id, issue: iss.id, created_at: now() }); }
    }
    let e = find(t.entries, id);
    let label = `service entry of ${date(e.completed_at).format("%d %b %Y")}`;
    let p = apply_service_entry(t, e, #{ meter_void: args.meter_void == true, note: `Resolved by ${label}`,
        event: `resolved this issue with the ${label}` }, actor, may_change_readings);
    if p != "" { return err.call(p); }
    #{ service_entry: id.to_string(), error: "" }
}

// Deletes a service entry: its lines, links, comments and meter reading; the work order that
// made it goes back to its default status; reminders it reset count from the vehicle's
// previous entry with that task, or keep their base. Resolved issues stay resolved.
fn delete_service_entry(t, e) {
    for l in t.entry_lines.where("service_entry", e.id).list() { t.entry_lines.delete(l.id); }
    for l in t.entry_issues.where("service_entry", e.id).list() { t.entry_issues.delete(l.id); }
    for c in t.comments.where("service_entry", e.id).list() { t.comments.delete(c.id); }
    for r in t.readings.where("service_entry", e.id).list() { t.readings.delete(r.id); }
    for iss in t.issues.where("resolved_by_service_entry", e.id).list() { t.issues.patch(iss.id, #{ resolved_by_service_entry: () }); }
    if !blank(e.work_order) {
        let d = t.statuses.where("is_default", true).first();
        let p = #{ completed_at: (), service_entry: () };
        if d != () { p.status = d.id; }
        t.work_orders.patch(e.work_order, p);
        // chunk 10: its parts go back into stock, each with its own journal entry
        if t.contains("parts") {
            import "parts" as pt;
            let wo = find(t.work_orders, e.work_order);
            if wo != () {
                let r = pt::return_work_order(t, wo, t.actor);
                if r != "" { return r; }
            }
        }
    }
    for r in t.reminders.where("last_service_entry", e.id).list() {
        // the vehicle's latest other entry with this task
        let prev = ();
        for x in t.entries.where("vehicle", e.vehicle).sort("completed_at", "desc").list() {
            if same(x.id, e.id) { continue; }
            if t.entry_lines.where("service_entry", x.id).where("service_task", r.service_task).count() > 0 { prev = x; break; }
        }
        if prev == () { t.reminders.patch(r.id, #{ last_service_entry: () }); }
        else {
            let p = #{ last_service_entry: prev.id, base_date: date(prev.completed_at).start_of_day() };
            if prev.meter != () { p.base_meter = prev.meter; }
            t.reminders.patch(r.id, p);
        }
    }
    t.entries.delete(e.id);
    ""
}

// Deletes an open work order with its lines, items, issue links, comments and start reading.
fn delete_work_order(t, wo) {
    if is_completed(t, wo) || wo.service_entry != () { return "Work order #" + wo.number + " is completed. Delete its service entry first"; }
    for it in t.items.where("work_order", wo.id).list() { t.items.delete(it.id); }
    for l in t.lines.where("work_order", wo.id).list() { t.lines.delete(l.id); }
    for l in t.wo_issues.where("work_order", wo.id).list() { t.wo_issues.delete(l.id); }
    for c in t.comments.where("work_order", wo.id).list() { t.comments.delete(c.id); }
    for r in t.readings.where("work_order", wo.id).list() { t.readings.delete(r.id); }
    t.work_orders.delete(wo.id);
    ""
}
