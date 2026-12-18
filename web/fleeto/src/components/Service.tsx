// Chunk 06 components: work order and service entry rows, line items with labour and parts,
// the cost summary, the work order form (lines, labour, parts, linked issues, "add from
// reminders"), the completion dialog and the service entry form. Plain rows in, callbacks out.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { Plus, Trash2, X } from "lucide-react";
import { date, meter as fmtMeter, money } from "@/lib/format";
import { PRIORITY, REMINDER_STATUS, WO_COLORS, totals } from "@/lib/service";
import { cn } from "@/lib/utils";
import { Empty, ErrorNote, Loading, type Option } from "./fleet";
import type { VehicleOption } from "./FuelEntryForm";
import type { PartPick, StockPick } from "./PurchaseOrders";
import { qty as qtyText } from "@/lib/parts";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/input";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { SortTH } from "./DataTable";
import { RowMenu, RowMenuCell, type MenuItems } from "./ui/menu";

// ---------- form actions in the page header ----------

/** The form ids the page header's Save buttons submit (Fleetio: Cancel · Save X, top right). */
export const WORK_ORDER_FORM = "work-order-form";
export const SERVICE_ENTRY_FORM = "service-entry-form";

/**
 * A list row's "Print" opens the record with `?print=1`: once the record has loaded, print it
 * and drop the flag (so Back or a reload doesn't print again).
 */
export function usePrintOnOpen(ready: boolean) {
  const [params, setParams] = useSearchParams();
  const want = params.get("print") === "1";
  useEffect(() => {
    if (!want || !ready) return;
    const t = setTimeout(() => {
      const next = new URLSearchParams(params);
      next.delete("print");
      setParams(next, { replace: true });
      window.print();
    }, 300);
    return () => clearTimeout(t);
  }, [want, ready]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Cancel · Save X for a page header; the button submits the form `form` by id. */
export function HeaderSave({ form, label, onCancel }: { form: string; label: string; onCancel: () => void }) {
  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" size="sm" form={form}>
        {label}
      </Button>
    </>
  );
}

// ---------- chips ----------

export function WorkOrderStatusChip({ name, color }: { name: string | null | undefined; color: string | null | undefined }) {
  if (!name) return <span className="text-muted-foreground">—</span>;
  const c = WO_COLORS[color ?? ""] ?? WO_COLORS.grey!;
  return (
    <span className="inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium" style={{ background: `${c}1f`, color: c }}>
      {name}
    </span>
  );
}

export function PriorityChip({ value }: { value: string | null | undefined }) {
  const p = PRIORITY[value ?? ""];
  return p ? <Badge tone={p.tone} className="whitespace-nowrap">{p.label}</Badge> : <span className="text-muted-foreground">—</span>;
}

// ---------- work order rows ----------

export interface WorkOrderRow {
  id: string;
  number: number | null;
  vehicleId: string | null;
  vehicleName: string | null;
  statusName: string | null;
  statusColor: string | null;
  completed: boolean;
  priority: string | null;
  issuedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  vendorName: string | null;
  assignedTo: string | null;
  tasks: string | null;
  total: number | null;
}

export function WorkOrderTable({
  rows,
  loading,
  error,
  showVehicle = true,
  selected,
  onOpen,
  emptyText = "No work orders here.",
  menu,
}: {
  rows: WorkOrderRow[];
  loading?: boolean;
  error?: string | null;
  showVehicle?: boolean;
  selected?: number;
  onOpen?: (r: WorkOrderRow) => void;
  emptyText?: string;
  /** The row's "…" menu (Fleetio: View, Edit, Print, Delete). */
  menu?: (r: WorkOrderRow) => MenuItems;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading work orders…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  return (
    <>
      <ul className="divide-y divide-border md:hidden">
        {rows.map((r) => (
          <li key={r.id} className="flex items-start">
            <button type="button" onClick={() => onOpen?.(r)} className="flex min-w-0 flex-1 items-start justify-between gap-3 p-3 text-left">
              <span className="min-w-0">
                <span className="block font-medium">
                  #{r.number} {showVehicle && r.vehicleName}
                </span>
                <span className="block truncate text-xs text-muted-foreground">{r.tasks || "No service tasks yet"}</span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <WorkOrderStatusChip name={r.statusName} color={r.statusColor} />
                <span className="text-xs tabular-nums">{money(r.total)}</span>
              </span>
            </button>
            {menu && (
              <span className="py-1.5 pr-1">
                <RowMenu items={menu(r)} label={`Actions for work order #${r.number}`} />
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <Table>
          <THead>
            <TR>
              <SortTH column="number">Number</SortTH>
              {showVehicle && <SortTH column="vehicle.name">Vehicle</SortTH>}
              <SortTH column="status.position">Status</SortTH>
              <SortTH column="repair_priority">Repair priority</SortTH>
              <TH>Service tasks</TH>
              <SortTH column="issued_at">Issued</SortTH>
              <SortTH column="started_at">Started</SortTH>
              <SortTH column="completed_at">Completed</SortTH>
              <SortTH column="vendor.name">Vendor</SortTH>
              <SortTH column="assigned_to_name">Assigned to</SortTH>
              <SortTH column="total" className="text-right">Total</SortTH>
              {menu && <TH className="w-10" aria-label="Actions" />}
            </TR>
          </THead>
          <TBody>
            {rows.map((r, i) => (
              <TR key={r.id} aria-selected={selected === i} onClick={() => onOpen?.(r)} className={cn(onOpen && "cursor-pointer", selected === i && "bg-brand/5")}>
                <TD className="font-medium tabular-nums">#{r.number}</TD>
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
                <TD>
                  <WorkOrderStatusChip name={r.statusName} color={r.statusColor} />
                </TD>
                <TD>
                  <PriorityChip value={r.priority} />
                </TD>
                <TD className="max-w-64 truncate" title={r.tasks ?? undefined}>
                  {r.tasks || "—"}
                </TD>
                <TD className="whitespace-nowrap">{date(r.issuedAt)}</TD>
                <TD className="whitespace-nowrap">{date(r.startedAt)}</TD>
                <TD className="whitespace-nowrap">{date(r.completedAt)}</TD>
                <TD className="max-w-36 truncate">{r.vendorName || "—"}</TD>
                <TD className="max-w-36 truncate">{r.assignedTo || "—"}</TD>
                <TD className="text-right tabular-nums">{money(r.total)}</TD>
                {menu && <RowMenuCell items={menu(r)} label={`Actions for work order #${r.number}`} />}
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
    </>
  );
}

// ---------- service entry rows ----------

export interface ServiceEntryRow {
  id: string;
  vehicleId: string | null;
  vehicleName: string | null;
  completedAt: string | null;
  meter: number | null;
  unit: string | null;
  tasks: string | null;
  issues: number | null;
  vendorName: string | null;
  woId: string | null;
  woNumber: number | null;
  total: number | null;
}

export function ServiceEntryTable({
  rows,
  loading,
  error,
  showVehicle = true,
  onOpen,
  emptyText = "No service recorded here.",
  summary,
  menu,
}: {
  /** The row's "…" menu (Fleetio: View, Edit, Print PDF, Delete). */
  menu?: (r: ServiceEntryRow) => MenuItems;
  rows: ServiceEntryRow[];
  loading?: boolean;
  error?: string | null;
  showVehicle?: boolean;
  onOpen?: (r: ServiceEntryRow) => void;
  emptyText?: string;
  /**
   * What the total row says; else "<n> entries". `null` leaves the total row out: a list that
   * loads as it scrolls passes it until it holds every matching row, so the sum is never partial.
   */
  summary?: string | null;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading service history…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  const sum = rows.reduce((a, r) => a + (r.total ?? 0), 0);
  return (
    <Table>
      <THead>
        <TR>
          {showVehicle && <SortTH column="vehicle.name">Vehicle</SortTH>}
          <SortTH column="completed_at">Completed</SortTH>
          <SortTH column="meter">Odometer</SortTH>
          <TH>Service tasks</TH>
          <TH>Issues</TH>
          <SortTH column="vendor.name">Vendor</SortTH>
          <SortTH column="work_order.number">Work order</SortTH>
          <SortTH column="total" className="text-right">Total</SortTH>
          {menu && <TH className="w-10" aria-label="Actions" />}
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id} onClick={() => onOpen?.(r)} className={cn(onOpen && "cursor-pointer")}>
            {showVehicle && <TD className="font-medium">{r.vehicleName ?? "—"}</TD>}
            <TD className="whitespace-nowrap">{date(r.completedAt)}</TD>
            <TD className="whitespace-nowrap tabular-nums">{fmtMeter(r.meter, r.unit)}</TD>
            <TD className="max-w-72 truncate" title={r.tasks ?? undefined}>
              {r.tasks || "—"}
            </TD>
            <TD className="tabular-nums">{r.issues ? r.issues : "—"}</TD>
            <TD className="max-w-36 truncate">{r.vendorName || "—"}</TD>
            <TD>
              {r.woId ? (
                <Link className="text-brand hover:underline" to={`/work-orders/${encodeURIComponent(r.woId)}`} onClick={(e) => e.stopPropagation()}>
                  #{r.woNumber}
                </Link>
              ) : (
                "—"
              )}
            </TD>
            <TD className="text-right tabular-nums">{money(r.total)}</TD>
            {menu && <RowMenuCell items={menu(r)} label={`Actions for the service entry of ${date(r.completedAt)}`} />}
          </TR>
        ))}
      </TBody>
      {summary !== null && (
        <tfoot>
          <TR>
            <TD colSpan={showVehicle ? 7 : 6} className="text-right text-xs text-muted-foreground">
              {summary ?? `${rows.length} entries`}
            </TD>
            <TD className="text-right font-medium tabular-nums">{money(sum)}</TD>
            {menu && <TD />}
          </TR>
        </tfoot>
      )}
    </Table>
  );
}

// ---------- line items and cost summary (read) ----------

export interface ItemView {
  id: string;
  kind: string;
  who: string | null;
  description: string | null;
  quantity: number | null;
  unitCost: number | null;
  amount: number | null;
  /** chunk 10: the part's number and unit, and the location it is taken from */
  partNumber?: string | null;
  unit?: string | null;
  location?: string | null;
  consumed?: boolean;
}
export interface LineView {
  id: string;
  task: string | null;
  description: string | null;
  labor: number | null;
  parts: number | null;
  items: ItemView[];
  /** service entry lines that answered a reminder */
  onTime?: boolean | null;
}

export function LineItems({ lines, loading, empty = "No service tasks yet." }: { lines: LineView[]; loading?: boolean; empty?: string }) {
  if (loading && lines.length === 0) return <Loading label="Loading line items…" />;
  if (lines.length === 0) return <Empty>{empty}</Empty>;
  return (
    <Table>
      <THead>
        <TR>
          <TH>Service task</TH>
          <TH className="text-right">Labour</TH>
          <TH className="text-right">Parts</TH>
          <TH className="text-right">Subtotal</TH>
        </TR>
      </THead>
      <TBody>
        {lines.map((l) => (
          <TR key={l.id} className="align-top">
            <TD>
              <div className="flex flex-wrap items-center gap-2 font-medium">
                {l.task ?? "—"}
                {l.onTime === true && <Badge tone="success">On time</Badge>}
                {l.onTime === false && <Badge tone="danger">Late</Badge>}
              </div>
              {l.description && <div className="text-xs whitespace-pre-wrap text-muted-foreground">{l.description}</div>}
              {l.items.map((it) => (
                <div key={it.id} className="mt-1 text-xs text-muted-foreground">
                  {it.kind === "labor"
                    ? `${it.who ?? it.description ?? "Labour"} (${it.quantity ?? 0} h) × ${money2(it.unitCost)}`
                    : it.partNumber
                      ? `${it.partNumber} · ${qtyText(it.quantity, it.unit)} × ${money2(it.unitCost)}${it.location ? ` · from ${it.location}${it.consumed ? " (taken out)" : ""}` : ""}`
                      : `${it.description ?? "Part"} · ${it.quantity ?? 0} × ${money2(it.unitCost)}`}
                </div>
              ))}
            </TD>
            <TD className="text-right tabular-nums">{money2(l.labor)}</TD>
            <TD className="text-right tabular-nums">{money2(l.parts)}</TD>
            <TD className="text-right font-medium tabular-nums">{money2((l.labor ?? 0) + (l.parts ?? 0))}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

const eur2 = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR" });
export const money2 = (x: number | null | undefined) => (x == null ? "—" : eur2.format(x));

export interface CostView {
  labor: number | null;
  parts: number | null;
  subtotal: number | null;
  discount: number | null;
  tax: number | null;
  total: number | null;
  discountLabel?: string;
  taxLabel?: string;
}

export function CostSummary({ c }: { c: CostView }) {
  const row = (label: ReactNode, v: number | null, strong = false, sign = "") => (
    <div className={cn("flex justify-between py-1", strong && "border-t border-border pt-2 text-base font-semibold")}>
      <span className={strong ? "" : "text-muted-foreground"}>{label}</span>
      <span className="tabular-nums">
        {sign}
        {money2(v)}
      </span>
    </div>
  );
  return (
    <div className="text-[13px]">
      {row("Labour", c.labor)}
      {row("Parts", c.parts)}
      {row("Subtotal", c.subtotal)}
      {row(`Discount${c.discountLabel ? ` (${c.discountLabel})` : ""}`, c.discount, false, "−")}
      {row(`Tax${c.taxLabel ? ` (${c.taxLabel})` : ""}`, c.tax, false, "+")}
      {row("Total", c.total, true)}
    </div>
  );
}

// ---------- the work order form ----------

export interface ItemValue {
  kind: "labor" | "part";
  contact: string;
  description: string;
  quantity: string;
  unit_cost: string;
  /** chunk 10: the part and the stock row (part at a location) it comes from */
  part?: string;
  stock?: string;
}
export interface LineValue {
  service_task: string;
  description: string;
  service_reminder: string;
  items: ItemValue[];
}
export interface WorkOrderValues {
  vehicle: string;
  repair_priority: string;
  assigned_to: string;
  vendor: string;
  scheduled_start_at: string; // datetime-local
  started_at: string;
  expected_completion_at: string;
  start_meter: string;
  invoice_number: string;
  po_number: string;
  description: string;
  discount_type: "percent" | "fixed";
  discount_value: string;
  tax_type: "percent" | "fixed";
  tax_value: string;
  issues: string[];
  lines: LineValue[];
}

export const emptyWorkOrder = (vehicle = ""): WorkOrderValues => ({
  vehicle,
  repair_priority: "scheduled",
  assigned_to: "",
  vendor: "",
  scheduled_start_at: "",
  started_at: "",
  expected_completion_at: "",
  start_meter: "",
  invoice_number: "",
  po_number: "",
  description: "",
  discount_type: "percent",
  discount_value: "0",
  tax_type: "percent",
  tax_value: "21",
  issues: [],
  lines: [],
});

const num = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")));

/** Labour or parts total of one line, as the server will compute it. */
export function lineAmounts(l: LineValue, rateOf: (contact: string) => number | null) {
  let labor = 0;
  let parts = 0;
  for (const it of l.items) {
    const q = num(it.quantity) ?? 0;
    const rate = num(it.unit_cost) ?? (it.kind === "labor" ? (rateOf(it.contact) ?? 0) : 0);
    const a = Math.round(q * rate * 100) / 100;
    if (it.kind === "labor") labor += a;
    else parts += a;
  }
  return { labor, parts };
}

export interface ReminderPick {
  id: string;
  task: string;
  taskName: string;
  status: string | null;
  next: string | null;
}

export interface Technician extends Option {
  rate: number | null;
}

/** What save_work_order receives (datetime-local values converted by the page). */
export function workOrderArgs(v: WorkOrderValues, iso: (local: string) => string | undefined) {
  const s = (x: string) => (x.trim() === "" ? undefined : x.trim());
  return {
    vehicle: v.vehicle,
    repair_priority: s(v.repair_priority),
    assigned_to: s(v.assigned_to),
    vendor: s(v.vendor),
    scheduled_start_at: iso(v.scheduled_start_at),
    started_at: iso(v.started_at),
    expected_completion_at: iso(v.expected_completion_at),
    start_meter: num(v.start_meter),
    invoice_number: s(v.invoice_number),
    po_number: s(v.po_number),
    description: s(v.description),
    discount_type: v.discount_type,
    discount_value: num(v.discount_value) ?? 0,
    tax_type: v.tax_type,
    tax_value: num(v.tax_value) ?? 0,
    issues: v.issues,
    lines: v.lines.map((l) => ({
      service_task: l.service_task,
      description: s(l.description),
      service_reminder: s(l.service_reminder),
      items: l.items.map((it) => ({
        kind: it.kind,
        contact: s(it.contact),
        description: s(it.description),
        quantity: num(it.quantity) ?? 0,
        unit_cost: num(it.unit_cost),
        ...(it.kind === "part" ? { part: s(it.part ?? ""), stock: s(it.stock ?? "") } : {}),
      })),
    })),
  };
}

const HOURS = [0.25, 0.5, 1, 2, 4];

function Select({ id, value, onChange, children, disabled }: { id: string; value: string; onChange: (v: string) => void; children: ReactNode; disabled?: boolean }) {
  return (
    <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
      {children}
    </select>
  );
}

export function WorkOrderForm({
  initial,
  editing = false,
  vehicles,
  people,
  technicians,
  vendors,
  tasks,
  issues,
  reminders,
  parts,
  stocks = [],
  onVehicle,
  onSubmit,
  onCancel,
}: {
  /** chunk 10: parts and their stock rows; without them a part item is a typed description */
  parts?: PartPick[];
  stocks?: StockPick[];
  initial: WorkOrderValues;
  editing?: boolean;
  vehicles: VehicleOption[];
  people: Option[];
  technicians: Technician[];
  vendors: Option[];
  tasks: Option[];
  /** the chosen vehicle's open issues (and those already linked) */
  issues: Option[];
  /** the chosen vehicle's active reminders */
  reminders: ReminderPick[];
  onVehicle?: (vehicle: string) => void;
  onSubmit: (v: WorkOrderValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showReminders, setShowReminders] = useState(false);
  const [addTask, setAddTask] = useState("");
  const set = <K extends keyof WorkOrderValues>(k: K, value: WorkOrderValues[K]) => setV((x) => ({ ...x, [k]: value }));
  const vehicle = vehicles.find((o) => o.value === v.vehicle);
  const unit = vehicle?.unit === "hr" ? "hours" : "km";
  const rateOf = (c: string) => technicians.find((t) => t.value === c)?.rate ?? null;
  const setLine = (i: number, l: LineValue) => set("lines", v.lines.map((x, j) => (j === i ? l : x)));
  const taskName = (id: string) => tasks.find((t) => t.value === id)?.label ?? id;
  const sums = v.lines.reduce(
    (a, l) => {
      const s = lineAmounts(l, rateOf);
      return { labor: a.labor + s.labor, parts: a.parts + s.parts };
    },
    { labor: 0, parts: 0 },
  );
  const t = totals(sums.labor, sums.parts, {
    discount_type: v.discount_type,
    discount_value: num(v.discount_value) ?? 0,
    tax_type: v.tax_type,
    tax_value: num(v.tax_value) ?? 0,
  });
  const addLine = (task: string, reminder = "") => {
    if (!task || v.lines.some((l) => l.service_task === task)) return;
    set("lines", [...v.lines, { service_task: task, description: "", service_reminder: reminder, items: [] }]);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!v.vehicle) return setError("Pick a vehicle");
    if (num(v.start_meter) != null && !v.started_at) return setError("Enter the actual start date for the start odometer");
    setBusy(true);
    setError(null);
    const problem = await onSubmit(v);
    setBusy(false);
    if (problem) setError(problem);
  }

  return (
    <form id={WORK_ORDER_FORM} onSubmit={(e) => void submit(e)} className="grid gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 py-3 sm:grid-cols-2">
            <div className="grid gap-1">
              <Label htmlFor="wo-vehicle">Vehicle *</Label>
              <Select id="wo-vehicle" value={v.vehicle} disabled={editing} onChange={(x) => (setV((o) => ({ ...o, vehicle: x, issues: [], start_meter: "" })), onVehicle?.(x))}>
                <option value="">Pick a vehicle</option>
                {vehicles.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="wo-priority">Repair priority class</Label>
              <Select id="wo-priority" value={v.repair_priority} onChange={(x) => set("repair_priority", x)}>
                <option value="">—</option>
                <option value="scheduled">Scheduled</option>
                <option value="non_scheduled">Non-scheduled</option>
                <option value="emergency">Emergency</option>
              </Select>
              <span className="text-xs text-muted-foreground">Was the work scheduled, non-scheduled or an emergency?</span>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="wo-assigned">Assigned to</Label>
              <Select id="wo-assigned" value={v.assigned_to} onChange={(x) => set("assigned_to", x)}>
                <option value="">Nobody</option>
                {people.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="wo-vendor">Vendor</Label>
              <Select id="wo-vendor" value={v.vendor} onChange={(x) => set("vendor", x)}>
                <option value="">In-house</option>
                {vendors.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="wo-sched">Scheduled start</Label>
              <Input id="wo-sched" type="datetime-local" value={v.scheduled_start_at} onChange={(e) => set("scheduled_start_at", e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="wo-start">Actual start</Label>
              <Input id="wo-start" type="datetime-local" value={v.started_at} onChange={(e) => set("started_at", e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="wo-meter">Start odometer ({unit})</Label>
              <Input id="wo-meter" inputMode="decimal" value={v.start_meter} onChange={(e) => set("start_meter", e.target.value)} />
              {vehicle && <span className="text-xs text-muted-foreground">Last updated: {fmtMeter(vehicle.meter, vehicle.unit)}</span>}
            </div>
            <div className="grid gap-1">
              <Label htmlFor="wo-expected">Expected completion</Label>
              <Input id="wo-expected" type="datetime-local" value={v.expected_completion_at} onChange={(e) => set("expected_completion_at", e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="wo-invoice">Invoice number</Label>
              <Input id="wo-invoice" value={v.invoice_number} onChange={(e) => set("invoice_number", e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="wo-po">PO number</Label>
              <Input id="wo-po" value={v.po_number} onChange={(e) => set("po_number", e.target.value)} />
            </div>
            <div className="grid gap-1 sm:col-span-2">
              <Label htmlFor="wo-desc">Description</Label>
              <textarea id="wo-desc" rows={2} value={v.description} onChange={(e) => set("description", e.target.value)} className="rounded-md border border-border bg-card p-2 text-[13px]" />
            </div>
          </CardContent>
        </Card>
        {v.vehicle && (
          <Card>
            <CardHeader>
              <CardTitle>Issues</CardTitle>
            </CardHeader>
            <CardContent className="py-3">
              <p className="mb-2 text-xs text-muted-foreground">Select any issues resolved as part of this service. They are resolved when the work order is completed.</p>
              {issues.length === 0 ? (
                <p className="text-[13px] text-muted-foreground">No open issues on this vehicle.</p>
              ) : (
                <div className="grid gap-1">
                  {issues.map((o) => (
                    <label key={o.value} className="flex items-center gap-2 text-[13px]">
                      <input
                        type="checkbox"
                        checked={v.issues.includes(o.value)}
                        onChange={() => set("issues", v.issues.includes(o.value) ? v.issues.filter((x) => x !== o.value) : [...v.issues, o.value])}
                      />
                      {o.label}
                    </label>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Line items</CardTitle>
            {v.vehicle && reminders.length > 0 && (
              <Button type="button" size="sm" variant="outline" onClick={() => setShowReminders(!showReminders)}>
                Add from reminders ({reminders.length})
              </Button>
            )}
          </CardHeader>
          <CardContent className="grid gap-3 py-3">
            {showReminders && (
              <div className="grid gap-1 rounded-md border border-border p-2">
                {reminders.map((r) => {
                  const st = REMINDER_STATUS[r.status ?? ""];
                  const added = v.lines.some((l) => l.service_task === r.task);
                  return (
                    <div key={r.id} className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="min-w-0 truncate">
                        {r.taskName} {st && <Badge tone={st.tone}>{st.label}</Badge>}
                        <span className="ml-2 text-xs text-muted-foreground">{r.next ? `next due ${date(r.next)}` : ""}</span>
                      </span>
                      <Button type="button" size="sm" variant="ghost" disabled={added} onClick={() => addLine(r.task, r.id)}>
                        {added ? "Added" : "Add"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
            {v.lines.map((l, i) => (
              <LineEditor
                key={l.service_task}
                line={l}
                name={taskName(l.service_task)}
                technicians={technicians}
                parts={parts}
                stocks={stocks}
                amounts={lineAmounts(l, rateOf)}
                onChange={(x) => setLine(i, x)}
                onRemove={() => set("lines", v.lines.filter((_, j) => j !== i))}
              />
            ))}
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Add a service task" value={addTask} onChange={(e) => setAddTask(e.target.value)} className="h-9 min-w-56 flex-1 rounded-md border border-border bg-card px-2">
                <option value="">Search service tasks…</option>
                {tasks.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <Button type="button" size="sm" variant="outline" disabled={!addTask} onClick={() => (addLine(addTask), setAddTask(""))}>
                <Plus /> Add task
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="grid content-start gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Cost summary</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 py-3">
            <CostSummary c={{ labor: sums.labor, parts: sums.parts, subtotal: t.subtotal, discount: t.discount, tax: t.tax, total: t.total }} />
            {(["discount", "tax"] as const).map((k) => (
              <div key={k} className="grid grid-cols-[1fr_5rem] items-end gap-2">
                <div className="grid gap-1">
                  <Label htmlFor={`wo-${k}`}>{k === "discount" ? "Discount" : "Tax (VAT)"}</Label>
                  <Input id={`wo-${k}`} inputMode="decimal" value={v[`${k}_value`]} onChange={(e) => set(`${k}_value`, e.target.value)} />
                </div>
                <select
                  aria-label={`${k} as`}
                  value={v[`${k}_type`]}
                  onChange={(e) => set(`${k}_type`, e.target.value as "percent" | "fixed")}
                  className="h-9 rounded-md border border-border bg-card px-2"
                >
                  <option value="percent">%</option>
                  <option value="fixed">€</option>
                </select>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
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
          {busy ? "Saving…" : "Save work order"}
        </Button>
      </div>
    </form>
  );
}

/** chunk 10: a part item's part and location pickers, with the stock hint and a shortage warning. */
function PartPicker({ it, parts, stocks, onChange }: { it: ItemValue; parts: PartPick[]; stocks: StockPick[]; onChange: (it: ItemValue) => void }) {
  const part = parts.find((p) => p.value === it.part);
  const here = stocks.filter((s) => s.part === it.part);
  const stock = here.find((s) => s.value === it.stock);
  const q = num(it.quantity) ?? 0;
  const short = stock && stock.available != null && q > stock.available;
  return (
    <div className="col-span-2 grid min-w-0 gap-1 sm:col-span-1">
      <Label>Part</Label>
      <select
        aria-label="Part"
        value={it.part ?? ""}
        onChange={(e) => {
          const p = parts.find((x) => x.value === e.target.value);
          const first = stocks.filter((s) => s.part === e.target.value).sort((a, b) => (b.available ?? 0) - (a.available ?? 0))[0];
          onChange({ ...it, part: e.target.value, stock: first?.value ?? "", description: p ? `${p.number} ${p.label}` : it.description, unit_cost: p?.unitCost != null ? String(p.unitCost) : it.unit_cost });
        }}
        className="h-9 w-full min-w-0 rounded-md border border-border bg-card px-2"
      >
        <option value="">Other part (type it below)</option>
        {/* the item's part when it is archived now */}
        {it.part && !part && <option value={it.part}>{it.description || it.part}</option>}
        {parts.map((p) => (
          <option key={p.value} value={p.value}>
            {[p.number, p.mfr, p.label].filter(Boolean).join(" · ")}
          </option>
        ))}
      </select>
      {part ? (
        <>
          <span className="text-xs text-muted-foreground">{part.stockHint}</span>
          <select
            aria-label="From location"
            value={it.stock ?? ""}
            onChange={(e) => onChange({ ...it, stock: e.target.value })}
            className="h-9 w-full min-w-0 rounded-md border border-border bg-card px-2"
          >
            <option value="">No location (not from stock)</option>
            {here.map((s) => (
              <option key={s.value} value={s.value}>
                {s.location}: {qtyText(s.available, s.unit)} available
              </option>
            ))}
          </select>
          {short && (
            <span role="status" className="text-xs text-amber-700">
              Only {qtyText(stock!.available, stock!.unit)} available at {stock!.location}. The work order saves, but completing it needs the stock.
            </span>
          )}
        </>
      ) : (
        !it.part && <Input aria-label="Part description" value={it.description} placeholder="Engine oil 5W-30" onChange={(e) => onChange({ ...it, description: e.target.value })} />
      )}
    </div>
  );
}

function LineEditor({
  line,
  name,
  technicians,
  parts,
  stocks = [],
  amounts,
  onChange,
  onRemove,
}: {
  line: LineValue;
  name: string;
  technicians: Technician[];
  parts?: PartPick[];
  stocks?: StockPick[];
  amounts: { labor: number; parts: number };
  onChange: (l: LineValue) => void;
  onRemove: () => void;
}) {
  const setItem = (i: number, it: ItemValue) => onChange({ ...line, items: line.items.map((x, j) => (j === i ? it : x)) });
  const add = (kind: "labor" | "part") =>
    onChange({ ...line, items: [...line.items, { kind, contact: "", description: "", quantity: kind === "labor" ? "1" : "1", unit_cost: "" }] });
  return (
    <div className="rounded-md border border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-medium">{name}</div>
          {line.service_reminder && <div className="text-xs text-muted-foreground">From its service reminder</div>}
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
          <span>Labour {money2(amounts.labor)}</span>
          <span>Parts {money2(amounts.parts)}</span>
          <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} className="rounded p-1 hover:bg-muted">
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>
      {line.items.map((it, i) => (
        <div key={i} className="mt-2 grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_9rem_6rem_auto]">
          {it.kind === "labor" ? (
            <div className="col-span-2 grid gap-1 sm:col-span-1">
              <Label>Technician</Label>
              <select
                aria-label="Technician"
                value={it.contact}
                onChange={(e) => {
                  const rate = technicians.find((t) => t.value === e.target.value)?.rate;
                  setItem(i, { ...it, contact: e.target.value, unit_cost: it.unit_cost || (rate != null ? String(rate) : "") });
                }}
                className="h-9 rounded-md border border-border bg-card px-2"
              >
                <option value="">Labour (no technician)</option>
                {technicians.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          ) : parts ? (
            <PartPicker it={it} parts={parts} stocks={stocks} onChange={(x) => setItem(i, x)} />
          ) : (
            <div className="col-span-2 grid gap-1 sm:col-span-1">
              <Label>Part</Label>
              <Input aria-label="Part" value={it.description} placeholder="Engine oil 5W-30" onChange={(e) => setItem(i, { ...it, description: e.target.value })} />
            </div>
          )}
          <div className="grid gap-1">
            <Label>{it.kind === "labor" ? "Hours" : "Quantity"}</Label>
            <Input aria-label={it.kind === "labor" ? "Hours" : "Quantity"} inputMode="decimal" value={it.quantity} onChange={(e) => setItem(i, { ...it, quantity: e.target.value })} />
            {it.kind === "labor" && (
              <span className="flex gap-1">
                {HOURS.map((h) => (
                  <button key={h} type="button" className="rounded border border-border px-1 text-[11px] hover:bg-muted" onClick={() => setItem(i, { ...it, quantity: String(h) })}>
                    {h < 1 ? `${h * 60}m` : `${h}h`}
                  </button>
                ))}
              </span>
            )}
          </div>
          <div className="grid gap-1">
            <Label>{it.kind === "labor" ? "€ / h" : "Unit €"}</Label>
            <Input aria-label={it.kind === "labor" ? "Hourly rate" : "Unit cost"} inputMode="decimal" value={it.unit_cost} onChange={(e) => setItem(i, { ...it, unit_cost: e.target.value })} />
          </div>
          <button type="button" aria-label="Remove item" className="mb-1 rounded p-1 hover:bg-muted" onClick={() => onChange({ ...line, items: line.items.filter((_, j) => j !== i) })}>
            <X className="size-3.5" />
          </button>
        </div>
      ))}
      <div className="mt-2 flex gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={() => add("labor")}>
          <Plus /> Add labour
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => add("part")}>
          <Plus /> Add part
        </Button>
      </div>
      <textarea
        aria-label="Notes"
        rows={1}
        placeholder="Notes"
        value={line.description}
        onChange={(e) => onChange({ ...line, description: e.target.value })}
        className="mt-2 w-full rounded-md border border-border bg-card p-2 text-[13px]"
      />
    </div>
  );
}

// ---------- completion dialog ----------

export function CompleteForm({
  number,
  startMeter,
  unit,
  onSubmit,
  onCancel,
}: {
  number: number | null;
  startMeter: number | null;
  unit: string | null;
  onSubmit: (v: { completed_at: string; completion_meter: string }) => Promise<string | null>;
  onCancel: () => void;
}) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const d = new Date();
  const now = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const [at, setAt] = useState(now);
  const [m, setM] = useState(startMeter != null ? String(startMeter) : "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const p = await onSubmit({ completed_at: at, completion_meter: m });
        setBusy(false);
        if (p) setError(p);
      }}
    >
      <p className="text-[13px] text-muted-foreground">
        Completing work order #{number} records its service entry, resolves its linked issues and resets the reminders of its tasks.
      </p>
      <div className="grid gap-1">
        <Label htmlFor="wc-at">Completion date</Label>
        <Input id="wc-at" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
      </div>
      <div className="grid gap-1">
        <Label htmlFor="wc-meter">Completion odometer ({unit === "hr" ? "hours" : "km"})</Label>
        <Input id="wc-meter" inputMode="decimal" value={m} onChange={(e) => setM(e.target.value)} />
        <span className="text-xs text-muted-foreground">Start odometer: {fmtMeter(startMeter, unit)}</span>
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
          {busy ? "Completing…" : "Complete"}
        </Button>
      </div>
    </form>
  );
}

// ---------- the service entry form ----------

export interface EntryLineValue {
  service_task: string;
  service_reminder: string;
  labor_cost: string;
  parts_cost: string;
}
export interface ServiceEntryValues {
  vehicle: string;
  completed_at: string; // datetime-local
  meter: string;
  vendor: string;
  reference: string;
  repair_priority: string;
  general_notes: string;
  issues: string[];
  lines: EntryLineValue[];
}

export const emptyServiceEntry = (vehicle = "", now = ""): ServiceEntryValues => ({
  vehicle,
  completed_at: now,
  meter: "",
  vendor: "",
  reference: "",
  repair_priority: "scheduled",
  general_notes: "",
  issues: [],
  lines: [],
});

export function ServiceEntryForm({
  initial,
  editing = false,
  vehicles,
  vendors,
  tasks,
  issues,
  reminders,
  onVehicle,
  onSubmit,
  onCancel,
}: {
  initial: ServiceEntryValues;
  editing?: boolean;
  vehicles: VehicleOption[];
  vendors: Option[];
  tasks: Option[];
  issues: Option[];
  reminders: ReminderPick[];
  onVehicle?: (vehicle: string) => void;
  onSubmit: (v: ServiceEntryValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [addTask, setAddTask] = useState("");
  const set = <K extends keyof ServiceEntryValues>(k: K, value: ServiceEntryValues[K]) => setV((x) => ({ ...x, [k]: value }));
  const vehicle = vehicles.find((o) => o.value === v.vehicle);
  const taskName = (id: string) => tasks.find((t) => t.value === id)?.label ?? id;
  const add = (task: string, reminder = "") => {
    if (!task || v.lines.some((l) => l.service_task === task)) return;
    set("lines", [...v.lines, { service_task: task, service_reminder: reminder, labor_cost: "", parts_cost: "" }]);
  };
  const total = v.lines.reduce((a, l) => a + (num(l.labor_cost) ?? 0) + (num(l.parts_cost) ?? 0), 0);
  return (
    <form
      id={SERVICE_ENTRY_FORM}
      className="grid max-w-3xl gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        if (!v.vehicle) return setError("Pick a vehicle");
        if (v.lines.length === 0) return setError("Add at least one service task");
        setBusy(true);
        setError(null);
        const p = await onSubmit(v);
        setBusy(false);
        if (p) setError(p);
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1">
          <Label htmlFor="se-vehicle">Vehicle *</Label>
          <Select id="se-vehicle" value={v.vehicle} disabled={editing} onChange={(x) => (setV((o) => ({ ...o, vehicle: x, issues: [] })), onVehicle?.(x))}>
            <option value="">Pick a vehicle</option>
            {vehicles.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="se-at">Completion date *</Label>
          <Input id="se-at" type="datetime-local" value={v.completed_at} onChange={(e) => set("completed_at", e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="se-meter">Odometer ({vehicle?.unit === "hr" ? "hours" : "km"})</Label>
          <Input id="se-meter" inputMode="decimal" value={v.meter} onChange={(e) => set("meter", e.target.value)} />
          {vehicle && <span className="text-xs text-muted-foreground">Last updated: {fmtMeter(vehicle.meter, vehicle.unit)}</span>}
        </div>
        <div className="grid gap-1">
          <Label htmlFor="se-vendor">Vendor</Label>
          <Select id="se-vendor" value={v.vendor} onChange={(x) => set("vendor", x)}>
            <option value="">—</option>
            {vendors.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="se-ref">Reference</Label>
          <Input id="se-ref" value={v.reference} placeholder="Invoice or reference number" onChange={(e) => set("reference", e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="se-priority">Repair priority class</Label>
          <Select id="se-priority" value={v.repair_priority} onChange={(x) => set("repair_priority", x)}>
            <option value="">—</option>
            <option value="scheduled">Scheduled</option>
            <option value="non_scheduled">Non-scheduled</option>
            <option value="emergency">Emergency</option>
          </Select>
        </div>
      </div>
      {v.vehicle && issues.length > 0 && (
        <fieldset className="grid gap-1">
          <legend className="mb-1 text-[13px] font-medium">Issues resolved as part of this service</legend>
          {issues.map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={v.issues.includes(o.value)} onChange={() => set("issues", v.issues.includes(o.value) ? v.issues.filter((x) => x !== o.value) : [...v.issues, o.value])} />
              {o.label}
            </label>
          ))}
        </fieldset>
      )}
      <div className="grid gap-2">
        <div className="text-[13px] font-medium">Line items</div>
        {v.lines.map((l, i) => (
          <div key={l.service_task} className="grid grid-cols-[1fr_7rem_7rem_auto] items-end gap-2">
            <div className="truncate text-[13px] font-medium">{taskName(l.service_task)}</div>
            <Input aria-label="Labour €" placeholder="Labour €" inputMode="decimal" value={l.labor_cost} onChange={(e) => set("lines", v.lines.map((x, j) => (j === i ? { ...x, labor_cost: e.target.value } : x)))} />
            <Input aria-label="Parts €" placeholder="Parts €" inputMode="decimal" value={l.parts_cost} onChange={(e) => set("lines", v.lines.map((x, j) => (j === i ? { ...x, parts_cost: e.target.value } : x)))} />
            <button type="button" aria-label="Remove" className="mb-1 rounded p-1 hover:bg-muted" onClick={() => set("lines", v.lines.filter((_, j) => j !== i))}>
              <X className="size-3.5" />
            </button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <select aria-label="Add a service task" value={addTask} onChange={(e) => setAddTask(e.target.value)} className="h-9 min-w-56 flex-1 rounded-md border border-border bg-card px-2">
            <option value="">Search service tasks…</option>
            {reminders.length > 0 && (
              <optgroup label="From this vehicle's reminders">
                {reminders.map((r) => (
                  <option key={r.id} value={`${r.task}|${r.id}`}>
                    {r.taskName} {r.status ? `(${REMINDER_STATUS[r.status]?.label ?? r.status})` : ""}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="All service tasks">
              {tasks.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </optgroup>
          </select>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!addTask}
            onClick={() => {
              const [task, reminder] = addTask.split("|");
              add(task!, reminder ?? "");
              setAddTask("");
            }}
          >
            <Plus /> Add task
          </Button>
        </div>
        <div className="text-right text-[13px]">
          Total before discount and tax: <span className="font-medium tabular-nums">{money2(total)}</span>
        </div>
      </div>
      <div className="grid gap-1">
        <Label htmlFor="se-notes">General notes</Label>
        <textarea id="se-notes" rows={2} value={v.general_notes} onChange={(e) => set("general_notes", e.target.value)} className="rounded-md border border-border bg-card p-2 text-[13px]" />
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
          {busy ? "Saving…" : "Save service entry"}
        </Button>
      </div>
    </form>
  );
}

export function entryArgs(v: ServiceEntryValues, iso: (local: string) => string | undefined) {
  const s = (x: string) => (x.trim() === "" ? undefined : x.trim());
  return {
    vehicle: v.vehicle,
    completed_at: iso(v.completed_at),
    meter: num(v.meter),
    vendor: s(v.vendor),
    reference: s(v.reference),
    repair_priority: s(v.repair_priority),
    general_notes: s(v.general_notes),
    issues: v.issues,
    lines: v.lines.map((l) => ({
      service_task: l.service_task,
      service_reminder: s(l.service_reminder),
      labor_cost: num(l.labor_cost) ?? 0,
      parts_cost: num(l.parts_cost) ?? 0,
    })),
  };
}

