// Shared save-time helpers for table hooks.

// Fills created_at / source on insert and updated_at on every write.
// Call from `normalise`: `import "stamp" as s; s::stamp(record, op, now())`.
fn stamp(record, op, at) {
    if op == "insert" || record.created_at == () {
        if record.created_at == () { record.created_at = at; }
    }
    if record.source == () || record.source == "" { record.source = "fleeto"; }
    record.updated_at = at;
    record
}

// The group's text path ("Florida / Tampa") from its parent's stored path, as
// #{ path, error }: the hook throws `error` when it isn't "" (a throw inside a module
// function reaches the caller as a hook failure, not a refusal).
// `groups` is `table("vehicle_group")`; `self_id` is () on insert.
fn group_path(groups, parent, name, self_id) {
    if parent == () || parent == "" { return #{ path: name, error: "" }; }
    if self_id != () && is_descendant(groups, parent, self_id) {
        return #{ path: name, error: "A group can't be its own parent or sit under one of its own subgroups" };
    }
    let p = find(groups, parent);
    if p == () { return #{ path: name, error: "The parent group doesn't exist" }; }
    let base = if p.path == () || p.path == "" { p.name } else { p.path };
    #{ path: `${base} / ${name}`, error: "" }
}

// A record id as its bare key ("vehicle_group:f11" -> "f11"): SurrealDB takes either form,
// the in-memory store of scenario tests only the bare key.
fn bare(id) {
    let s = id.to_string();
    let i = s.index_of(":");
    if i < 0 { s } else { s.sub_string(i + 1) }
}

// The group row by id in either form, or ().
fn find(groups, id) {
    let g = groups.get(id.to_string());
    if g == () { g = groups.get(bare(id)); }
    g
}

// true when `candidate` is `ancestor` or lies below it.
fn is_descendant(groups, candidate, ancestor) {
    let cur = candidate;
    let hops = 0;
    while cur != () && cur != "" && hops < 20 {
        if bare(cur) == bare(ancestor) { return true; }
        let g = find(groups, cur);
        if g == () { return false; }
        cur = g.parent;
        hops += 1;
    }
    false
}
