// The cut-over check: is every import area over from Fleetio, so it can be switched off?
// (agents/chunks/12-dashboard/notes/cutover-check.md). Pure: check_cutover gathers the inputs.
//
// An area `a` is a map: area, label, here (rows of the area's tables with source "fleetio"),
// full_run (the area's latest import_run with scope "all" and full == true, as a map, or ()),
// running (bool), open_failures (int). `at` is () for the current (scenario) time, or a date.

fn plural(n, one, many) { if n == 1 { `1 ${one}` } else { `${n} ${many}` } }

fn area_verdict(a, at) {
    let t = if at == () { now() } else { date(at) };
    let run = a.full_run;
    let fleetio = if run == () { () } else { run.fetched };
    // a failed run's count isn't Fleetio's: compare counts only after a run that read everything
    let counted = run != () && run.status != "failed";
    let reasons = [];
    let notes = [];
    if a.running { reasons.push("An import is running"); }
    if run == () {
        reasons.push("No full re-import yet");
    } else {
        if run.status != "ok" { reasons.push(`The last full re-import ended ${run.status}`); }
        if run.finished_at == () || date(run.finished_at) < t.add_hours(-24) {
            reasons.push("The last full re-import is older than 24 hours");
        }
    }
    let fails = a.open_failures ?? 0;
    if fails > 0 { reasons.push(`${plural(fails, "record", "records")} failed to import`); }
    if counted && a.here < fleetio {
        let n = fleetio - a.here;
        reasons.push(`${plural(n, "record", "records")} from Fleetio ${if n == 1 { "is" } else { "are" }} missing here`);
    }
    if counted && a.here > fleetio {
        let n = a.here - fleetio;
        notes.push(`${plural(n, "record", "records")} here ${if n == 1 { "was" } else { "were" }} deleted in Fleetio`);
    }
    #{ area: a.area, label: a.label, ready: reasons.len() == 0, fleetio: fleetio, here: a.here,
       open_failures: fails, last_full_at: if run == () { () } else { run.finished_at },
       reasons: reasons, notes: notes }
}

fn verdict(areas, at) {
    let out = areas.map(|a| area_verdict(a, at));
    let bad = out.filter(|v| !v.ready).len();
    #{ ready: bad == 0,
       summary: if bad == 0 { "Ready to switch off Fleetio" } else { `Not ready: ${plural(bad, "area needs", "areas need")} attention` },
       areas: out }
}

// What the import can't bring over; listed under the check, never blocking.
fn manual_areas() {
    let note = "Not in Fleetio's API: export from Fleetio and add by hand if needed";
    [#{ label: "Recalls", note: note },
     #{ label: "Charging entries", note: "Not served on this Fleetio account: export from Fleetio and add by hand if needed" },
     #{ label: "Documents and photos outside the imported records", note: "No list endpoint for them: export from Fleetio and add by hand if needed" },
     #{ label: "Service programs", note: note },
     #{ label: "Tires, tools, purchase orders on restricted plans", note: "Plan-restricted in Fleetio's API: export from Fleetio and add by hand if needed" }]
}
