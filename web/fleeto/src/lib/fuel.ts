// Chunks 04/05 display helpers. The server decides (lib/fuel.rhai, the actions); these only
// preview what it will do and format the results. Litres, km, EUR.

const n1 = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const n2 = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const n3 = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 3, minimumFractionDigits: 3 });

export const litres = (v: number | null | undefined) => (v == null ? "—" : `${n1.format(v)} L`);
export const eur2 = (v: number | null | undefined) => (v == null ? "—" : `${v < 0 ? "−" : ""}€${n2.format(Math.abs(v))}`);
export const eur3 = (v: number | null | undefined) => (v == null ? "—" : `€${n3.format(v)}`);

/** "8.0 L/100 km", or "6.0 L/h" for an hour meter. */
export function economy(v: number | null | undefined, unit: string | null | undefined): string {
  if (v == null) return "—";
  return unit === "hr" ? `${n1.format(v)} L/h` : `${n1.format(v)} L/100 km`;
}

/** "€0.128 / km" or "€9.000 / h". */
export function costPer(v: number | null | undefined, unit: string | null | undefined): string {
  if (v == null) return "—";
  return `${eur3(v)} / ${unit === "hr" ? "h" : "km"}`;
}

/** Economy more than 25% off the vehicle's average (Q-04-4): shown amber, display only. */
export function offAverage(v: number | null | undefined, avg: number | null | undefined): boolean {
  if (v == null || avg == null || avg <= 0) return false;
  return Math.abs(v - avg) / avg > 0.25;
}

const num = (s: string): number | null => {
  const t = s.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

/** Of litres, price per litre and total, any two give the third (the server does the same). */
export function completeAmounts(volume: string, price: string, total: string): {
  volume: number | null;
  price: number | null;
  total: number | null;
  error: string | null;
} {
  let v = num(volume);
  let p = num(price);
  let t = num(total);
  if (v != null && p != null && t == null) t = Math.round(v * p * 100) / 100;
  else if (v != null && t != null && p == null && v > 0) p = Math.round((t / v) * 1000) / 1000;
  else if (p != null && t != null && v == null && p > 0) v = Math.round((t / p) * 100) / 100;
  else if (v != null && p != null && t != null && Math.abs(v * p - t) > 0.05)
    return { volume: v, price: p, total: t, error: `Volume × price (${eur2(v * p)}) doesn't match the total (${eur2(t)}). Leave one of them empty.` };
  return { volume: v, price: p, total: t, error: null };
}

const pad = (n: number) => String(n).padStart(2, "0");
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** The dates a recurring expense will create (the server's rule: day kept, clamped to short months). */
export function seriesDates(start: string, end: string, frequency: "monthly" | "annually"): string[] | string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return [];
  if (end <= start) return "The end date must be after the start date";
  const [sy, sm, sd] = start.split("-").map(Number) as [number, number, number];
  const out: string[] = [];
  for (let k = 0; ; k++) {
    const idx = sm - 1 + (frequency === "monthly" ? k : 12 * k);
    const y = sy + Math.floor(idx / 12);
    const m = (idx % 12) + 1;
    const d = Math.min(sd, daysIn(y, m));
    const text = `${y}-${pad(m)}-${pad(d)}`;
    if (text > end) break;
    out.push(text);
    if (out.length > 120) return "A recurring expense can have at most 120 entries";
  }
  return out;
}

/** A vendor in a picker: its name and city, so the five "Shell" stations can be told apart. */
export function vendorLabel(v: { id: string; name?: string | null; city?: string | null }): string {
  return `${v.name ?? v.id}${v.city ? `, ${v.city}` : ""}`;
}

/** A record id with its table ("fuel_entry:abc"), whether the server answered it bare or not. */
export function fullId(table: string, id: string | null | undefined): string {
  if (!id) return "";
  return id.includes(":") ? id : `${table}:${id}`;
}

export const ISSUE_STATUS: Record<string, { label: string; tone: "warning" | "success" | "neutral" }> = {
  open: { label: "Open", tone: "warning" },
  resolved: { label: "Resolved", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
};

export const ORIGIN: Record<string, string> = { manual: "Reported", fault: "Fault", recall: "Recall", inspection: "Inspection" };
