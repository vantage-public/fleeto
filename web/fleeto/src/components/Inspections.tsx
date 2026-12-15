// Chunk 09 components: inspection history, item failures, schedules and forms lists; the answers
// of a submission; the phone's item cards (pass / fail buttons, number with its range, dropdown
// buttons, text, date, camera photo, drawn signature, remark); the acknowledge form; the form
// builder's item editor. Plain props, no data access: the gallery shows every state.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowDown, ArrowUp, Camera, Check, ChevronDown, ChevronUp, Eraser, MessageSquarePlus, Trash2, X } from "lucide-react";
import { RowMenuCell, type MenuItems } from "./ui/menu";
import { date, dateTime, meter as fmtMeter } from "@/lib/format";
import {
  FAILURE_STATUS,
  KIND_LABEL,
  KINDS,
  SCHEDULE_STATUS,
  daysLeftText,
  everyText,
  lines,
  rangeHint,
  seconds,
  type AnswerState,
  type ItemDef,
} from "@/lib/inspection";
import { cn } from "@/lib/utils";
import { Empty, ErrorNote, Loading } from "./fleet";
import { Badge } from "./ui/card";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/input";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { SortTH } from "./DataTable";

export function FailureStatusChip({ status, issueNumber }: { status: string | null | undefined; issueNumber?: number | null }) {
  const s = FAILURE_STATUS[status ?? ""];
  if (!s) return <span className="text-muted-foreground">—</span>;
  return <Badge tone={s.tone}>{status === "open_issue" && issueNumber ? `Issue #${issueNumber}` : s.label}</Badge>;
}

export function ScheduleStatusChip({ status, daysLeft }: { status: string | null | undefined; daysLeft?: number | null }) {
  const s = SCHEDULE_STATUS[status ?? ""];
  if (!s) return <span className="text-muted-foreground">—</span>;
  return <Badge tone={s.tone}>{status === "due_soon" && daysLeft === 0 ? "Due today" : s.label}</Badge>;
}

function failedList(labels: string | null) {
  const xs = (labels ?? "").split(", ").filter(Boolean);
  if (xs.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="text-red-700">
      {xs.slice(0, 2).join(", ")}
      {xs.length > 2 && <span className="text-muted-foreground"> +{xs.length - 2} more</span>}
    </span>
  );
}

// ---------- history ----------

export interface InspectionRow {
  id: string;
  vehicleId: string | null;
  vehicleName: string | null;
  group: string | null;
  form: string | null;
  inspector: string | null;
  status: string | null;
  submittedAt: string | null;
  startedAt: string | null;
  durationS: number | null;
  failed: number | null;
  failedLabels: string | null;
  meter: number | null;
}

export function InspectionTable({
  rows,
  loading,
  error,
  onOpen,
  menu,
  showVehicle = true,
  emptyText = "No inspections here.",
}: {
  rows: InspectionRow[];
  loading?: boolean;
  error?: string | null;
  onOpen?: (r: InspectionRow) => void;
  /** The row "…" (Fleetio: View, Print, Delete). */
  menu?: (r: InspectionRow) => MenuItems;
  showVehicle?: boolean;
  emptyText?: string;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading inspections…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  return (
    <Table>
      <THead>
        <TR>
          {showVehicle && <SortTH column="vehicle.name">Vehicle</SortTH>}
          {showVehicle && <SortTH column="group_name">Group</SortTH>}
          <SortTH column="submitted_at">Submitted</SortTH>
          <SortTH column="duration_s">Duration</SortTH>
          <SortTH column="form.title">Inspection form</SortTH>
          <SortTH column="inspector_name">Inspector</SortTH>
          <SortTH column="failed_count">Failed items</SortTH>
          {menu && <TH className="w-10"><span className="sr-only">Actions</span></TH>}
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id} onClick={() => onOpen?.(r)} className={cn(onOpen && "cursor-pointer")}>
            {showVehicle && <TD className="font-medium">{r.vehicleName ?? "—"}</TD>}
            {showVehicle && <TD className="max-w-40 truncate text-muted-foreground">{r.group ?? "—"}</TD>}
            <TD className="whitespace-nowrap">{r.status === "draft" ? <Badge tone="warning">Draft · started {dateTime(r.startedAt)}</Badge> : dateTime(r.submittedAt)}</TD>
            <TD className="tabular-nums">{seconds(r.durationS)}</TD>
            <TD>{r.form ?? "—"}</TD>
            <TD>{r.inspector ?? "—"}</TD>
            <TD>{failedList(r.failedLabels)}</TD>
            {menu && <RowMenuCell items={menu(r)} label={`Actions for the inspection of ${r.vehicleName ?? "this vehicle"}, ${dateTime(r.submittedAt)}`} />}
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

// ---------- item failures ----------

export interface FailureRow {
  id: string;
  submittedAt: string | null;
  inspectionId: string | null;
  vehicleName: string | null;
  item: string | null;
  answer: string | null;
  remark: string | null;
  form: string | null;
  status: string | null;
  issueId: string | null;
  issueNumber: number | null;
  ackNote: string | null;
}

export function FailureTable({
  rows,
  loading,
  error,
  onOpen,
  menu,
  emptyText = "No failed items here.",
}: {
  rows: FailureRow[];
  loading?: boolean;
  error?: string | null;
  onOpen?: (r: FailureRow) => void;
  /** The row "…": View Inspection, Acknowledge, Create Issue, View Issue. */
  menu?: (r: FailureRow) => MenuItems;
  emptyText?: string;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading failures…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  const acts = !!menu;
  return (
    <Table>
      <THead>
        <TR>
          <SortTH column="submitted_at">Submitted</SortTH>
          <SortTH column="vehicle_name">Vehicle</SortTH>
          <SortTH column="label">Item</SortTH>
          <TH>Answer</TH>
          <TH>Remark</TH>
          <SortTH column="form_title">Inspection form</SortTH>
          <SortTH column="failure_status">Status</SortTH>
          {acts && <TH className="w-10"><span className="sr-only">Actions</span></TH>}
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id} onClick={() => onOpen?.(r)} className={cn(onOpen && "cursor-pointer", "align-top")}>
            <TD className="whitespace-nowrap">{dateTime(r.submittedAt)}</TD>
            <TD className="font-medium">{r.vehicleName ?? "—"}</TD>
            <TD>{r.item ?? "—"}</TD>
            <TD className="text-red-700">{r.answer ?? "—"}</TD>
            <TD className="max-w-56 text-[13px] break-words">{r.remark ?? <span className="text-muted-foreground">—</span>}</TD>
            <TD>{r.form ?? "—"}</TD>
            <TD>
              {r.issueId ? (
                <Link to={`/issues/${encodeURIComponent(r.issueId)}`} onClick={(e) => e.stopPropagation()}>
                  <FailureStatusChip status={r.status} issueNumber={r.issueNumber} />
                </Link>
              ) : (
                <FailureStatusChip status={r.status} />
              )}
              {r.status === "acknowledged" && r.ackNote && <div className="mt-0.5 text-[11px] text-muted-foreground">{r.ackNote}</div>}
            </TD>
            {menu && <RowMenuCell items={menu(r)} label={`Actions for ${r.item ?? "the failed item"} on ${r.vehicleName ?? "this vehicle"}`} />}
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

export function AcknowledgeForm({ item, onSubmit, onCancel }: { item: string | null; onSubmit: (note: string) => Promise<string | null>; onCancel: () => void }) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e: FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setError(await onSubmit(note));
        setBusy(false);
      }}
    >
      <p className="text-[13px] text-muted-foreground">{item} stays on record as acknowledged; no issue is opened.</p>
      <div className="grid gap-1">
        <Label htmlFor="ack-note">Comments</Label>
        <textarea id="ack-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className="rounded-md border border-border bg-card p-2 text-[13px]" />
      </div>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          Acknowledge
        </Button>
      </div>
    </form>
  );
}

// ---------- schedules and forms ----------

export interface ScheduleRow {
  id: string;
  vehicleId: string | null;
  vehicleName: string | null;
  formId: string | null;
  form: string | null;
  status: string | null;
  next: string | null;
  daysLeft: number | null;
  last: string | null;
  lastInspectionId: string | null;
  every: number | null;
  unit: string | null;
}

export function ScheduleTable({
  rows,
  loading,
  error,
  menu,
  showVehicle = true,
  emptyText = "No inspection schedules here.",
}: {
  rows: ScheduleRow[];
  loading?: boolean;
  error?: string | null;
  /** The row "…" (Fleetio: Start Inspection, Skip, …). */
  menu?: (r: ScheduleRow) => MenuItems;
  showVehicle?: boolean;
  emptyText?: string;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading schedules…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  return (
    <Table>
      <THead>
        <TR>
          {showVehicle && <SortTH column="vehicle.name">Vehicle</SortTH>}
          <SortTH column="form.title">Inspection form</SortTH>
          <SortTH column="status">Status</SortTH>
          <SortTH column="next_due_date">Next due</SortTH>
          <SortTH column="last_inspected_on">Last inspected</SortTH>
          <TH>Frequency</TH>
          {menu && <TH className="w-10"><span className="sr-only">Actions</span></TH>}
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id}>
            {showVehicle && <TD className="font-medium">{r.vehicleName ?? "—"}</TD>}
            <TD>{r.form ?? "—"}</TD>
            <TD>
              <ScheduleStatusChip status={r.status} daysLeft={r.daysLeft} />
            </TD>
            <TD className="whitespace-nowrap">
              {r.next ? (
                <>
                  {date(r.next)} <span className={cn("text-xs", (r.daysLeft ?? 0) < 0 ? "font-medium text-red-700" : "text-muted-foreground")}>· {daysLeftText(r.daysLeft)}</span>
                </>
              ) : (
                "—"
              )}
            </TD>
            <TD className="whitespace-nowrap">
              {r.last ? (
                r.lastInspectionId ? (
                  <Link className="text-brand hover:underline" to={`/inspections/${encodeURIComponent(r.lastInspectionId)}`}>
                    {date(r.last)}
                  </Link>
                ) : (
                  date(r.last)
                )
              ) : (
                "—"
              )}
            </TD>
            <TD>{everyText(r.every, r.unit)}</TD>
            {menu && <RowMenuCell items={menu(r)} label={`Actions for the ${r.form ?? "inspection"} schedule of ${r.vehicleName ?? "this vehicle"}`} />}
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

export interface FormRow {
  id: string;
  title: string | null;
  description: string | null;
  color: string | null;
  items: number | null;
  submissions: number | null;
  schedules: number | null;
  appliesTo: string;
  archived: boolean;
}

const DOT: Record<string, string> = { blue: "#2563eb", green: "#16a34a", orange: "#ea580c", red: "#dc2626", purple: "#9333ea", teal: "#0f766e", grey: "#64748b" };

export function FormTable({
  rows,
  loading,
  error,
  onOpen,
  menu,
  emptyText = "Easily customise forms, and schedule recurring inspections.",
}: {
  rows: FormRow[];
  loading?: boolean;
  error?: string | null;
  onOpen?: (r: FormRow) => void;
  /** The row "…": Start Inspection, Make a Copy, Archive / Restore. */
  menu?: (r: FormRow) => MenuItems;
  emptyText?: string;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading forms…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  return (
    <Table>
      <THead>
        <TR>
          <SortTH column="title">Title</SortTH>
          <SortTH column="item_count">Items</SortTH>
          <SortTH column="submission_count">Submissions</SortTH>
          <SortTH column="schedule_count">Schedules</SortTH>
          <TH>Applies to</TH>
          {menu && <TH className="w-10"><span className="sr-only">Actions</span></TH>}
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id} onClick={() => onOpen?.(r)} className={cn(onOpen && "cursor-pointer", "align-top")}>
            <TD>
              <div className="flex items-center gap-2 font-medium">
                <span className="size-2 shrink-0 rounded-full" style={{ background: DOT[r.color ?? ""] ?? DOT.grey }} aria-hidden />
                {r.title}
                {r.archived && <Badge>Archived</Badge>}
              </div>
              {r.description && <div className="text-xs text-muted-foreground">{r.description}</div>}
            </TD>
            <TD className="tabular-nums">{r.items ?? 0}</TD>
            <TD className="tabular-nums">{r.submissions ?? 0}</TD>
            <TD className="tabular-nums">{r.schedules ?? 0}</TD>
            <TD>{r.appliesTo}</TD>
            {menu && <RowMenuCell items={menu(r)} label={`Actions for ${r.title ?? "this form"}`} />}
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

// ---------- the answers of a submission ----------

export interface AnswerRow {
  id: string;
  label: string | null;
  kind: string | null;
  result: string | null;
  text: string | null;
  number: number | null;
  dateValue: string | null;
  remark: string | null;
  hasFile: boolean;
  fileUrl: string | null;
  issueId: string | null;
  issueNumber: number | null;
  status: string | null;
}

export function answerText(a: AnswerRow, unit: string | null): string {
  if (a.kind === "meter") return fmtMeter(a.number, unit);
  if (a.kind === "number") return a.number == null ? "—" : String(a.number);
  if (a.kind === "date") return dateTime(a.dateValue);
  if (a.kind === "photo") return a.hasFile ? "" : "No photo";
  return a.text ?? "—";
}

export function AnswersTable({ rows, unit, loading }: { rows: AnswerRow[]; unit: string | null; loading?: boolean }) {
  if (loading && rows.length === 0) return <Loading label="Loading answers…" />;
  if (rows.length === 0) return <Empty>No answers.</Empty>;
  return (
    <Table>
      <THead>
        <TR>
          <TH>Item</TH>
          <TH>Answer</TH>
          <TH>Remark</TH>
          <TH>Issue</TH>
        </TR>
      </THead>
      <TBody>
        {rows.map((a) => (
          <TR key={a.id} className={cn("align-top", a.result === "fail" && "bg-red-50/60")}>
            <TD className="font-medium">{a.label}</TD>
            <TD>
              <span className={cn(a.result === "fail" && "font-medium text-red-700", a.result === "pass" && a.kind === "pass_fail" && "text-green-700")}>{answerText(a, unit)}</span>
              {a.result === "fail" && a.kind !== "pass_fail" && <Badge tone="danger" className="ml-1.5">Fail</Badge>}
              {a.hasFile && a.fileUrl && (
                <a href={a.fileUrl} target="_blank" rel="noreferrer" className="mt-1 block">
                  <img src={a.fileUrl} alt={a.kind === "signature" ? `Signature of ${a.text ?? "the inspector"}` : `Photo for ${a.label}`} className={cn("rounded border border-border object-contain", a.kind === "signature" ? "h-16 bg-white" : "h-24")} />
                </a>
              )}
            </TD>
            <TD className="max-w-64 text-[13px] break-words">{a.remark ?? <span className="text-muted-foreground">—</span>}</TD>
            <TD>
              {a.issueId ? (
                <Link className="text-brand hover:underline" to={`/issues/${encodeURIComponent(a.issueId)}`}>
                  #{a.issueNumber}
                </Link>
              ) : a.result === "fail" ? (
                <FailureStatusChip status={a.status} />
              ) : (
                "—"
              )}
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

// ---------- the phone: one card per item ----------

export interface ItemCardProps {
  index: number;
  item: ItemDef;
  answer: AnswerState;
  problem?: string | null;
  saving?: boolean;
  saved?: boolean;
  photoUrl?: string | null;
  meterHint?: string | null;
  uploadNote?: string | null;
  onChoice?: (c: "pass" | "fail" | "na") => void;
  onText?: (t: string) => void;
  onNumber?: (n: number | null) => void;
  onDate?: (d: string) => void;
  onRemark?: (r: string) => void;
  onPhoto?: (f: File) => void;
  onSignature?: (png: Blob) => void;
}

function BigButton({ active, tone, children, onClick }: { active: boolean; tone: "pass" | "fail" | "na"; children: ReactNode; onClick: () => void }) {
  const on = { pass: "border-green-600 bg-green-600 text-white", fail: "border-red-600 bg-red-600 text-white", na: "border-slate-500 bg-slate-500 text-white" }[tone];
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className={cn("h-14 flex-1 rounded-lg border-2 text-base font-semibold", active ? on : "border-border bg-card text-foreground")}>
      {children}
    </button>
  );
}

/** A canvas to draw on with a finger; "Use signature" hands back a PNG. */
export function SignaturePad({ onDone, disabled }: { onDone: (png: Blob) => void; disabled?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.width = Math.max(1, Math.round(r.width * 2));
    c.height = Math.max(1, Math.round(r.height * 2));
    const g = c.getContext("2d");
    if (g) {
      g.scale(2, 2);
      g.lineWidth = 2.5;
      g.lineCap = "round";
      g.strokeStyle = "#0f172a";
    }
  }, []);
  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  return (
    <div className="grid gap-2">
      <canvas
        ref={ref}
        aria-label="Draw your signature"
        className="h-32 w-full touch-none rounded-lg border-2 border-dashed border-border bg-white"
        onPointerDown={(e) => {
          if (disabled) return;
          drawing.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          const g = e.currentTarget.getContext("2d");
          const [x, y] = pos(e);
          g?.beginPath();
          g?.moveTo(x, y);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const g = e.currentTarget.getContext("2d");
          const [x, y] = pos(e);
          g?.lineTo(x, y);
          g?.stroke();
          setDirty(true);
        }}
        onPointerUp={() => (drawing.current = false)}
      />
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            const c = ref.current;
            c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
            setDirty(false);
          }}
        >
          <Eraser /> Clear
        </Button>
        <Button type="button" size="sm" disabled={!dirty || disabled} onClick={() => ref.current?.toBlob((b) => b && onDone(b), "image/png")}>
          <Check /> Use signature
        </Button>
      </div>
    </div>
  );
}

export function ItemCard(p: ItemCardProps) {
  const { item, answer } = p;
  const [remarkOpen, setRemarkOpen] = useState(!!answer.remark);
  const [num, setNum] = useState(answer.value_number == null ? "" : String(answer.value_number));
  const [text, setText] = useState(answer.value_text ?? "");
  const [remark, setRemark] = useState(answer.remark ?? "");
  const failed = answer.result === "fail";
  const needsRemark = !!p.problem && /add a remark/.test(p.problem);
  // typed values save a moment after typing stops (and on leaving the field), so Submit never
  // races a value still in the box
  const commitNum = () => {
    const t = num.trim().replace(",", ".");
    const n = t === "" ? null : Number(t);
    if ((n === null || !Number.isNaN(n)) && n !== answer.value_number) p.onNumber?.(n);
  };
  const commitText = () => text !== (answer.value_text ?? "") && p.onText?.(text);
  const commitRemark = () => remark !== (answer.remark ?? "") && p.onRemark?.(remark);
  useEffect(() => {
    const t = setTimeout(() => {
      if (item.kind === "number" || item.kind === "meter") commitNum();
      if (item.kind === "text" || item.kind === "signature") commitText();
      commitRemark();
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [num, text, remark]);
  if (item.kind === "section") {
    return <h2 className="px-1 pt-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{item.label}</h2>;
  }
  const photoInput = (label: string) => (
    <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-[13px] font-medium">
      <Camera className="size-4" /> {label}
      <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => e.target.files?.[0] && p.onPhoto?.(e.target.files[0])} />
    </label>
  );
  return (
    <section
      id={`item-${p.index}`}
      aria-labelledby={`item-${p.index}-label`}
      className={cn("scroll-mt-28 rounded-xl border bg-card p-4", failed ? "border-red-300 bg-red-50/40" : "border-border", p.problem && "ring-2 ring-red-400")}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 id={`item-${p.index}-label`} className="text-[15px] font-semibold">
            {item.label}
            {item.required !== false && <span className="text-red-600"> *</span>}
          </h3>
          {item.short_description && <p className="text-xs text-muted-foreground">{item.short_description}</p>}
          {item.instructions && <p className="mt-1 text-xs whitespace-pre-wrap text-muted-foreground">{item.instructions}</p>}
        </div>
        <span className="flex h-5 items-center text-[11px] text-muted-foreground" aria-live="polite">
          {p.saving ? "Saving…" : p.saved ? (
            <>
              <Check className="size-3 text-green-700" /> Saved
            </>
          ) : null}
        </span>
      </div>

      {item.kind === "pass_fail" && (
        <div className="flex gap-2">
          <BigButton tone="pass" active={answer.result === "pass"} onClick={() => p.onChoice?.("pass")}>
            {item.pass_label || "Pass"}
          </BigButton>
          <BigButton tone="fail" active={answer.result === "fail"} onClick={() => p.onChoice?.("fail")}>
            {item.fail_label || "Fail"}
          </BigButton>
          {item.allow_na && (
            <BigButton tone="na" active={answer.result === "na"} onClick={() => p.onChoice?.("na")}>
              N/A
            </BigButton>
          )}
        </div>
      )}

      {(item.kind === "number" || item.kind === "meter") && (
        <div className="grid gap-1">
          <div className="flex items-center gap-2">
            <Input
              aria-label={item.label}
              inputMode="decimal"
              className="h-12 text-lg"
              value={num}
              onChange={(e) => setNum(e.target.value)}
              onBlur={commitNum}
            />
            <span className="text-muted-foreground">{item.kind === "meter" ? "km" : item.unit}</span>
          </div>
          {item.kind === "number" && rangeHint(item) && <p className={cn("text-xs", failed ? "font-medium text-red-700" : "text-muted-foreground")}>{rangeHint(item)}</p>}
          {item.kind === "meter" && p.meterHint && <p className="text-xs text-muted-foreground">{p.meterHint}</p>}
        </div>
      )}

      {item.kind === "dropdown" && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {lines(item.choices).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={answer.value_text === c}
              onClick={() => p.onText?.(c)}
              className={cn(
                "h-12 rounded-lg border-2 text-[15px] font-medium",
                answer.value_text === c ? (lines(item.fail_choices).includes(c) ? "border-red-600 bg-red-600 text-white" : "border-brand bg-brand text-white") : "border-border bg-card",
              )}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {item.kind === "text" && (
        <textarea aria-label={item.label} rows={3} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => void commitText()} className="w-full rounded-lg border border-border bg-card p-2 text-[15px]" />
      )}

      {item.kind === "date" && <Input aria-label={item.label} type="datetime-local" className="h-12" defaultValue={answer.value_date?.slice(0, 16) ?? ""} onBlur={(e) => p.onDate?.(e.target.value)} />}

      {item.kind === "photo" && (
        <div className="flex flex-wrap items-center gap-3">
          {p.photoUrl && <img src={p.photoUrl} alt={`Photo for ${item.label}`} className="h-24 rounded-lg border border-border object-cover" />}
          {photoInput(p.photoUrl ? "Retake photo" : "Take photo")}
        </div>
      )}

      {item.kind === "signature" && (
        <div className="grid gap-3">
          <div className="grid gap-1">
            <Label htmlFor={`sig-${p.index}`}>Your name</Label>
            <Input id={`sig-${p.index}`} className="h-11" value={text} onChange={(e) => setText(e.target.value)} onBlur={() => void commitText()} />
          </div>
          {p.photoUrl ? (
            <img src={p.photoUrl} alt={`Signature of ${text}`} className="h-20 rounded-lg border border-border bg-white object-contain" />
          ) : (
            <SignaturePad onDone={(b) => p.onSignature?.(b)} />
          )}
        </div>
      )}

      {p.uploadNote && <p className="mt-2 text-xs text-amber-800">{p.uploadNote}</p>}

      {item.kind !== "signature" && item.kind !== "photo" && (
        <div className="mt-3">
          {!remarkOpen && !needsRemark ? (
            <button type="button" className="inline-flex items-center gap-1 text-[13px] text-brand" onClick={() => setRemarkOpen(true)}>
              <MessageSquarePlus className="size-4" /> Add remark
            </button>
          ) : (
            <div className="grid gap-2">
              <textarea
                aria-label={`Remark on ${item.label}`}
                rows={2}
                placeholder={failed ? "What is wrong?" : "Remark"}
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                onBlur={() => void commitRemark()}
                className="w-full rounded-lg border border-border bg-card p-2 text-[14px]"
              />
              <div className="flex flex-wrap items-center gap-2">
                {p.photoUrl && <img src={p.photoUrl} alt={`Remark photo for ${item.label}`} className="h-14 rounded border border-border object-cover" />}
                {photoInput(p.photoUrl ? "Retake photo" : "Add photo")}
              </div>
            </div>
          )}
        </div>
      )}

      {p.problem && (
        <p role="alert" className="mt-2 text-[13px] font-medium text-red-700">
          {p.problem}
        </p>
      )}
    </section>
  );
}

// ---------- the builder ----------

export interface ItemEdit extends ItemDef {
  id: string;
  position: number | null;
  active: boolean;
}

/** One item of the form builder: its label, kind settings and a phone preview. */
export function ItemEditor({
  item,
  first,
  last,
  onSave,
  onMove,
  onRemove,
}: {
  item: ItemEdit;
  first?: boolean;
  last?: boolean;
  onSave: (patch: Partial<ItemDef> & { active?: boolean }) => Promise<string | null>;
  onMove?: (dir: "up" | "down") => void;
  onRemove?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<ItemEdit>(item);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setV(item), [item]);
  const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const patch: Partial<ItemDef> = { label: v.label, short_description: v.short_description, required: v.required, instructions: v.instructions };
    if (v.kind === "pass_fail") Object.assign(patch, { pass_label: v.pass_label, fail_label: v.fail_label, allow_na: v.allow_na, remark_on_fail: v.remark_on_fail, remark_on_pass: v.remark_on_pass });
    if (v.kind === "number") Object.assign(patch, { min: v.min, max: v.max, unit: v.unit, remark_on_fail: v.remark_on_fail });
    if (v.kind === "dropdown") Object.assign(patch, { choices: v.choices, fail_choices: v.fail_choices, remark_on_fail: v.remark_on_fail });
    const err = await onSave(patch);
    setBusy(false);
    setError(err);
    if (!err) setOpen(false);
  }
  return (
    <div className={cn("rounded-lg border bg-card", item.active ? "border-border" : "border-dashed opacity-70")}>
      <div className="flex items-center gap-2 px-3 py-2">
        <span className="w-6 text-right text-xs text-muted-foreground tabular-nums">{item.position}</span>
        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="block truncate font-medium">{item.label}</span>
          <span className="text-xs text-muted-foreground">
            {KIND_LABEL[item.kind] ?? item.kind}
            {item.kind !== "section" && (item.required === false ? " · optional" : " · required")}
            {!item.active && " · switched off"}
          </span>
        </button>
        {onMove && (
          <>
            <Button type="button" size="sm" variant="ghost" aria-label="Move up" disabled={first} onClick={() => onMove("up")}>
              <ArrowUp />
            </Button>
            <Button type="button" size="sm" variant="ghost" aria-label="Move down" disabled={last} onClick={() => onMove("down")}>
              <ArrowDown />
            </Button>
          </>
        )}
        <Button type="button" size="sm" variant="ghost" aria-label={open ? "Close" : "Edit"} onClick={() => setOpen(!open)}>
          {open ? <ChevronUp /> : <ChevronDown />}
        </Button>
      </div>
      {open && (
        <form className="grid gap-3 border-t border-border p-3 lg:grid-cols-[1fr_18rem]" onSubmit={(e) => void save(e)}>
          <div className="grid content-start gap-3">
            <div className="grid gap-1">
              <Label htmlFor={`il-${item.id}`}>Label *</Label>
              <Input id={`il-${item.id}`} value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} />
            </div>
            {item.kind !== "section" && (
              <>
                <div className="grid gap-1">
                  <Label htmlFor={`is-${item.id}`}>Short description</Label>
                  <Input id={`is-${item.id}`} value={v.short_description ?? ""} onChange={(e) => setV({ ...v, short_description: e.target.value })} />
                </div>
                <label className="flex items-center gap-2 text-[13px]">
                  <input type="checkbox" checked={v.required !== false} onChange={(e) => setV({ ...v, required: e.target.checked })} /> Required
                </label>
              </>
            )}
            {item.kind === "pass_fail" && (
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="grid gap-1">
                  <Label htmlFor={`ip-${item.id}`}>Pass label</Label>
                  <Input id={`ip-${item.id}`} value={v.pass_label ?? ""} onChange={(e) => setV({ ...v, pass_label: e.target.value })} />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor={`if-${item.id}`}>Fail label</Label>
                  <Input id={`if-${item.id}`} value={v.fail_label ?? ""} onChange={(e) => setV({ ...v, fail_label: e.target.value })} />
                </div>
                <label className="flex items-center gap-2 text-[13px]">
                  <input type="checkbox" checked={!!v.allow_na} onChange={(e) => setV({ ...v, allow_na: e.target.checked })} /> Enable N/A
                </label>
                <label className="flex items-center gap-2 text-[13px]">
                  <input type="checkbox" checked={!!v.remark_on_pass} onChange={(e) => setV({ ...v, remark_on_pass: e.target.checked })} /> Require photo or comment for Pass
                </label>
              </div>
            )}
            {item.kind === "number" && (
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="grid gap-1">
                  <Label htmlFor={`imin-${item.id}`}>Passing minimum</Label>
                  <Input id={`imin-${item.id}`} inputMode="decimal" placeholder="No minimum" value={v.min ?? ""} onChange={(e) => setV({ ...v, min: num(e.target.value) })} />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor={`imax-${item.id}`}>Passing maximum</Label>
                  <Input id={`imax-${item.id}`} inputMode="decimal" placeholder="No maximum" value={v.max ?? ""} onChange={(e) => setV({ ...v, max: num(e.target.value) })} />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor={`iu-${item.id}`}>Unit</Label>
                  <Input id={`iu-${item.id}`} placeholder="mm, bar" value={v.unit ?? ""} onChange={(e) => setV({ ...v, unit: e.target.value })} />
                </div>
              </div>
            )}
            {item.kind === "dropdown" && (
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="grid gap-1">
                  <Label htmlFor={`ic-${item.id}`}>Choices (one per line)</Label>
                  <textarea id={`ic-${item.id}`} rows={4} value={v.choices ?? ""} onChange={(e) => setV({ ...v, choices: e.target.value })} className="rounded-md border border-border bg-card p-2 text-[13px]" />
                </div>
                <div className="grid content-start gap-1">
                  <span className="text-[13px] font-medium">Fail the item if chosen</span>
                  {lines(v.choices).map((c) => {
                    const fails = lines(v.fail_choices);
                    return (
                      <label key={c} className="flex items-center gap-2 text-[13px]">
                        <input
                          type="checkbox"
                          checked={fails.includes(c)}
                          onChange={(e) => setV({ ...v, fail_choices: (e.target.checked ? [...fails, c] : fails.filter((x) => x !== c)).join("\n") })}
                        />
                        {c}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
            {(item.kind === "pass_fail" || item.kind === "number" || item.kind === "dropdown") && (
              <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={!!v.remark_on_fail} onChange={(e) => setV({ ...v, remark_on_fail: e.target.checked })} /> Require photo or comment for Fail
              </label>
            )}
            {error && (
              <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
                {error}
              </p>
            )}
            <div className="flex flex-wrap justify-between gap-2">
              <span className="flex gap-2">
                {onRemove && (
                  <Button type="button" size="sm" variant="ghost" onClick={onRemove}>
                    <Trash2 /> {item.active ? "Remove" : "Delete"}
                  </Button>
                )}
                {!item.active && (
                  <Button type="button" size="sm" variant="outline" onClick={() => void onSave({ active: true })}>
                    Switch on
                  </Button>
                )}
              </span>
              <span className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => (setV(item), setOpen(false))}>
                  <X /> Cancel
                </Button>
                <Button type="submit" size="sm" disabled={busy}>
                  Save item
                </Button>
              </span>
            </div>
          </div>
          <div className="rounded-xl border border-border bg-muted/40 p-2" aria-label="Phone preview">
            <div className="mb-1 text-[11px] text-muted-foreground">On the phone</div>
            <div className="pointer-events-none">
              <ItemCard index={0} item={v} answer={{ result: null, value_text: null, value_number: null, value_date: null, remark: null, has_file: false }} />
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

/** The builder's palette: "Add item: Pass / Fail, Meter, …" */
export function KindPalette({ onAdd, disabled }: { onAdd: (kind: string) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[13px] text-muted-foreground">Add item:</span>
      {KINDS.map((k) => (
        <Button key={k} type="button" size="sm" variant="outline" disabled={disabled} onClick={() => onAdd(k)}>
          {KIND_LABEL[k]}
        </Button>
      ))}
    </div>
  );
}
