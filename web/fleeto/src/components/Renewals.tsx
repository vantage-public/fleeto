// Chunk 08 components: the renewal list (vehicle or contact renewals), the Renew dialog's form and
// the add / edit renewal form. Plain props, no data access: the gallery shows every state.
import { useEffect, useState, type FormEvent } from "react";
import { RefreshCw } from "lucide-react";
import { date } from "@/lib/format";
import { RENEWAL_STATUS, daysLeftText, suggestNext, todayIso } from "@/lib/inspection";
import { cn } from "@/lib/utils";
import { Empty, ErrorNote, Loading, type Option } from "./fleet";
import { Badge } from "./ui/card";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/input";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { SortTH } from "./DataTable";
import { RowMenuCell, type MenuItems } from "./ui/menu";

export function RenewalStatusChip({ status }: { status: string | null | undefined }) {
  const s = RENEWAL_STATUS[status ?? ""];
  return s ? <Badge tone={s.tone}>{s.label}</Badge> : <span className="text-muted-foreground">—</span>;
}

export interface RenewalRow {
  id: string;
  subject: string | null;
  subjectId: string | null;
  type: string | null;
  status: string | null;
  due: string | null;
  daysLeft: number | null;
  lastRenewed: string | null;
  intervalMonths?: number | null;
}

/** "29 Dec 2026 · in 14 days", red when overdue */
export function DueDate({ due, daysLeft }: { due: string | null; daysLeft: number | null }) {
  if (!due) return <>—</>;
  return (
    <span className="whitespace-nowrap">
      {date(due)} <span className={cn("text-xs", daysLeft != null && daysLeft < 0 ? "font-medium text-red-700" : "text-muted-foreground")}>· {daysLeftText(daysLeft)}</span>
    </span>
  );
}

export function RenewalTable({
  rows,
  subjectLabel,
  loading,
  error,
  onOpen,
  onRenew,
  menu,
  showSubject = true,
  emptyText = "No renewals here.",
}: {
  /** The row's "…" menu (Fleetio: View, Edit, …); Renew is added after these when `onRenew` is given. */
  menu?: (r: RenewalRow) => MenuItems;
  rows: RenewalRow[];
  subjectLabel: string;
  loading?: boolean;
  error?: string | null;
  onOpen?: (r: RenewalRow) => void;
  /** "Renew" in the row's "…" menu, for people who may renew */
  onRenew?: (r: RenewalRow) => void;
  showSubject?: boolean;
  emptyText?: string;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading renewals…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  const hasMenu = !!menu || !!onRenew;
  const items = (r: RenewalRow): MenuItems => [...(menu?.(r) ?? []), onRenew && r.status !== "inactive" && { label: "Renew", icon: RefreshCw, onSelect: () => onRenew(r) }];
  return (
    <Table>
      <THead>
        <TR>
          {showSubject && <SortTH column="subject_name">{subjectLabel}</SortTH>}
          <SortTH column="renewal_type.name">Renewal type</SortTH>
          <SortTH column="status">Status</SortTH>
          <SortTH column="next_due_date">Due date</SortTH>
          <SortTH column="last_renewed_on">Last renewed</SortTH>
          {hasMenu && <TH className="w-10" aria-label="Actions" />}
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id} onClick={() => onOpen?.(r)} className={cn(onOpen && "cursor-pointer")}>
            {showSubject && <TD className="font-medium">{r.subject ?? "—"}</TD>}
            <TD>{r.type ?? "—"}</TD>
            <TD>
              <RenewalStatusChip status={r.status} />
            </TD>
            <TD>{r.status === "inactive" ? <span className="text-muted-foreground">{date(r.due)}</span> : <DueDate due={r.due} daysLeft={r.daysLeft} />}</TD>
            <TD className="whitespace-nowrap">{r.lastRenewed ? date(r.lastRenewed) : "—"}</TD>
            {hasMenu && <RowMenuCell items={items(r)} label={`Actions for ${r.type ?? "renewal"}${r.subject ? ` of ${r.subject}` : ""}`} />}
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

export interface RenewValues {
  renewed_on: string;
  next_due_date: string;
  cost: string;
  vendor: string;
  note: string;
}

/** The Renew dialog: "Renew Insurance for BSA104TRNS". Cost and vendor for vehicle renewals. */
export function RenewForm({
  row,
  vehicle,
  vendors,
  onSubmit,
  onCancel,
}: {
  row: RenewalRow;
  vehicle: boolean;
  vendors: Option[];
  onSubmit: (v: RenewValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const suggested = suggestNext(row.due, row.intervalMonths);
  const [v, setV] = useState<RenewValues>({ renewed_on: todayIso(), next_due_date: suggested, cost: "", vendor: "", note: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof RenewValues, x: string) => setV({ ...v, [k]: x });
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(await onSubmit(v));
    setBusy(false);
  }
  return (
    <form className="grid gap-3" onSubmit={(e) => void submit(e)}>
      <p className="text-[13px] text-muted-foreground">
        Due {date(row.due)}. Renewing moves it to the next due date and keeps this renewal on its timeline.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1">
          <Label htmlFor="rn-on">Renewed on</Label>
          <Input id="rn-on" type="date" value={v.renewed_on} onChange={(e) => set("renewed_on", e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="rn-next">
            Next due date * {row.intervalMonths ? <span className="font-normal text-muted-foreground">(+{row.intervalMonths} months)</span> : null}
          </Label>
          <Input id="rn-next" type="date" value={v.next_due_date} onChange={(e) => set("next_due_date", e.target.value)} />
        </div>
        {vehicle && (
          <>
            <div className="grid gap-1">
              <Label htmlFor="rn-cost">Cost (EUR)</Label>
              <Input id="rn-cost" inputMode="decimal" placeholder="Booked as an expense" value={v.cost} onChange={(e) => set("cost", e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="rn-vendor">Vendor</Label>
              <select id="rn-vendor" value={v.vendor} onChange={(e) => set("vendor", e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
                <option value="">—</option>
                {vendors.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>
      <div className="grid gap-1">
        <Label htmlFor="rn-note">Note</Label>
        <Input id="rn-note" placeholder="Policy number, certificate…" value={v.note} onChange={(e) => set("note", e.target.value)} />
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
          {busy ? "Renewing…" : "Renew"}
        </Button>
      </div>
    </form>
  );
}

export interface RenewalValues {
  subject: string;
  renewal_type: string;
  next_due_date: string;
  due_soon: string;
  due_soon_unit: string;
  notify: boolean;
  active: boolean;
}

export interface TypeOption extends Option {
  intervalMonths: number | null;
}

/** The renewal form's id, for the page header's Save button. */
export const RENEWAL_FORM = "renewal-form";

/** Add / edit a renewal. Types the subject already has are greyed out with Fleetio's reason. */
export function RenewalForm({
  initial,
  editing,
  subjectLabel,
  subjects,
  types,
  taken,
  onSubject,
  onSubmit,
  onCancel,
}: {
  initial: RenewalValues;
  editing: boolean;
  subjectLabel: string;
  subjects: Option[];
  types: TypeOption[];
  /** renewal type ids the chosen subject already has (other than this renewal) */
  taken: (subject: string) => string[];
  /** Told the chosen subject, so the page can ask the server which types it already has. */
  onSubject?: (subject: string) => void;
  onSubmit: (v: RenewalValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  useEffect(() => onSubject?.(v.subject), [v.subject, onSubject]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const has = taken(v.subject);
  const subjectName = subjects.find((s) => s.value === v.subject)?.label ?? "";
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(await onSubmit(v));
    setBusy(false);
  }
  return (
    <form id={RENEWAL_FORM} className="grid max-w-2xl gap-3" onSubmit={(e) => void submit(e)}>
      <div className="grid gap-1">
        <Label htmlFor="rf-subject">{subjectLabel} *</Label>
        <select id="rf-subject" disabled={editing} value={v.subject} onChange={(e) => setV({ ...v, subject: e.target.value })} className="h-9 rounded-md border border-border bg-card px-2">
          <option value="">Pick…</option>
          {subjects.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1">
        <Label htmlFor="rf-type">{subjectLabel} renewal type *</Label>
        <select id="rf-type" disabled={editing} value={v.renewal_type} onChange={(e) => setV({ ...v, renewal_type: e.target.value })} className="h-9 rounded-md border border-border bg-card px-2">
          <option value="">Pick…</option>
          {types.map((t) => {
            const off = has.includes(t.value);
            return (
              <option key={t.value} value={t.value} disabled={off}>
                {off ? `${t.label} - ${subjectName || "this one"} already has a reminder of this type` : t.label}
              </option>
            );
          })}
        </select>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="grid gap-1">
          <Label htmlFor="rf-due">Due date *</Label>
          <Input id="rf-due" type="date" value={v.next_due_date} onChange={(e) => setV({ ...v, next_due_date: e.target.value })} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="rf-soon">Due soon threshold</Label>
          <Input id="rf-soon" className="w-20" inputMode="numeric" value={v.due_soon} onChange={(e) => setV({ ...v, due_soon: e.target.value })} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="rf-unit">&nbsp;</Label>
          <select id="rf-unit" aria-label="Threshold unit" value={v.due_soon_unit} onChange={(e) => setV({ ...v, due_soon_unit: e.target.value })} className="h-9 rounded-md border border-border bg-card px-2">
            <option value="days">day(s)</option>
            <option value="weeks">week(s)</option>
            <option value="months">month(s)</option>
          </select>
        </div>
      </div>
      <label className="flex items-start gap-2 text-[13px]">
        <input type="checkbox" checked={v.notify} onChange={(e) => setV({ ...v, notify: e.target.checked })} className="mt-0.5" />
        <span>
          Enable notifications
          <span className="block text-xs text-muted-foreground">Admins and managers (and the contact, for their own renewals) are told when it is due soon and when it is overdue.</span>
        </span>
      </label>
      {editing && (
        <label className="flex items-center gap-2 text-[13px]">
          <input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> Active
        </label>
      )}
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
          {busy ? "Saving…" : "Save renewal reminder"}
        </Button>
      </div>
    </form>
  );
}
