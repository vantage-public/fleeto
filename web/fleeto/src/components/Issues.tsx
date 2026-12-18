// Issue rows (priority, vehicle, #, summary, status, source, reported, assigned, due, labels) and
// the report / edit form, phone first for drivers (assignees and due fields under "More").
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { date, dateTime, meter as fmtMeter, toLocalInput, fromLocalInput } from "@/lib/format";
import { ISSUE_STATUS, ORIGIN } from "@/lib/fuel";
import { cn } from "@/lib/utils";
import { Chips, Empty, ErrorNote, Loading, StatusDot, type Option } from "./fleet";
import type { VehicleOption } from "./FuelEntryForm";
import { Badge } from "./ui/card";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/input";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { SortTH } from "./DataTable";
import { RowMenu, RowMenuCell, type MenuItems } from "./ui/menu";

export interface IssueRow {
  id: string;
  number: number | null;
  priorityName: string | null;
  priorityColor: string | null;
  vehicleId: string | null;
  vehicleName: string | null;
  unit: string | null;
  summary: string | null;
  status: string | null;
  origin: string | null;
  reportedAt: string | null;
  reportedBy: string | null;
  assigned: string | null;
  dueDate: string | null;
  dueMeter: number | null;
  overdue: boolean;
  labels: string | null;
}

export function StatusChip({ status }: { status: string | null | undefined }) {
  const s = ISSUE_STATUS[status ?? ""] ?? { label: status ?? "—", tone: "neutral" as const };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function IssueTable({
  rows,
  loading,
  error,
  showVehicle = true,
  selected,
  onOpen,
  menu,
  emptyText = "No issues here.",
}: {
  rows: IssueRow[];
  loading?: boolean;
  error?: string | null;
  showVehicle?: boolean;
  selected?: number;
  onOpen?: (r: IssueRow) => void;
  /** The row "…" (Fleetio: View, Edit, Add to Service Entry, Add to Work Order, Resolve with Note, …, Delete). */
  menu?: (r: IssueRow) => MenuItems;
  emptyText?: string;
}) {
  const label = (r: IssueRow) => `Actions for issue #${r.number ?? ""}`;
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading issues…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  const due = (r: IssueRow) =>
    r.dueDate ? date(r.dueDate) : r.dueMeter != null ? `at ${fmtMeter(r.dueMeter, r.unit)}` : "—";
  return (
    <>
      <ul className="divide-y divide-border md:hidden">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center">
            <button type="button" onClick={() => onOpen?.(r)} className="flex min-w-0 flex-1 items-start justify-between gap-3 p-3 text-left">
              <span className="min-w-0">
                <span className="block font-medium">
                  #{r.number} {r.summary}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {showVehicle && `${r.vehicleName ?? "—"} · `}
                  {dateTime(r.reportedAt)}
                </span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <StatusChip status={r.status} />
                {r.overdue && <Badge tone="danger">Overdue</Badge>}
              </span>
            </button>
            {menu && (
              <span className="pr-1">
                <RowMenu items={menu(r)} label={label(r)} />
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <Table>
          <THead>
            <TR>
              <SortTH column="priority.position">Priority</SortTH>
              {showVehicle && <SortTH column="vehicle.name">Vehicle</SortTH>}
              <SortTH column="number">Issue</SortTH>
              <SortTH column="summary">Summary</SortTH>
              <SortTH column="status">Status</SortTH>
              <SortTH column="origin">Source</SortTH>
              <SortTH column="reported_at">Reported</SortTH>
              <TH>Assigned</TH>
              <SortTH column="due_date">Due</SortTH>
              <TH>Labels</TH>
              {menu && <TH className="w-10"><span className="sr-only">Actions</span></TH>}
            </TR>
          </THead>
          <TBody>
            {rows.map((r, i) => (
              <TR
                key={r.id}
                aria-selected={selected === i}
                onClick={() => onOpen?.(r)}
                className={cn(onOpen && "cursor-pointer", selected === i && "bg-brand/5")}
              >
                <TD>
                  <StatusDot name={r.priorityName} color={r.priorityColor} />
                </TD>
                {showVehicle && (
                  <TD>
                    {r.vehicleId ? (
                      <Link className="font-medium text-brand hover:underline" to={`/vehicles/${encodeURIComponent(r.vehicleId)}`} onClick={(e) => e.stopPropagation()}>
                        {r.vehicleName ?? "—"}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TD>
                )}
                <TD className="tabular-nums">#{r.number}</TD>
                <TD className="max-w-72 truncate font-medium" title={r.summary ?? undefined}>
                  {r.summary}
                </TD>
                <TD>
                  <StatusChip status={r.status} />
                </TD>
                <TD className="text-xs">{ORIGIN[r.origin ?? ""] ?? "—"}</TD>
                <TD className="whitespace-nowrap">
                  <span className="block">{date(r.reportedAt)}</span>
                  <span className="block text-[11px] text-muted-foreground">{r.reportedBy || ""}</span>
                </TD>
                <TD className="max-w-40 truncate">{r.assigned || "—"}</TD>
                <TD className={cn("whitespace-nowrap", r.overdue && "font-medium text-red-700")}>{due(r)}</TD>
                <TD>
                  <Chips items={(r.labels ?? "").split(", ").filter(Boolean)} />
                </TD>
                {menu && <RowMenuCell items={menu(r)} label={label(r)} />}
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
    </>
  );
}

export interface IssueValues {
  vehicle: string;
  priority: string;
  summary: string;
  description: string;
  reported_at: string; // datetime-local
  meter: string;
  meter_void: boolean;
  due_date: string;
  due_meter: string;
  assignees: string[];
  labels: string[];
}

export const emptyIssue = (vehicle = ""): IssueValues => ({
  vehicle,
  priority: "",
  summary: "",
  description: "",
  reported_at: toLocalInput(new Date().toISOString()),
  meter: "",
  meter_void: false,
  due_date: "",
  due_meter: "",
  assignees: [],
  labels: [],
});

/** What save_issue receives (lists joined by commas). */
export function issueArgs(v: IssueValues) {
  const n = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")));
  const s = (x: string) => (x.trim() === "" ? undefined : x.trim());
  return {
    vehicle: v.vehicle,
    priority: s(v.priority),
    summary: v.summary,
    description: s(v.description),
    reported_at: fromLocalInput(v.reported_at),
    meter: n(v.meter),
    meter_void: v.meter_void,
    due_date: s(v.due_date),
    due_meter: n(v.due_meter),
    assignees: v.assignees.join(","),
    labels: v.labels.join(","),
  };
}

/** The form's id, so a page header's Save button (`form=`) submits it too. */
export const ISSUE_FORM_ID = "issue-form";

export function IssueForm({
  initial,
  vehicles,
  priorities,
  people,
  labels,
  editing = false,
  onSubmit,
  onCancel,
}: {
  initial: IssueValues;
  vehicles: VehicleOption[];
  priorities: Option[];
  people: Option[];
  labels: Option[];
  editing?: boolean;
  onSubmit: (v: IssueValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  const [more, setMore] = useState(editing || initial.assignees.length > 0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof IssueValues>(k: K, value: IssueValues[K]) => setV((x) => ({ ...x, [k]: value }));
  const vehicle = vehicles.find((o) => o.value === v.vehicle);
  const toggle = (k: "assignees" | "labels", id: string) =>
    set(k, v[k].includes(id) ? v[k].filter((x) => x !== id) : [...v[k], id]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!v.summary.trim()) return setError("Enter a summary");
    setBusy(true);
    setError(null);
    const problem = await onSubmit(v);
    setBusy(false);
    if (problem) setError(problem);
  }

  return (
    <form id={ISSUE_FORM_ID} onSubmit={(e) => void submit(e)} className="grid max-w-xl gap-4">
      <div className="grid gap-1">
        <Label htmlFor="is-vehicle">Vehicle *</Label>
        <select id="is-vehicle" value={v.vehicle} required disabled={editing} onChange={(e) => set("vehicle", e.target.value)} className="h-10 rounded-md border border-border bg-card px-2 md:h-9">
          <option value="">Pick a vehicle</option>
          {vehicles.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1">
        <Label htmlFor="is-summary">Summary *</Label>
        <Input id="is-summary" value={v.summary} placeholder="Brief overview of the issue" onChange={(e) => set("summary", e.target.value)} />
      </div>
      <div className="grid gap-1">
        <Label htmlFor="is-desc">Description</Label>
        <textarea id="is-desc" rows={3} value={v.description} onChange={(e) => set("description", e.target.value)} className="rounded-md border border-border bg-card p-2 text-[13px]" />
      </div>
      <div className="grid gap-1">
        <Label htmlFor="is-priority">Priority</Label>
        <select id="is-priority" value={v.priority} onChange={(e) => set("priority", e.target.value)} className="h-10 rounded-md border border-border bg-card px-2 md:h-9">
          <option value="">No Priority</option>
          {priorities.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1">
          <Label htmlFor="is-when">Reported *</Label>
          <Input id="is-when" type="datetime-local" value={v.reported_at} onChange={(e) => set("reported_at", e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="is-meter">Odometer ({vehicle?.unit === "hr" ? "hours" : "km"})</Label>
          <Input id="is-meter" inputMode="decimal" value={v.meter} onChange={(e) => set("meter", e.target.value)} />
          {vehicle && <span className="text-xs text-muted-foreground">Last: {fmtMeter(vehicle.meter, vehicle.unit)}</span>}
        </div>
      </div>
      {!more ? (
        <button type="button" className="justify-self-start text-[13px] text-brand hover:underline" onClick={() => setMore(true)}>
          More: assign, due date, labels
        </button>
      ) : (
        <>
          <fieldset className="grid gap-1">
            <legend className="mb-1 text-[13px] font-medium">Assigned to</legend>
            <div className="flex max-h-36 flex-wrap gap-2 overflow-y-auto">
              {people.map((p) => (
                <label key={p.value} className={cn("flex items-center gap-1.5 rounded border px-2 py-1 text-[13px]", v.assignees.includes(p.value) ? "border-brand bg-brand/5" : "border-border")}>
                  <input type="checkbox" checked={v.assignees.includes(p.value)} onChange={() => toggle("assignees", p.value)} />
                  {p.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1">
              <Label htmlFor="is-due">Due date</Label>
              <Input id="is-due" type="date" value={v.due_date} onChange={(e) => set("due_date", e.target.value)} />
              <span className="text-xs text-muted-foreground">Overdue after this date</span>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="is-due-meter">Due meter</Label>
              <Input id="is-due-meter" inputMode="decimal" value={v.due_meter} onChange={(e) => set("due_meter", e.target.value)} />
              <span className="text-xs text-muted-foreground">Overdue above this reading</span>
            </div>
          </div>
          {labels.length > 0 && (
            <fieldset className="grid gap-1">
              <legend className="mb-1 text-[13px] font-medium">Labels</legend>
              <div className="flex flex-wrap gap-2">
                {labels.map((l) => (
                  <label key={l.value} className="flex items-center gap-1.5 text-[13px]">
                    <input type="checkbox" checked={v.labels.includes(l.value)} onChange={() => toggle("labels", l.value)} />
                    {l.label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </>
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
          {busy ? "Saving…" : "Save Issue"}
        </Button>
      </div>
    </form>
  );
}
