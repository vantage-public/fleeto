// Parts and inventory (chunk 10), shared by the stock, work order and purchase order actions.
// agents/chunks/10-parts/notes/parts-and-locations.md, inventory.md, purchase-orders.md
//
// Stock is the journal: every change of a location's stock is one inventory_entry written by
// post_entry() (the import is the only other writer). On hand is the sum of a stock row's
// entries. `t` is a map of table handles the action builds:
//   parts, stocks, locations, journal (inventory_entry), notifications, contacts, users (app_user),
//   items (work_order_item), purchase_orders, po_lines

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

// The map without its empty entries: a write sends () as NULL, which a record link refuses.
fn compact(m) {
    let out = #{};
    for k in m.keys() { if m[k] != () { out[k] = m[k]; } }
    out
}

// Fixed metric units (Q-10-7).
fn units() { ["each", "set", "pair", "litre", "metre", "kg", "tube", "box"] }

// The short symbol after a quantity: "10 L", "3 m", "4" (each).
fn unit_symbol(unit) {
    switch unit {
        "litre" => " L",
        "metre" => " m",
        "kg" => " kg",
        "set" => " sets",
        "pair" => " pairs",
        "tube" => " tubes",
        "box" => " boxes",
        _ => ""
    }
}

fn show(v) {
    let f = num(v) ?? 0.0;
    let r = (f * 1000.0).round() / 1000.0;
    if r == r.floor() { r.to_int().to_string() } else { r.to_string() }
}

fn qty(q, unit) { `${show(q)}${unit_symbol(unit)}` }

// The key of the stock row of a part at a location: part_stock:<part key>_<location key>.
fn stock_key(part_id, location_id) { `${bare(part_id)}_${bare(location_id)}` }

// The stock row's on hand: the sum of its entries.
fn on_hand(entries, stock_id) {
    let total = 0.0;
    for e in entries.where("stock", stock_id).list() { total += num(e.quantity) ?? 0.0; }
    (total * 1000.0).round() / 1000.0
}

// Fleetio's measurement units -> ours: #{ unit, factor } (quantities × factor, costs ÷ factor).
fn unit_map(name) {
    let n = if name == () { "" } else { name.to_lower() };
    switch n {
        "each" | "ea" | "" => #{ unit: "each", factor: 1.0 },
        "set" => #{ unit: "set", factor: 1.0 },
        "pair" => #{ unit: "pair", factor: 1.0 },
        "tube" => #{ unit: "tube", factor: 1.0 },
        "box" => #{ unit: "box", factor: 1.0 },
        "quart" | "qt" => #{ unit: "litre", factor: 0.946353 },
        "gallon" | "gal" => #{ unit: "litre", factor: 3.785411784 },
        "liter" | "litre" | "l" => #{ unit: "litre", factor: 1.0 },
        "foot" | "ft" => #{ unit: "metre", factor: 0.3048 },
        "inch" | "in" => #{ unit: "metre", factor: 0.0254 },
        "meter" | "metre" | "m" => #{ unit: "metre", factor: 1.0 },
        "pound" | "lb" => #{ unit: "kg", factor: 0.45359237 },
        "kilogram" | "kg" => #{ unit: "kg", factor: 1.0 },
        _ => #{ unit: "each", factor: 1.0, unknown: true }
    }
}

// Books `quantity` (signed, in the part's unit) into or out of a stock row. The one place stock
// changes: refuses an inactive location (except work order returns) and a balance below zero,
// writes the entry with the balance it produced, and tells admins and managers when the row
// just fell to or below its reorder point. `fields`: reason, unit_cost, note, transfer_location,
// work_order, work_order_item, purchase_order, purchase_order_line. Returns #{ entry, on_hand,
// error }.
fn post_entry(t, stock_id, quantity, kind, fields, actor) {
    let err = |msg| #{ entry: (), on_hand: (), error: msg };
    let s = find(t.stocks, stock_id);
    if s == () { return err.call("That stock row doesn't exist"); }
    let p = find(t.parts, s.part);
    let loc = find(t.locations, s.location);
    if p == () || loc == () { return err.call("That stock row has no part or location"); }
    let q = num(quantity);
    if q == () || q == 0.0 { return err.call("Enter a quantity other than 0"); }
    let returning = kind == "work_order" && q > 0.0;
    if s.active == false && !returning { return err.call(`${loc.name} no longer stocks ${p.number}`); }
    if loc.archived_at != () && !returning { return err.call(`${loc.name} is archived`); }
    let before = on_hand(t.journal, s.id);
    let after = ((before + q) * 1000.0).round() / 1000.0;
    if after < 0.0 {
        return err.call(`Only ${qty(before, p.unit)} of ${p.number} at ${loc.name}. Count the stock or take it from another location.`);
    }
    let row = #{ stock: s.id, part: p.id, location: loc.id, occurred_at: now(), kind: kind, quantity: q,
                 balance_after: after, source: "fleeto" };
    if !blank(actor) { row.created_by = actor; }
    for k in ["reason", "unit_cost", "note", "transfer_location", "work_order", "work_order_item", "purchase_order", "purchase_order_line"] {
        if fields.contains(k) && !blank(fields[k]) { row[k] = fields[k]; }
    }
    let id = t.journal.insert(row);
    // touch the stock row and the part, so open pages refresh their roll-ups (on hand,
    // available): a roll-up keeps its old number until its own row is written
    t.stocks.patch(s.id, #{ updated_at: now() });
    t.parts.patch(p.id, #{ updated_at: now() });
    // reorder alert: once, when this entry crossed the reorder point
    let rp = num(s.reorder_point);
    if rp != () && s.active != false && before > rp && after <= rp {
        import "notify" as nt;
        let maxq = num(s.max_quantity);
        let target = if maxq != () && maxq > rp { maxq } else { rp };
        let order = target - after;
        let msg = `${qty(after, p.unit)} on hand, reorder point ${qty(rp, p.unit)}.`;
        if order > 0.0 { msg += ` Order ${qty(order, p.unit)} to reach ${if maxq != () { "the max of " } else { "" }}${qty(target, p.unit)}.`; }
        for r in nt::recipients_for_parts(t.contacts) {
            nt::notify(#{ notifications: t.notifications, contacts: t.contacts }, #{
                recipient: r, kind: "part_low_stock", title: `${p.number} is low at ${loc.name}`, message: msg,
                link: `/parts/part:${bare(p.id)}`, part_stock: s.id, actor: actor, scheduled: false });
        }
    }
    #{ entry: id.to_string(), on_hand: after, error: "" }
}

// The stock row of a part at a location; made (active) when missing. Returns #{ stock, error }.
fn ensure_stock(t, part_id, location_id) {
    let k = stock_key(part_id, location_id);
    let s = find(t.stocks, k);
    if s == () {
        s = t.stocks.where("part", part_id).where("location", location_id).first();
    }
    if s != () {
        if s.active == false { t.stocks.patch(s.id, #{ active: true }); }
        return #{ stock: s.id, error: "" };
    }
    let loc = find(t.locations, location_id);
    if loc == () { return #{ stock: (), error: "That location doesn't exist" }; }
    if loc.archived_at != () { return #{ stock: (), error: `${loc.name} is archived` }; }
    let p = find(t.parts, part_id);
    if p == () { return #{ stock: (), error: "That part doesn't exist" }; }
    t.stocks.upsert(k, #{ part: p.id, location: loc.id, active: true, source: "fleeto" });
    #{ stock: `part_stock:${k}`, error: "" }
}

// ---------- work orders (06's save, completion and reopening) ----------

// Checks a work order part item's part and stock row and fills its defaults. `it` is the item
// map from save_work_order (part, stock, quantity, unit_cost, description); `is_new` when the
// item didn't exist before. Returns #{ item, error }.
fn check_part_item(t, it, is_new) {
    let p = if blank(it.part) { () } else { find(t.parts, it.part) };
    if !blank(it.part) && p == () { return #{ item: it, error: "That part doesn't exist" }; }
    if !blank(it.stock) {
        if p == () { return #{ item: it, error: "Pick a part for the location" }; }
        let s = find(t.stocks, it.stock);
        if s == () { return #{ item: it, error: "That stock location doesn't exist" }; }
        let loc = find(t.locations, s.location);
        if !same(s.part, p.id) { return #{ item: it, error: `${if loc == () { "That location" } else { loc.name }} doesn't stock ${p.number}` }; }
        it.stock = s.id;
    }
    if p != () {
        if is_new && p.archived_at != () { return #{ item: it, error: `${p.number} is archived` }; }
        it.part = p.id;
        if it.unit_cost == () { it.unit_cost = num(p.unit_cost); }
        if blank(it.description) { it.description = if blank(p.description) { p.number } else { `${p.number} ${p.description}` }; }
    }
    #{ item: it, error: "" }
}

// Takes the parts of a work order out of stock (on completion): one "Work order" entry per part
// item with a stock row that isn't consumed yet. Returns "" or the refusal.
fn consume_work_order(t, wo, actor) {
    for it in t.items.where("work_order", wo.id).list() {
        if it.kind != "part" || blank(it.stock) || it.consumed == true { continue; }
        let r = post_entry(t, it.stock, -(num(it.quantity) ?? 0.0), "work_order",
            #{ reason: "inventory_reason:used", unit_cost: it.unit_cost, work_order: wo.id, work_order_item: it.id,
               note: `Work order #${wo.number}` }, actor);
        if r.error != "" { return r.error; }
        t.items.patch(it.id, #{ consumed: true, inventory_entry: r.entry });
    }
    ""
}

// Books the parts of a reopened work order back in (its service entry was deleted).
fn return_work_order(t, wo, actor) {
    for it in t.items.where("work_order", wo.id).list() {
        if it.kind != "part" || blank(it.stock) || it.consumed != true { continue; }
        let r = post_entry(t, it.stock, num(it.quantity) ?? 0.0, "work_order",
            #{ reason: "inventory_reason:found", unit_cost: it.unit_cost, work_order: wo.id, work_order_item: it.id,
               note: `Returned: work order #${wo.number} reopened` }, actor);
        if r.error != "" { return r.error; }
        t.items.patch(it.id, #{ consumed: false, inventory_entry: () });
    }
    ""
}

// ---------- purchase orders ----------

fn po_label(po) { `PO-${po.number}` }

// The next purchase order number: Fleeto's own count up from 10001; imported ones keep
// Fleetio's numbers (as work orders and issues).
fn next_po_number(pos) {
    let top = pos.where("number", ">=", 10001).sort("number", "desc").first();
    if top == () || top.number == () { 10001 } else { top.number.to_int() + 1 }
}

fn received_of(entries, line_id) {
    let total = 0.0;
    for e in entries.where("purchase_order_line", line_id).list() { total += num(e.quantity) ?? 0.0; }
    total
}
