// Chunk 13: the standard reports' shared logic (agents/chunks/13-reports/notes/common.md).
// A report's rows come whole from the run_report action (at most 5,000), so its totals, sort,
// group subtotals and CSV are computed here over every row: the one place the page sorts rows
// itself, on purpose.

export type Row = Record<string, unknown>;
export type Kind = "text" | "money" | "num" | "int" | "km" | "date" | "datetime" | "pct" | "ratio" | "status";

export interface Col {
  key: string;
  label: string;
  kind: Kind;
  /** CSV header unit, e.g. "EUR", "km". */
  unit?: string;
  /** How the totals row adds it up: "sum" (default for numbers), "none", or a function. */
  total?: "sum" | "none" | ((rows: Row[]) => number | null);
  /** Link the cell: vehicle profile, service entry, … */
  link?: (r: Row) => string | null;
  digits?: number;
}

export interface Card {
  label: string;
  value: string;
  sub?: string;
}

export type FilterKey = "vehicle" | "fuel_type" | "vendor" | "expense_type" | "form" | "include_future";

export interface ReportDef {
  key: string;
  /** run_report's report key */
  report: string;
  title: string;
  section: "Costs" | "Fuel and usage" | "Service" | "Issues and inspections";
  blurb: string;
  noun: string;
  columns: Col[];
  sort: { key: string; dir: "asc" | "desc" };
  filters: FilterKey[];
  cards?: (rows: Row[]) => Card[];
  /** a horizontal bar per row: the value column and the label column */
  bars?: { value: string; label: string; title: string; top?: number };
  /** grouping offered: "group" (vehicle group) and, for R6, "vehicle" */
  groupBy?: ("group" | "vehicle")[];
  /** R10: the sibling report shown as a second tab */
  tabs?: { key: string; label: string }[];
}

// ---------- numbers ----------
export const n = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v !== "" && !Number.isNaN(Number(v)) ? Number(v) : 0);
const isNum = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const sumOf = (rows: Row[], k: string) => rows.reduce((s, r) => s + n(r[k]), 0);

/** Σ a over rows whose b ≥ min, divided by Σ b of those rows; null when nothing qualifies. */
export function ratio(rows: Row[], a: string, b: string, min = 1): number | null {
  const ok = rows.filter((r) => n(r[b]) >= min);
  const den = sumOf(ok, b);
  return den >= min ? sumOf(ok, a) / den : null;
}

/** Σ(v × w) / Σ w over rows that have both (economy weighted by its distance). */
export function weighted(rows: Row[], v: string, w: string): number | null {
  const ok = rows.filter((r) => isNum(r[v]) && n(r[w]) > 0);
  const den = sumOf(ok, w);
  return den > 0 ? ok.reduce((s, r) => s + n(r[v]) * n(r[w]), 0) / den : null;
}

export function totalOf(col: Col, rows: Row[]): number | null {
  if (col.total === "none") return null;
  if (typeof col.total === "function") return col.total(rows);
  if (col.kind === "money" || col.kind === "num" || col.kind === "int" || col.kind === "km") return sumOf(rows, col.key);
  return null;
}

// ---------- display ----------
const eur0 = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const one = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
const dayFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function show(col: Col, v: unknown): string {
  if (v == null || v === "") return "—";
  switch (col.kind) {
    case "money":
      return eur2.format(n(v));
    case "num":
      return new Intl.NumberFormat("en-GB", { maximumFractionDigits: col.digits ?? 1 }).format(n(v));
    case "int":
      return Math.round(n(v)).toLocaleString("en-GB");
    case "km":
      return `${Math.round(n(v)).toLocaleString("en-GB")}`;
    case "pct":
      return `${Math.round(n(v) * 100)} %`;
    case "ratio":
      return new Intl.NumberFormat("en-GB", { minimumFractionDigits: col.digits ?? 2, maximumFractionDigits: col.digits ?? 2 }).format(n(v));
    case "date":
    case "datetime": {
      const d = new Date(String(v));
      return Number.isNaN(d.getTime()) ? String(v) : dayFmt.format(d);
    }
    default:
      return String(v);
  }
}

export const money0 = (v: number | null | undefined) => (v == null ? "—" : eur0.format(v));
export const money2 = (v: number | null | undefined) => (v == null ? "—" : eur2.format(v));
export const num1 = (v: number | null | undefined) => (v == null ? "—" : one.format(v));
export const share = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)} %` : "—");

/** "2.5 days" above 48 h, else hours. */
export function hoursText(h: number | null): string {
  if (h == null) return "—";
  return h > 48 ? `${one.format(h / 24)} days` : `${one.format(h)} h`;
}

/** "4 min", "11 s" */
export function secondsText(s: number | null): string {
  if (s == null) return "—";
  return s >= 60 ? `${Math.round(s / 60)} min` : `${Math.round(s)} s`;
}

// ---------- sorting (client-side: the whole result is loaded) ----------
export function sortRows(rows: Row[], key: string, dir: "asc" | "desc"): Row[] {
  const out = [...rows];
  out.sort((a, b) => {
    const x = a[key];
    const y = b[key];
    if (x == null && y == null) return 0;
    if (x == null) return 1; // empty last, whatever the direction
    if (y == null) return -1;
    const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "en", { numeric: true });
    return dir === "asc" ? c : -c;
  });
  return out;
}

/** Rows in groups by a column (group name), each group's rows in the given order. */
export function groupRows(rows: Row[], by: string): { name: string; rows: Row[] }[] {
  const map = new Map<string, Row[]>();
  for (const r of rows) {
    const k = r[by] == null || r[by] === "" ? "No group" : String(r[by]);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(r);
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, rs]) => ({ name, rows: rs }));
}

// ---------- periods (UTC days, both ends included) ----------
export type Preset = "this_month" | "last_month" | "last_3_months" | "this_year" | "last_year" | "custom";
export const PRESETS: { value: Preset; label: string }[] = [
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "last_3_months", label: "Last 3 months" },
  { value: "this_year", label: "This year" },
  { value: "last_year", label: "Last year" },
  { value: "custom", label: "Custom" },
];

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));

export function presetRange(p: Preset, today: Date = new Date()): { from: string; to: string } | null {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  switch (p) {
    case "this_month":
      return { from: iso(utc(y, m, 1)), to: iso(utc(y, m + 1, 0)) };
    case "last_month":
      return { from: iso(utc(y, m - 1, 1)), to: iso(utc(y, m, 0)) };
    case "last_3_months":
      return { from: iso(utc(y, m - 3, 1)), to: iso(utc(y, m, 0)) };
    case "this_year":
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    case "last_year":
      return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
    default:
      return null;
  }
}

/** The last `n` complete months (R2's default). */
export function lastMonths(count: number, today: Date = new Date()) {
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth();
  return { from: iso(utc(y, m - count, 1)), to: iso(utc(y, m, 0)) };
}

export function periodText(from: string, to: string): string {
  return `${show({ key: "", label: "", kind: "date" }, from)} – ${show({ key: "", label: "", kind: "date" }, to)}`;
}

// ---------- CSV ----------
function cell(v: unknown, col?: Col): string {
  if (v == null) return "";
  let s: string;
  if (typeof v === "number") s = col?.kind === "money" ? v.toFixed(2) : String(Math.round(v * 10000) / 10000);
  else if (col && (col.kind === "date" || col.kind === "datetime")) s = String(v).slice(0, 10);
  else s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** UTF-8 with BOM, comma separated, a header row with units, the totals row last. */
export function toCsv(columns: Col[], rows: Row[], totals?: Row): string {
  const head = columns.map((c) => cell(c.unit ? `${c.label} (${c.unit})` : c.label)).join(",");
  const body = rows.map((r) => columns.map((c) => cell(r[c.key], c)).join(","));
  const lines = [head, ...body];
  if (totals) lines.push(columns.map((c, i) => (i === 0 ? "Total" : cell(totals[c.key], c))).join(","));
  return "﻿" + lines.join("\r\n") + "\r\n";
}

export function downloadCsv(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- R2: long rows (vehicle × month) pivoted to one row per vehicle ----------
export type TrendMeasure = "total_cost" | "cost_per_km" | "fuel" | "service_cost" | "expense_cost";
export const MEASURES: { value: TrendMeasure; label: string }[] = [
  { value: "total_cost", label: "Total cost" },
  { value: "cost_per_km", label: "Cost per km" },
  { value: "fuel", label: "Fuel and energy" },
  { value: "service_cost", label: "Service" },
  { value: "expense_cost", label: "Other" },
];

const monthLabel = (m: string) => new Intl.DateTimeFormat("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(`${m.slice(0, 7)}-01T00:00:00Z`));

export function pivotTrend(rows: Row[], measure: TrendMeasure): { columns: Col[]; rows: Row[] } {
  const months = [...new Set(rows.map((r) => String(r.month ?? "").slice(0, 7)))].filter(Boolean).sort();
  const byVehicle = new Map<string, Row[]>();
  for (const r of rows) {
    const k = String(r.vehicle ?? "");
    if (!byVehicle.has(k)) byVehicle.set(k, []);
    byVehicle.get(k)!.push(r);
  }
  const value = (rs: Row[]): number | null => {
    if (measure === "cost_per_km") return ratio(rs, "total_cost", "distance");
    if (measure === "fuel") return rs.reduce((s, r) => s + n(r.fuel_cost) + n(r.charging_cost), 0);
    return sumOf(rs, measure);
  };
  const perKm = measure === "cost_per_km";
  const kind: Kind = perKm ? "ratio" : "money";
  const cols: Col[] = [
    { key: "vehicle_name", label: "Vehicle", kind: "text", link: (r) => (r.vehicle ? `/vehicles/${encodeURIComponent(String(r.vehicle))}` : null) },
    ...months.map<Col>((m) => ({
      key: m,
      label: monthLabel(m),
      kind,
      unit: perKm ? "EUR/km" : "EUR",
      total: (all: Row[]) => value(all.flatMap((v) => (v.__rows as Row[]).filter((r) => String(r.month ?? "").slice(0, 7) === m))),
    })),
    { key: "__all", label: perKm ? "Period" : "Total", kind, unit: perKm ? "EUR/km" : "EUR", total: (all: Row[]) => value(all.flatMap((v) => v.__rows as Row[])) },
  ];
  const out: Row[] = [...byVehicle.values()].map((rs) => {
    const row: Row = { vehicle: rs[0]!.vehicle, vehicle_name: rs[0]!.vehicle_name, __rows: rs };
    for (const m of months) row[m] = value(rs.filter((r) => String(r.month ?? "").slice(0, 7) === m));
    row.__all = value(rs);
    return row;
  });
  return { columns: cols, rows: out };
}

/** The fleet per month for R2's chart and the dashboard: fuel and energy, service, other. */
export function monthlyStack(rows: Row[]): { month: string; label: string; fuel: number; service: number; other: number; distance: number }[] {
  const map = new Map<string, { fuel: number; service: number; other: number; distance: number }>();
  for (const r of rows) {
    const m = String(r.month ?? "").slice(0, 7);
    if (!m) continue;
    const t = map.get(m) ?? { fuel: 0, service: 0, other: 0, distance: 0 };
    t.fuel += n(r.fuel_cost) + n(r.charging_cost);
    t.service += n(r.service_cost);
    t.other += n(r.other_cost) + n(r.expense_cost);
    t.distance += n(r.distance);
    map.set(m, t);
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([month, t]) => ({ month, label: monthLabel(month), ...t }));
}

// ---------- the ten reports ----------
const vehicleLink = (r: Row) => (r.vehicle ? `/vehicles/${encodeURIComponent(String(r.vehicle))}` : null);
const V: Col = { key: "vehicle_name", label: "Vehicle", kind: "text", link: vehicleLink };
const G: Col = { key: "group_name", label: "Group", kind: "text" };

const costPerKm = (rows: Row[]) => ratio(rows.filter((r) => r.meter_unit !== "hr"), "total_cost", "distance");

export const REPORTS: ReportDef[] = [
  {
    key: "operating-costs",
    report: "operating_cost",
    title: "Operating costs",
    section: "Costs",
    blurb: "What each vehicle cost, and its cost per km",
    noun: "costs",
    columns: [
      V,
      G,
      { key: "fuel_cost", label: "Fuel and energy", kind: "money", unit: "EUR" },
      { key: "service_cost", label: "Service", kind: "money", unit: "EUR" },
      { key: "other_cost", label: "Other", kind: "money", unit: "EUR" },
      { key: "total_cost", label: "Total", kind: "money", unit: "EUR" },
      { key: "distance", label: "Distance", kind: "km", unit: "km" },
      { key: "cost_per_km", label: "Cost per km", kind: "ratio", unit: "EUR/km", total: costPerKm },
    ],
    sort: { key: "vehicle_name", dir: "asc" },
    filters: ["vehicle"],
    groupBy: ["group"],
    cards: (rows) => {
      const t = sumOf(rows, "total_cost");
      const cpk = costPerKm(rows);
      const without = rows.filter((r) => n(r.distance) < 1).length;
      return [
        { label: "Total cost", value: money0(t) },
        { label: "Fuel and energy", value: money0(sumOf(rows, "fuel_cost")), sub: share(sumOf(rows, "fuel_cost"), t) },
        { label: "Service", value: money0(sumOf(rows, "service_cost")), sub: share(sumOf(rows, "service_cost"), t) },
        { label: "Other", value: money0(sumOf(rows, "other_cost")), sub: share(sumOf(rows, "other_cost"), t) },
        { label: "Cost per km", value: cpk == null ? "—" : money2(cpk), sub: without ? `${without} vehicle${without === 1 ? "" : "s"} without readings not counted` : undefined },
      ];
    },
  },
  {
    key: "cost-trend",
    report: "cost_trend",
    title: "Cost trend",
    section: "Costs",
    blurb: "Total cost or cost per km, month by month",
    noun: "costs",
    columns: [],
    sort: { key: "vehicle_name", dir: "asc" },
    filters: ["vehicle"],
  },
  {
    key: "expenses-by-type",
    report: "expense_type",
    title: "Expenses by type",
    section: "Costs",
    blurb: "Fines, tolls, insurance… what other costs add up to",
    noun: "expenses",
    columns: [
      { key: "expense_type_name", label: "Expense type", kind: "text", link: (r) => `/expenses?type=${encodeURIComponent(String(r.expense_type ?? ""))}` },
      { key: "entries", label: "Entries", kind: "int" },
      { key: "vehicles", label: "Vehicles", kind: "int" },
      { key: "amount", label: "Amount", kind: "money", unit: "EUR" },
    ],
    sort: { key: "amount", dir: "desc" },
    filters: ["expense_type", "include_future"],
    bars: { value: "amount", label: "expense_type_name", title: "Amount per type" },
    cards: (rows) => [
      { label: "Amount", value: money0(sumOf(rows, "amount")) },
      { label: "Entries", value: String(sumOf(rows, "entries")) },
    ],
  },
  {
    key: "fuel",
    report: "fuel",
    title: "Fuel summary",
    section: "Fuel and usage",
    blurb: "Litres, fuel cost, L/100 km and fuel cost per km",
    noun: "fuel entries",
    columns: [
      V,
      G,
      { key: "fill_ups", label: "Fill-ups", kind: "int" },
      { key: "litres", label: "Litres", kind: "num", unit: "L" },
      { key: "fuel_cost", label: "Fuel cost", kind: "money", unit: "EUR" },
      { key: "price_per_litre", label: "Price/L", kind: "ratio", unit: "EUR/L", digits: 3, total: (rs) => ratio(rs, "fuel_cost", "litres", 0.001) },
      { key: "economy_distance", label: "Distance (full tanks)", kind: "km", unit: "km" },
      { key: "economy", label: "L/100 km", kind: "num", unit: "L/100 km", total: (rs) => weighted(rs.filter((r) => r.meter_unit !== "hr"), "economy", "economy_distance") },
      { key: "cost_per_km", label: "Fuel cost per km", kind: "ratio", unit: "EUR/km", digits: 3, total: (rs) => weighted(rs.filter((r) => r.meter_unit !== "hr"), "cost_per_km", "economy_distance") },
      { key: "last_fill", label: "Last fill-up", kind: "date", total: "none" },
    ],
    sort: { key: "vehicle_name", dir: "asc" },
    filters: ["vehicle", "fuel_type"],
    groupBy: ["group"],
    cards: (rows) => {
      const km = rows.filter((r) => r.meter_unit !== "hr");
      const hr = rows.filter((r) => r.meter_unit === "hr");
      const cards: Card[] = [
        { label: "Litres (all vehicles)", value: num1(sumOf(rows, "litres")), sub: `${money0(sumOf(rows, "fuel_cost"))} · ${money2(ratio(rows, "fuel_cost", "litres", 0.001))}/L` },
        { label: "km vehicles: L/100 km", value: num1(weighted(km, "economy", "economy_distance")), sub: `over ${Math.round(sumOf(km, "economy_distance")).toLocaleString("en-GB")} km of full tanks` },
        { label: "km vehicles: fuel cost per km", value: money2(weighted(km, "cost_per_km", "economy_distance")) },
      ];
      if (hr.length) cards.push({ label: "hour vehicles: L/h", value: num1(weighted(hr, "economy", "economy_distance")), sub: `${money2(weighted(hr, "cost_per_km", "economy_distance"))} per hour` });
      return cards;
    },
  },
  {
    key: "utilisation",
    report: "utilisation",
    title: "Utilisation",
    section: "Fuel and usage",
    blurb: "How far each vehicle went, and per day",
    noun: "readings",
    columns: [
      V,
      G,
      { key: "start_value", label: "Start", kind: "num", total: "none" },
      { key: "start_date", label: "Start date", kind: "date", total: "none" },
      { key: "end_value", label: "End", kind: "num", total: "none" },
      { key: "end_date", label: "End date", kind: "date", total: "none" },
      { key: "distance", label: "Distance", kind: "km", unit: "km" },
      { key: "days", label: "Days", kind: "int", total: "none" },
      { key: "per_day", label: "Per day", kind: "num", total: (rs) => ratio(rs.filter((r) => n(r.distance) > 0), "distance", "days") },
      { key: "meter_unit", label: "Unit", kind: "text" },
    ],
    sort: { key: "distance", dir: "desc" },
    filters: ["vehicle"],
    groupBy: ["group"],
    bars: { value: "distance", label: "vehicle_name", title: "Distance per vehicle (top 20)", top: 20 },
    cards: (rows) => {
      const km = rows.filter((r) => r.meter_unit !== "hr");
      const hr = rows.filter((r) => r.meter_unit === "hr");
      const moved = km.filter((r) => n(r.distance) > 0);
      const cards: Card[] = [
        { label: "Total km", value: Math.round(sumOf(km, "distance")).toLocaleString("en-GB") },
        { label: "Average km per vehicle per day", value: num1(ratio(moved, "distance", "days")) },
        { label: "Vehicles without readings", value: String(rows.filter((r) => n(r.readings) === 0).length) },
      ];
      if (hr.length) cards.splice(1, 0, { label: "Total hours", value: num1(sumOf(hr, "distance")) });
      return cards;
    },
  },
  {
    key: "service-history",
    report: "service_history",
    title: "Service history",
    section: "Service",
    blurb: "Every service done, with tasks, vendor, labour and parts",
    noun: "service entries",
    columns: [
      { key: "completed_at", label: "Completed", kind: "date", total: "none", link: (r) => (r.service_entry ? `/service-history/${encodeURIComponent(String(r.service_entry))}` : null) },
      V,
      G,
      { key: "meter", label: "Meter", kind: "num", total: "none" },
      { key: "vendor_name", label: "Vendor", kind: "text" },
      { key: "task_names", label: "Tasks", kind: "text" },
      { key: "issues_resolved", label: "Issues resolved", kind: "text" },
      { key: "labor_subtotal", label: "Labour", kind: "money", unit: "EUR" },
      { key: "parts_subtotal", label: "Parts", kind: "money", unit: "EUR" },
      { key: "tax_amount", label: "Tax", kind: "money", unit: "EUR" },
      { key: "total", label: "Total", kind: "money", unit: "EUR" },
    ],
    sort: { key: "completed_at", dir: "desc" },
    filters: ["vehicle", "vendor"],
    groupBy: ["vehicle", "group"],
    cards: (rows) => [
      { label: "Labour", value: money0(sumOf(rows, "labor_subtotal")) },
      { label: "Parts", value: money0(sumOf(rows, "parts_subtotal")) },
      { label: "Total", value: money0(sumOf(rows, "total")), sub: `${rows.length} entries` },
    ],
  },
  {
    key: "service-by-vehicle",
    report: "service_vehicle",
    title: "Service by vehicle",
    section: "Service",
    blurb: "Service entries, tasks and spend per vehicle",
    noun: "service entries",
    columns: [
      V,
      G,
      { key: "vehicle_type_name", label: "Type", kind: "text" },
      { key: "status_name", label: "Status", kind: "text" },
      { key: "last_service", label: "Last service", kind: "date", total: "none" },
      { key: "entries", label: "Entries", kind: "int" },
      { key: "tasks", label: "Tasks", kind: "int" },
      { key: "labor", label: "Labour", kind: "money", unit: "EUR" },
      { key: "parts", label: "Parts", kind: "money", unit: "EUR" },
      { key: "tax", label: "Tax", kind: "money", unit: "EUR" },
      { key: "total", label: "Total", kind: "money", unit: "EUR" },
    ],
    sort: { key: "total", dir: "desc" },
    filters: [],
    groupBy: ["group"],
    cards: (rows) => [
      { label: "Labour", value: money0(sumOf(rows, "labor")) },
      { label: "Parts", value: money0(sumOf(rows, "parts")) },
      { label: "Total", value: money0(sumOf(rows, "total")) },
      { label: "Entries", value: String(sumOf(rows, "entries")) },
    ],
  },
  {
    key: "reminder-compliance",
    report: "reminder_compliance",
    title: "Service reminder compliance",
    section: "Service",
    blurb: "Reminders done on time or late, worst vehicles first",
    noun: "completed reminders",
    columns: [
      V,
      G,
      { key: "completed", label: "Completed", kind: "int" },
      { key: "on_time", label: "On time", kind: "int" },
      { key: "late", label: "Late", kind: "int" },
      { key: "compliance", label: "Compliance", kind: "pct", total: (rs) => (sumOf(rs, "completed") > 0 ? sumOf(rs, "on_time") / sumOf(rs, "completed") : null) },
    ],
    sort: { key: "compliance", dir: "asc" },
    filters: ["vehicle"],
    groupBy: ["group"],
    cards: (rows) => {
      const c = sumOf(rows, "completed");
      const o = sumOf(rows, "on_time");
      return [
        { label: "Completed", value: String(c) },
        { label: "On time", value: String(o) },
        { label: "Late", value: String(c - o) },
        { label: "Compliance", value: c > 0 ? `${Math.round((o / c) * 100)} %` : "—" },
      ];
    },
  },
  {
    key: "issues",
    report: "issues",
    title: "Issues summary",
    section: "Issues and inspections",
    blurb: "Issues reported, resolved and closed, and the open backlog",
    noun: "issues",
    columns: [
      V,
      G,
      { key: "reported", label: "Reported", kind: "int" },
      { key: "resolved", label: "Resolved", kind: "int" },
      { key: "closed", label: "Closed", kind: "int" },
      { key: "open_now", label: "Open now", kind: "int" },
      { key: "overdue_now", label: "Overdue now", kind: "int" },
      { key: "avg_hours_to_resolve", label: "Avg hours to resolve", kind: "num", total: "none" },
      { key: "from_inspections", label: "From inspections", kind: "int" },
    ],
    sort: { key: "open_now", dir: "desc" },
    filters: ["vehicle"],
    groupBy: ["group"],
    cards: (rows) => {
      const resolved = rows.filter((r) => isNum(r.avg_hours_to_resolve));
      const h = sumOf(resolved, "resolved") > 0 ? resolved.reduce((s, r) => s + n(r.avg_hours_to_resolve) * n(r.resolved), 0) / sumOf(resolved, "resolved") : null;
      return [
        { label: "Reported", value: String(sumOf(rows, "reported")) },
        { label: "Resolved", value: String(sumOf(rows, "resolved")) },
        { label: "Closed", value: String(sumOf(rows, "closed")) },
        { label: "Open now", value: String(sumOf(rows, "open_now")) },
        { label: "Overdue now", value: String(sumOf(rows, "overdue_now")) },
        { label: "Average time to resolve", value: hoursText(h) },
      ];
    },
  },
  {
    key: "inspections",
    report: "inspections",
    title: "Inspections",
    section: "Issues and inspections",
    blurb: "Submissions per vehicle, failures and the failed items",
    noun: "inspections",
    columns: [
      V,
      G,
      { key: "submissions", label: "Submissions", kind: "int" },
      { key: "forms", label: "Forms", kind: "int", total: "none" },
      { key: "with_failures", label: "With failures", kind: "int" },
      { key: "failed_items", label: "Failed items", kind: "int" },
      { key: "avg_duration_s", label: "Avg duration (s)", kind: "int", total: "none" },
      { key: "last_submitted", label: "Last submitted", kind: "date", total: "none" },
    ],
    sort: { key: "submissions", dir: "desc" },
    filters: ["vehicle", "form"],
    groupBy: ["group"],
    bars: { value: "submissions", label: "vehicle_name", title: "Submissions per vehicle" },
    tabs: [
      { key: "inspections", label: "By vehicle" },
      { key: "inspection-failures", label: "Failures" },
    ],
    cards: (rows) => {
      const s = sumOf(rows, "submissions");
      return [
        { label: "Submissions", value: String(s) },
        { label: "With failures", value: String(sumOf(rows, "with_failures")) },
        { label: "Failure rate", value: s > 0 ? `${Math.round((sumOf(rows, "with_failures") / s) * 100)} %` : "—" },
        { label: "Failed items", value: String(sumOf(rows, "failed_items")) },
      ];
    },
  },
  {
    key: "inspection-failures",
    report: "inspection_failures",
    title: "Inspections",
    section: "Issues and inspections",
    blurb: "",
    noun: "failed items",
    columns: [
      { key: "submitted_at", label: "Submitted", kind: "date", total: "none", link: (r) => (r.inspection ? `/inspections/${encodeURIComponent(String(r.inspection))}` : null) },
      V,
      G,
      { key: "form_title", label: "Form", kind: "text" },
      { key: "item", label: "Item", kind: "text" },
      { key: "value_text", label: "Answer", kind: "text" },
      { key: "remark", label: "Remark", kind: "text" },
      { key: "failure_status", label: "Status", kind: "status" },
      { key: "issue_number", label: "Issue", kind: "text", total: "none", link: (r) => (r.issue ? `/issues/${encodeURIComponent(String(r.issue))}` : null) },
    ],
    sort: { key: "submitted_at", dir: "desc" },
    filters: ["vehicle", "form"],
    tabs: [
      { key: "inspections", label: "By vehicle" },
      { key: "inspection-failures", label: "Failures" },
    ],
  },
];

export const FAILURE_LABELS: Record<string, [string, string]> = {
  needs_action: ["Needs action", "#dc2626"],
  open_issue: ["Open issue", "#d97706"],
  acknowledged: ["Acknowledged", "#64748b"],
  resolved: ["Resolved", "#16a34a"],
};

export const reportByKey = (key: string) => REPORTS.find((r) => r.key === key);
