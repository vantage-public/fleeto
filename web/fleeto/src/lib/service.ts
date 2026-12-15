// Chunks 06/07 display helpers: work order totals (the formula of lib/service.rhai, for the live
// cost summary on the form; saved totals come from the database), labels and tones, the reminder
// schedule preview (lib/reminder.rhai schedule()).

export const cents = (x: number) => Math.round(x * 100) / 100;

export interface Money {
  discount_type: string;
  discount_value: number;
  tax_type: string;
  tax_value: number;
}

/** subtotal = labour + parts; discount on the subtotal; tax on (subtotal − discount). */
export function totals(labor: number, parts: number, m: Money) {
  const subtotal = cents(labor + parts);
  const discount = m.discount_type === "fixed" ? m.discount_value : cents((subtotal * m.discount_value) / 100);
  const tax = m.tax_type === "fixed" ? m.tax_value : cents(((subtotal - discount) * m.tax_value) / 100);
  return { subtotal, discount, tax, total: cents(subtotal - discount + tax) };
}

export const PRIORITY: Record<string, { label: string; tone: "success" | "warning" | "danger" }> = {
  scheduled: { label: "Scheduled", tone: "success" },
  non_scheduled: { label: "Non-scheduled", tone: "warning" },
  emergency: { label: "Emergency", tone: "danger" },
};

/** Work order status colours (Fleetio's words) as CSS colours. */
export const WO_COLORS: Record<string, string> = {
  teal: "#0d9488",
  orange: "#ea580c",
  olive: "#65a30d",
  grey: "#64748b",
  blue: "#2563eb",
  yellow: "#ca8a04",
  red: "#dc2626",
  green: "#16a34a",
  purple: "#9333ea",
};

export const REMINDER_STATUS: Record<string, { label: string; tone: "danger" | "warning" | "success" | "neutral" }> = {
  overdue: { label: "Overdue", tone: "danger" },
  due_soon: { label: "Due soon", tone: "warning" },
  ok: { label: "Upcoming", tone: "success" },
  snoozed: { label: "Snoozed", tone: "neutral" },
  inactive: { label: "Inactive", tone: "neutral" },
};

export const NOTIFICATION_KIND: Record<string, string> = {
  reminder_due_soon: "Reminder due soon",
  reminder_overdue: "Reminder overdue",
  issue_assigned: "Issue assigned",
  issue_resolved: "Issue resolved",
  issue_closed: "Issue closed",
  work_order_assigned: "Work order assigned",
  renewal_due_soon: "Renewal due soon",
  renewal_overdue: "Renewal overdue",
  inspection_due_soon: "Inspection due",
  inspection_overdue: "Inspection overdue",
  // chunk 10
  part_low_stock: "Low stock",
};

export type Unit = "days" | "weeks" | "months" | "years";
export const UNITS: Unit[] = ["days", "weeks", "months", "years"];

function addTo(d: Date, n: number, unit: string): Date {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  if (unit === "days") x.setUTCDate(x.getUTCDate() + n);
  else if (unit === "weeks") x.setUTCDate(x.getUTCDate() + n * 7);
  else {
    const months = unit === "years" ? n * 12 : n;
    const day = x.getUTCDate();
    x.setUTCDate(1);
    x.setUTCMonth(x.getUTCMonth() + months);
    const last = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
    x.setUTCDate(Math.min(day, last));
  }
  return x;
}

export interface Schedule {
  time_interval?: number | null;
  time_unit?: string | null;
  time_due_soon?: number | null;
  time_due_soon_unit?: string | null;
  meter_interval?: number | null;
  meter_due_soon?: number | null;
  base_date?: string | null;
  base_meter?: number | null;
}

/** The next due points from a base, as the reminder's hook computes them. */
export function schedule(s: Schedule) {
  const base = s.base_date ? new Date(s.base_date) : new Date();
  const next = s.time_interval ? addTo(base, s.time_interval, s.time_unit ?? "months") : null;
  const soon = next ? addTo(next, -(s.time_due_soon ?? 0), s.time_due_soon_unit ?? "weeks") : null;
  const nextMeter = s.meter_interval && s.base_meter != null ? s.base_meter + s.meter_interval : null;
  const soonMeter = nextMeter != null ? nextMeter - (s.meter_due_soon ?? 0) : null;
  return { next, soon, nextMeter, soonMeter };
}

/** "Every 3 months or 10,000 km" */
export function intervalText(s: Schedule, unit: string | null | undefined): string {
  const parts: string[] = [];
  if (s.time_interval) parts.push(`${s.time_interval} ${s.time_interval === 1 ? (s.time_unit ?? "months").replace(/s$/, "") : s.time_unit ?? "months"}`);
  if (s.meter_interval) parts.push(`${new Intl.NumberFormat("en-GB").format(s.meter_interval)} ${unit === "hr" ? "hr" : "km"}`);
  return parts.length ? `Every ${parts.join(" or ")}` : "—";
}

/** "in 9 days", "3 days ago", "today" */
export function relDays(value: string | null | undefined, now = new Date()): string {
  if (!value) return "";
  const d = new Date(value);
  const days = Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) / 86400000);
  if (days === 0) return "today";
  return days > 0 ? `in ${days} day${days === 1 ? "" : "s"}` : `${-days} day${days === -1 ? "" : "s"} ago`;
}
