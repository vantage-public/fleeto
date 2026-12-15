// Fuel, charging and expense rules (chunk 04): agents/chunks/04-fuel-expenses/notes/.
// Pure functions: callers read the rows and write the results. Units are fixed: litres, km (or
// hours for an hour meter), kWh, EUR.

// No economy when the previous full tank is further back than this (km vehicles): the driver
// probably missed an entry (Q-04-3).
fn max_gap_km() { 2000.0 }

fn num(v) {
    if v == () || v == "" { return (); }
    if type_of(v) == "string" { return parse_float(v); }
    v.to_float()
}

fn round_to(v, places) {
    if v == () { return (); }
    let f = 10.0 ** places.to_float();
    (v * f).round() / f
}

fn eur(v) {
    let r = round_to(v, 2);
    let s = r.to_string();
    let i = s.index_of(".");
    if i < 0 { return `€${s}.00`; }
    if s.len() - i == 2 { s += "0"; }
    `€${s}`
}

// Of volume, unit price and total, any two give the third. Returns
// #{ volume, price, total, error } (error "" when fine).
fn complete_amounts(volume, price, total) {
    let v = num(volume);
    let p = num(price);
    let t = num(total);
    if v != () && p != () && t == () {
        t = round_to(v * p, 2);
    } else if v != () && t != () && p == () {
        if v > 0.0 { p = round_to(t / v, 3); }
    } else if p != () && t != () && v == () {
        if p > 0.0 { v = round_to(t / p, 2); }
    } else if v != () && p != () && t != () {
        if (v * p - t).abs() > 0.05 {
            return #{ volume: v, price: p, total: t,
                      error: `Volume × price (${eur(v * p)}) doesn't match the total (${eur(t)}). Leave one of them empty.` };
        }
    }
    #{ volume: v, price: p, total: t, error: "" }
}

fn flag(v) { v == true }

// usage / economy / cost_per_usage / economy_note for one vehicle's fuel entries.
// `entries`: maps with id, date, meter, meter_void, volume, total, is_partial, is_reset.
// `unit`: the vehicle's meter unit, "km" or "hr". Returns a map id -> #{ usage, economy,
// cost_per_usage, economy_note }.
fn economy_chain(entries, unit) {
    let list = entries;
    list.sort(|a, b| {
        let da = a.date.to_string();
        let db = b.date.to_string();
        if da < db { -1 } else if da > db { 1 } else {
            let ma = num(a.meter) ?? 0.0;
            let mb = num(b.meter) ?? 0.0;
            if ma < mb { -1 } else if ma > mb { 1 } else { 0 }
        }
    });
    let out = #{};
    for i in 0..list.len() {
        let e = list[i];
        let meter = num(e.meter);
        let good_meter = meter != () && !flag(e.meter_void);
        let r = #{ usage: (), economy: (), cost_per_usage: (), economy_note: (), economy_distance: () };

        if i > 0 && !flag(e.is_reset) && good_meter {
            let p = list[i - 1];
            let pm = num(p.meter);
            // a reading that went backwards (Fleetio sample data) gives no usage
            if pm != () && !flag(p.meter_void) && meter > pm { r.usage = round_to(meter - pm, 1); }
        }

        if flag(e.is_partial) {
            r.economy_note = "Partial fill-up";
        } else if flag(e.is_reset) {
            r.economy_note = "Usage reset";
        } else if !good_meter {
            r.economy_note = "Meter void";
        } else {
            let litres = num(e.volume) ?? 0.0;
            let cost = num(e.total) ?? 0.0;
            let base = ();
            let j = i - 1;
            while j >= 0 {
                let p = list[j];
                let pm = num(p.meter);
                if flag(p.is_reset) || (!flag(p.is_partial) && !flag(p.meter_void) && pm != ()) {
                    base = p;
                    break;
                }
                litres += num(p.volume) ?? 0.0;
                cost += num(p.total) ?? 0.0;
                j -= 1;
            }
            let bm = if base == () { () } else { num(base.meter) };
            if base == () || bm == () {
                r.economy_note = "First entry";
            } else {
                let distance = meter - bm;
                if distance <= 0.0 {
                    r.economy_note = "Meter didn't advance";
                } else if unit != "hr" && distance > max_gap_km() {
                    r.economy_note = "More than 2,000 km since the last full tank";
                } else {
                    r.economy = round_to(if unit == "hr" { litres / distance } else { litres / distance * 100.0 }, 4);
                    r.cost_per_usage = round_to(cost / distance, 4);
                    r.economy_distance = round_to(distance, 1);
                }
            }
        }
        out[e.id.to_string()] = r;
    }
    out
}

// The same for charging entries: every charge refills what was used since the previous one.
// `entries`: maps with id, started_at, meter, meter_void, energy_kwh, total.
fn charging_chain(entries) {
    let list = entries;
    list.sort(|a, b| {
        let da = a.started_at.to_string();
        let db = b.started_at.to_string();
        if da < db { -1 } else if da > db { 1 } else { 0 }
    });
    let out = #{};
    for i in 0..list.len() {
        let e = list[i];
        let meter = num(e.meter);
        let r = #{ usage: (), economy: (), cost_per_usage: (), economy_note: () };
        if meter == () || flag(e.meter_void) {
            r.economy_note = "Meter void";
        } else if i == 0 {
            r.economy_note = "First entry";
        } else {
            let p = list[i - 1];
            let pm = num(p.meter);
            if pm == () || flag(p.meter_void) {
                r.economy_note = "Previous meter void";
            } else if meter - pm <= 0.0 {
                r.economy_note = "Meter didn't advance";
            } else {
                let distance = meter - pm;
                r.usage = round_to(distance, 1);
                r.economy = round_to((num(e.energy_kwh) ?? 0.0) / distance * 100.0, 4);
                r.cost_per_usage = round_to((num(e.total) ?? 0.0) / distance, 4);
            }
        }
        out[e.id.to_string()] = r;
    }
    out
}

// Recomputes one vehicle's stored usage / economy / cost columns and patches only the rows
// whose values changed. `entries` is table("fuel_entry") or table("charging_entry"); `unit`
// the vehicle's meter unit. Returns how many rows changed. Idempotent.
fn recalc_vehicle(entries, vehicle_id, unit, charging) {
    let rows = entries.where("vehicle", vehicle_id).list();
    let out = if charging { charging_chain(rows) } else { economy_chain(rows, unit) };
    let changed = 0;
    for e in rows {
        let r = out[e.id.to_string()];
        if r == () { continue; }
        if r.usage != e.usage || r.economy != e.economy || r.cost_per_usage != e.cost_per_usage
            || r.economy_note != e.economy_note || r.economy_distance != e.economy_distance {
            entries.patch(e.id, r);
            changed += 1;
        }
    }
    changed
}

// Keeps the reading a record owns (a fuel or charging entry, an issue) in step with it: inserts
// `r`, or replaces the stored reading when it changed, or deletes it when `r` is (). Readings
// are never changed in place by technicians and drivers (the role rule), so for them
// (`may_change` false) a changed or removed reading is refused. Returns "" or the refusal.
fn sync_reading(readings, stored, r, may_change) {
    if stored == () {
        if r != () { readings.insert(r); }
        return "";
    }
    if r != () && day(stored.date) == day(r.date) && num(stored.value) == num(r.value)
        && (stored["void"] == true) == (r["void"] == true) && stored.vehicle.to_string() == r.vehicle.to_string() {
        return "";
    }
    if !may_change { return "Ask a fleet manager to correct the odometer of a saved entry"; }
    readings.delete(stored.id);
    if r != () { readings.insert(r); }
    ""
}

// The date part of a timestamp ("2026-11-08T08:00:00Z" -> "2026-11-08").
fn day(v) {
    let s = v.to_string();
    if s.len() > 10 { s.sub_string(0, 10) } else { s }
}

// ---------- recurring expenses ----------

fn days_in_month(y, m) {
    if m == 2 {
        if (y % 4 == 0 && y % 100 != 0) || y % 400 == 0 { 29 } else { 28 }
    } else if [4, 6, 9, 11].contains(m) { 30 } else { 31 }
}

fn pad(n) { if n < 10 { `0${n}` } else { `${n}` } }

fn ymd(s) {
    let t = s.to_string();
    if t.len() > 10 { t = t.sub_string(0, 10); }
    let p = t.split("-");
    #{ y: parse_int(p[0]), m: parse_int(p[1]), d: parse_int(p[2]), text: t }
}

// The dates of a monthly or annual series from start to end, inclusive, as "YYYY-MM-DD".
// The day of month is kept and clamped to short months (31 Jan -> 28 Feb -> 31 Mar). Returns
// #{ dates, error }; more than 120 entries is an error.
fn series_dates(start, end, frequency) {
    let s = ymd(start);
    let e = ymd(end);
    if e.text <= s.text { return #{ dates: [], error: "The end date must be after the start date" }; }
    if frequency != "monthly" && frequency != "annually" { return #{ dates: [], error: "Pick monthly or annually" }; }
    let dates = [];
    let k = 0;
    loop {
        let y = s.y;
        let m = s.m;
        if frequency == "monthly" {
            let idx = s.m - 1 + k;
            y = s.y + idx / 12;
            m = idx % 12 + 1;
        } else {
            y = s.y + k;
        }
        let dim = days_in_month(y, m);
        let d = if s.d > dim { dim } else { s.d };
        let text = `${y}-${pad(m)}-${pad(d)}`;
        if text > e.text { break; }
        dates.push(text);
        if dates.len() > 120 { return #{ dates: [], error: "A recurring expense can have at most 120 entries" }; }
        k += 1;
    }
    #{ dates: dates, error: "" }
}
