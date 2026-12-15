// Display helpers. Units are fixed metric and money is EUR (agents/README.md).

const num = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
const eur = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const dayTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function meter(value: number | null | undefined, unit: string | null | undefined): string {
  if (value == null) return "—";
  return `${num.format(value)} ${unit === "hr" ? "hr" : "km"}`;
}

export function money(value: number | null | undefined): string {
  return value == null ? "—" : eur.format(value);
}

function toDate(value: unknown): Date | null {
  if (value == null || value === "") return null;
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function date(value: unknown): string {
  const d = toDate(value);
  return d ? day.format(d) : "—";
}

// "15 Dec, 12:46" this year; "3 Mar 2025, 09:10" for an older (or future-year) time.
const dayTimeYear = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function dateTime(value: unknown, now: Date = new Date()): string {
  const d = toDate(value);
  if (!d) return "—";
  return (d.getFullYear() === now.getFullYear() ? dayTime : dayTimeYear).format(d);
}

export function ago(value: unknown, now: Date = new Date()): string {
  const d = toDate(value);
  if (!d) return "never";
  const s = Math.round((now.getTime() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export function vehicleLine(v: { year?: number | null; make?: string | null; model?: string | null }): string {
  return [v.year, v.make, v.model].filter((x) => x != null && x !== "").join(" ") || "—";
}

// Vehicle status colours: the status row's own colour name (Fleetio's palette words) as a CSS colour.
const STATUS_COLORS: Record<string, string> = {
  green: "#16a34a",
  yellow: "#ca8a04",
  orange: "#ea580c",
  red: "#dc2626",
  blue: "#2563eb",
  purple: "#9333ea",
  gray: "#64748b",
  grey: "#64748b",
};

export function statusColor(name: string | null | undefined): string {
  if (!name) return STATUS_COLORS.gray!;
  return STATUS_COLORS[name.toLowerCase()] ?? (name.startsWith("#") ? name : STATUS_COLORS.gray!);
}

// chunk 02: "13h 3m", "4d 2h" between two times (end missing = now).
export function duration(start: unknown, end: unknown, now: Date = new Date()): string {
  const s = toDate(start);
  if (!s) return "—";
  const e = toDate(end) ?? now;
  const mins = Math.max(0, Math.round((e.getTime() - s.getTime()) / 60000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

// The value of a <input type="datetime-local"> for a time (local), and back to ISO (UTC).
export function toLocalInput(value: unknown): string {
  const d = toDate(value);
  if (!d) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function fromLocalInput(value: string): string | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  manager: "Fleet manager",
  technician: "Technician",
  driver: "Driver",
};

export function initials(name: string | null | undefined): string {
  if (!name) return "?";
  const clean = name.replace(/[^A-Za-z0-9 ]/g, " ").trim();
  const parts = clean.split(/\s+/);
  const first = parts[0] ?? "";
  if (parts.length > 1) return (first[0]! + parts[1]![0]!).toUpperCase();
  return first.slice(0, 2).toUpperCase();
}
