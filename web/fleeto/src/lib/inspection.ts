// Chunks 08/09 display helpers and the phone's copy of the inspection rules (lib/inspection.rhai
// is the rule; the phone shows every problem at once before it calls submit_inspection, which
// checks again).

export const RENEWAL_STATUS: Record<string, { label: string; tone: "danger" | "warning" | "success" | "neutral" }> = {
  overdue: { label: "Overdue", tone: "danger" },
  due_soon: { label: "Due soon", tone: "warning" },
  ok: { label: "Upcoming", tone: "success" },
  inactive: { label: "Inactive", tone: "neutral" },
};

export const SCHEDULE_STATUS = RENEWAL_STATUS;

export const FAILURE_STATUS: Record<string, { label: string; tone: "danger" | "warning" | "success" | "neutral" }> = {
  needs_action: { label: "Needs action", tone: "danger" },
  open_issue: { label: "Open issue", tone: "warning" },
  acknowledged: { label: "Acknowledged", tone: "neutral" },
  resolved: { label: "Resolved", tone: "success" },
};

export const KIND_LABEL: Record<string, string> = {
  pass_fail: "Pass / Fail",
  meter: "Meter",
  number: "Number",
  dropdown: "Dropdown",
  text: "Free text",
  date: "Date / time",
  photo: "Photo",
  signature: "Signature",
  section: "Section",
};
export const KINDS = Object.keys(KIND_LABEL);

/** "11 s", "4 min", "1 h 5 min" */
export function seconds(s: number | null | undefined): string {
  if (s == null) return "—";
  if (s < 60) return `${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** "Every day", "Every 2 weeks" */
export function everyText(every: number | null | undefined, unit: string | null | undefined): string {
  const n = every ?? 1;
  const u = unit ?? "days";
  return n === 1 ? `Every ${u.replace(/s$/, "")}` : `Every ${n} ${u}`;
}

/** "5 days overdue", "due today", "in 3 days" from a days-left number */
export function daysLeftText(n: number | null | undefined): string {
  if (n == null) return "";
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n > 0) return `in ${n} days`;
  return n === -1 ? "1 day overdue" : `${-n} days overdue`;
}

export const lines = (s: string | null | undefined) =>
  (s ?? "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);

export interface ItemDef {
  kind: string;
  label: string;
  required?: boolean | null;
  pass_label?: string | null;
  fail_label?: string | null;
  allow_na?: boolean | null;
  min?: number | null;
  max?: number | null;
  unit?: string | null;
  choices?: string | null;
  fail_choices?: string | null;
  remark_on_fail?: boolean | null;
  remark_on_pass?: boolean | null;
  short_description?: string | null;
  instructions?: string | null;
}

export interface AnswerState {
  result: string | null;
  value_text: string | null;
  value_number: number | null;
  value_date: string | null;
  remark: string | null;
  has_file: boolean;
}

/** The first problem of one answer, as submit_inspection says it, or null. */
export function answerProblem(item: ItemDef, a: AnswerState): string | null {
  const k = item.kind;
  if (k === "section") return null;
  const blank = (v: string | null) => v == null || v.trim() === "";
  const empty =
    k === "pass_fail" ? blank(a.result)
    : k === "photo" ? !a.has_file
    : k === "signature" ? blank(a.value_text) && !a.has_file
    : blank(a.value_text) && a.value_number == null && blank(a.value_date) && !a.has_file;
  if (empty) {
    if (item.required === false) return null;
    if (k === "meter") return `Enter the ${item.label.toLowerCase()} reading`;
    if (k === "photo") return `Add the photo for ${item.label}`;
    if (k === "signature") return "Sign the inspection";
    return `Answer ${item.label}`;
  }
  const remark = !blank(a.remark) || a.has_file;
  if (k === "pass_fail" || k === "number" || k === "dropdown") {
    if (a.result === "fail" && item.remark_on_fail && !remark) return `${item.label} failed: add a remark or a photo`;
    if (a.result === "pass" && item.remark_on_pass && !remark) return `${item.label} passed: add a remark or a photo`;
  }
  return null;
}

/** "3 mm or more", "between 7 and 9 bar" */
export function rangeHint(item: ItemDef): string | null {
  const u = item.unit ? ` ${item.unit}` : "";
  if (item.min != null && item.max != null) return `Pass between ${item.min} and ${item.max}${u}`;
  if (item.min != null) return `Pass at ${item.min}${u} or more`;
  if (item.max != null) return `Pass at ${item.max}${u} or less`;
  return null;
}

/** The suggested next due date of a renewal: the old due date plus the type's interval. */
export function suggestNext(due: string | null | undefined, months: number | null | undefined): string {
  if (!due || !months) return "";
  const d = new Date(due);
  if (Number.isNaN(d.getTime())) return "";
  const day = d.getUTCDate();
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  x.setUTCMonth(x.getUTCMonth() + months);
  const last = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate();
  x.setUTCDate(Math.min(day, last));
  return x.toISOString().slice(0, 10);
}

export const todayIso = () => new Date().toISOString().slice(0, 10);

/** The web path of an answer's photo or signature (the API's media route, read as the session). */
export const fileUrl = (answerId: string, version?: string | null) =>
  `/media/inspection-files/${encodeURIComponent(answerId)}${version ? `?v=${encodeURIComponent(version)}` : ""}`;
