// Comments and timeline events (chunk 05): one nullable link per commentable table. Later
// chunks add their column here and in table/comment.yaml, nothing else.
// agents/chunks/05-issues/notes/comments-and-labels.md

fn parents() { ["issue", "vehicle", "fuel_entry", "charging_entry", "expense_entry", "contact", "vendor", "work_order", "service_entry", "service_reminder", "renewal", "inspection", "part", "purchase_order"] }

// Why a comment can't be saved, or "".
fn problem(record, stored) {
    if stored != () && stored.kind == "event" && record.body != stored.body {
        return "Timeline events can't be changed";
    }
    if record.body == () || record.body == "" { return "Write a comment"; }
    let n = 0;
    for p in parents() { if record[p] != () && record[p] != "" { n += 1; } }
    if n != 1 { return "A comment belongs to exactly one record"; }
    ""
}

// A timeline event row for an issue ("resolved this issue"), by the session's person.
fn event(issue_id, body, author) {
    let e = #{ kind: "event", body: body, issue: issue_id, created_at: now() };
    if author != () && author != "" { e.author = author; }
    e
}
