// Documents and photos on records (chunk 11), shared by the attachment actions, the table hook
// and the import. agents/chunks/11-documents/notes/attachments.md, attachment-import.md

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

fn find(tbl, id) {
    if blank(id) { return (); }
    let r = tbl.get(id.to_string());
    if r == () { r = tbl.get(bare(id)); }
    r
}

// The tables a file can belong to: one column each on attachment. A later chunk adds its table
// here and its column on table/attachment.yaml, nothing else.
fn subjects() { ["vehicle", "contact", "vendor", "issue", "work_order", "service_entry", "fuel_entry",
                 "charging_entry", "inspection", "part", "purchase_order"] }

// Subjects that have a main photo (their picture in lists and headers).
fn photo_subjects() { ["vehicle", "contact", "part"] }

fn max_size() { 20971520 }

fn accepted_types() {
    ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif",
     "application/pdf", "text/plain", "text/csv", "application/msword",
     "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
     "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
     "application/vnd.oasis.opendocument.text", "application/vnd.oasis.opendocument.spreadsheet"]
}

// The subject column for a record id ("issue:f21073634" -> "issue"), or the refusal.
// Returns #{ column, error }.
fn subject_column(record_id) {
    let s = if record_id == () { "" } else { record_id.to_string() };
    let i = s.index_of(":");
    if i <= 0 { return #{ column: (), error: "Pick the record to attach the file to" }; }
    let t = s.sub_string(0, i);
    if !subjects().contains(t) {
        let words = t;
        words.replace("_", " ");
        return #{ column: (), error: `Files can't be attached to a ${words}` };
    }
    #{ column: t, error: "" }
}

// The set subject of a row: #{ column, id }, or () when none is set.
fn subject_of(record) {
    for c in subjects() {
        if !blank(record[c]) { return #{ column: c, id: record[c] }; }
    }
    ()
}

// The vehicle a file belongs to (for the managers' group rule) and, for an inspection, the
// inspector's key. `tbl`: the subject's table, read only when the subject has a vehicle.
fn has_vehicle(column) { ["issue", "work_order", "service_entry", "fuel_entry", "charging_entry", "inspection"].contains(column) }

fn scope_of(tbl, column, id) {
    let out = #{ vehicle: (), inspector_key: "" };
    if column == "vehicle" { out.vehicle = id; return out; }
    if !has_vehicle(column) { return out; }
    let r = find(tbl, id);
    if r == () { return out; }
    out.vehicle = r.vehicle;
    if column == "inspection" { out.inspector_key = r.inspector_key ?? ""; }
    out
}

// A new attachment row, completed and checked: kind from the content type, the subject's type,
// vehicle and inspector key, defaults and stamps. The table has no hooks (a hook would be handed
// the file's bytes on every put_file, and scripts hold at most 1 MB), so every writer calls this:
// the upload actions and the import. `subject_tbl` is the subject's table (read for its vehicle).
// Returns #{ row, error }.
fn prepare(subject_tbl, row) {
    let subj = subject_of(row);
    let n = 0;
    for c in subjects() { if !blank(row[c]) { n += 1; } }
    if n != 1 || subj == () { return #{ row: row, error: "Attach the file to one record" }; }
    if blank(row.name) { return #{ row: row, error: "Enter a name" }; }
    if row.size != () && row.size > max_size() { return #{ row: row, error: "Files up to 20 MB" }; }
    let ct = if row.content_type == () { "application/octet-stream" } else { row.content_type.to_lower() };
    row.content_type = ct;
    row.kind = if ct.starts_with("image/") { "photo" } else { "document" };
    row.subject_type = subj.column;
    let scope = scope_of(subject_tbl, subj.column, subj.id);
    if scope.vehicle != () { row.scope_vehicle = scope.vehicle; }
    row.inspector_key = scope.inspector_key;
    if row.state == () { row.state = "pending"; }
    if row.is_main == () { row.is_main = false; }
    if row.attempts == () { row.attempts = 0; }
    if row.source == () { row.source = "fleeto"; }
    if row.created_at == () { row.created_at = now(); }
    row.updated_at = now();
    #{ row: row, error: "" }
}

// After a file's bytes are in: checks the size against the announced one, marks it ready,
// makes a thumbnail for a photo (ImageMagick may be missing: then none), and makes the first
// photo of a vehicle, contact or part its main photo. `files` is table("attachment"). The
// caller renders the thumbnail when `needs_thumb` (actions.render_thumbnail, in a try).
// Returns #{ state, error, needs_thumb }.
fn finish(files, id) {
    let a = files.where("id", id).first();
    if a == () { return #{ state: (), error: "No such upload", needs_thumb: false }; }
    let head = files.action("head", #{ id: a.id, column: "file" });
    if head == () { return #{ state: (), error: "Nothing was uploaded yet", needs_thumb: false }; }
    if a.size != () && a.size > 0 && head.size != a.size {
        let msg = `The upload is ${head.size} bytes, not ${a.size}`;
        files.patch(a.id, #{ state: "failed", error: msg });
        return #{ state: "failed", error: "", needs_thumb: false };
    }
    if head.size > max_size() {
        files.patch(a.id, #{ state: "failed", error: "Files up to 20 MB" });
        return #{ state: "failed", error: "", needs_thumb: false };
    }
    let p = #{ state: "ready", size: head.size, error: (), fleetio_file_url: () };
    files.patch(a.id, p);
    if a.kind == "photo" {
        let subj = subject_of(a);
        if subj != () && photo_subjects().contains(subj.column)
           && files.where(subj.column, subj.id).where("is_main", true).count() == 0 {
            files.patch(a.id, #{ is_main: true });
        }
    }
    #{ state: "ready", error: "", needs_thumb: a.kind == "photo" }
}

// May the session change (rename, delete) this file? Admins and managers any; everyone else
// their own uploads.
fn may_change(a, role, me) {
    if role == "admin" || role == "manager" { return true; }
    me != "" && bare(a.uploaded_by) == me
}

// The handle at the end of a Fleetio file URL (".../uWfDLZKJTfOXjDiuu6Ei?policy=..." ->
// "uWfDLZKJTfOXjDiuu6Ei"), to match a record's default image with one of its images.
fn fleetio_handle(url) {
    if blank(url) { return ""; }
    let s = url.to_string();
    let q = s.index_of("?");
    if q >= 0 { s = s.sub_string(0, q); }
    let parts = s.split("/");
    if parts.len() == 0 { "" } else { parts[parts.len() - 1] }
}
