// Chunks 10 / 11 helpers: part units, quantities, purchase order statuses, file types and the
// routes of the records a file is attached to.

export const UNITS = ["each", "set", "pair", "litre", "metre", "kg", "tube", "box"] as const;
export type PartUnit = (typeof UNITS)[number];

export const UNIT_LABELS: Record<string, string> = {
  each: "Each",
  set: "Set",
  pair: "Pair",
  litre: "Litre (L)",
  metre: "Metre (m)",
  kg: "Kilogram (kg)",
  tube: "Tube",
  box: "Box",
};

// The symbol after a quantity: "12 L", "3 m", "2 kg"; countable units show none ("4").
const SYMBOLS: Record<string, string> = { litre: "L", metre: "m", kg: "kg" };
const WORDS: Record<string, [string, string]> = { set: ["set", "sets"], pair: ["pair", "pairs"], tube: ["tube", "tubes"], box: ["box", "boxes"] };
export const unitSymbol = (unit: string | null | undefined) => SYMBOLS[unit ?? ""] ?? WORDS[unit ?? ""]?.[1] ?? "";

const qtyFmt = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 });
export function qty(n: number | null | undefined, unit?: string | null): string {
  if (n == null) return "—";
  const w = WORDS[unit ?? ""];
  if (w) return `${qtyFmt.format(n)} ${n === 1 ? w[0] : w[1]}`;
  const s = SYMBOLS[unit ?? ""];
  return s ? `${qtyFmt.format(n)} ${s}` : qtyFmt.format(n);
}
export const signedQty = (n: number | null | undefined, unit?: string | null) =>
  n == null ? "—" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${qty(Math.abs(n), unit)}`;

const eur2 = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR" });
export const eur = (n: number | null | undefined) => (n == null ? "—" : eur2.format(n));
/** "€8.98 / L", "€12.00 each" */
export function unitPrice(cost: number | null | undefined, unit: string | null | undefined): string {
  if (cost == null) return "—";
  const s = SYMBOLS[unit ?? ""] ?? WORDS[unit ?? ""]?.[0];
  return s ? `${eur2.format(cost)} / ${s}` : `${eur2.format(cost)} each`;
}

export const poNumber = (n: number | null | undefined) => (n == null ? "PO-…" : `PO-${n}`);

export type PoStatus = "draft" | "ordered" | "partial" | "received" | "closed" | "cancelled";
export const PO_STATUS: Record<PoStatus, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-slate-100 text-slate-700" },
  ordered: { label: "Ordered", cls: "bg-blue-100 text-blue-800" },
  partial: { label: "Partly received", cls: "bg-amber-100 text-amber-800" },
  received: { label: "Received", cls: "bg-green-100 text-green-800" },
  closed: { label: "Closed", cls: "bg-slate-200 text-slate-700" },
  cancelled: { label: "Cancelled", cls: "bg-red-100 text-red-800" },
};
export const PO_STATUSES = Object.keys(PO_STATUS) as PoStatus[];

export const ENTRY_KIND: Record<string, { label: string; cls: string }> = {
  initial: { label: "Opening", cls: "bg-slate-100 text-slate-700" },
  count: { label: "Count", cls: "bg-violet-100 text-violet-800" },
  adjustment: { label: "Adjustment", cls: "bg-amber-100 text-amber-800" },
  transfer: { label: "Transfer", cls: "bg-sky-100 text-sky-800" },
  work_order: { label: "Work order", cls: "bg-orange-100 text-orange-800" },
  purchase_order: { label: "Purchase order", cls: "bg-green-100 text-green-800" },
};

// ---------- files (chunk 11) ----------

export const MAX_FILE = 20 * 1024 * 1024;
export const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.oasis.opendocument.text",
  "application/vnd.oasis.opendocument.spreadsheet",
];
// Some browsers give HEIC photos or CSV files no type (or a vague one): guess from the name.
const BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
  txt: "text/plain",
  csv: "text/csv",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
};
export function fileType(name: string, type: string): string {
  const t = type.toLowerCase();
  if (ACCEPTED_TYPES.includes(t)) return t;
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return BY_EXT[ext] ?? t;
}
/** Why the file can't be sent, or null. Checked before calling the server. */
export function fileProblem(name: string, type: string, size: number): string | null {
  if (size <= 0) return "The file is empty";
  if (size > MAX_FILE) return "Files up to 20 MB";
  if (!ACCEPTED_TYPES.includes(fileType(name, type))) return "This file type isn't accepted. Use a photo, a PDF, an Office document or a text file.";
  return null;
}
export const ACCEPT_ATTR = [...ACCEPTED_TYPES, ...Object.keys(BY_EXT).map((e) => `.${e}`)].join(",");

export type FileFamily = "image" | "pdf" | "word" | "sheet" | "text" | "other";
export function fileFamily(contentType: string | null | undefined): FileFamily {
  const t = (contentType ?? "").toLowerCase();
  if (t.startsWith("image/")) return "image";
  if (t === "application/pdf") return "pdf";
  if (t.includes("word") || t.includes("opendocument.text")) return "word";
  if (t.includes("excel") || t.includes("spreadsheet") || t === "text/csv") return "sheet";
  if (t.startsWith("text/")) return "text";
  return "other";
}
export const FAMILY_LABEL: Record<FileFamily, string> = { image: "Image", pdf: "PDF", word: "Document", sheet: "Spreadsheet", text: "Text", other: "File" };

export function fileSize(n: number | null | undefined): string {
  if (n == null) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 102.4) / 10} KB`;
  return `${Math.round(n / (1024 * 104.8576)) / 10} MB`;
}

export const SUBJECT_LABEL: Record<string, string> = {
  vehicle: "Vehicle",
  contact: "Contact",
  vendor: "Vendor",
  issue: "Issue",
  work_order: "Work order",
  service_entry: "Service entry",
  fuel_entry: "Fuel entry",
  charging_entry: "Charging entry",
  inspection: "Inspection",
  part: "Part",
  purchase_order: "Purchase order",
};
const SUBJECT_ROUTE: Record<string, string> = {
  vehicle: "/vehicles/",
  contact: "/contacts/",
  vendor: "/vendors/",
  issue: "/issues/",
  work_order: "/work-orders/",
  service_entry: "/service-history/",
  fuel_entry: "/fuel/",
  inspection: "/inspections/",
  part: "/parts/",
  purchase_order: "/purchase-orders/",
};
/** The page of the record a file belongs to, or null (charging entries have no page). */
export function subjectPath(type: string | null | undefined, id: string | null | undefined): string | null {
  const base = SUBJECT_ROUTE[type ?? ""];
  return base && id ? base + encodeURIComponent(id) : null;
}

export const fileUrl = (id: string) => `/media/files/${id}`;
export const thumbUrl = (id: string) => `/media/thumbs/${id}`;
