// Chunk 07 components: reminder rows (status, next due by date and meter, open work order,
// last completed, compliance), the reminder form with its schedule preview, the snooze form,
// the reminder history, and the notification list the bell and its page show.
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Bell, CheckCheck } from "lucide-react";
import { ago, date, meter as fmtMeter } from "@/lib/format";
import { NOTIFICATION_KIND, REMINDER_STATUS, UNITS, intervalText, relDays, schedule, type Schedule } from "@/lib/service";
import { cn } from "@/lib/utils";
import { Empty, ErrorNote, Loading, type Option } from "./fleet";
import type { VehicleOption } from "./FuelEntryForm";
import { Badge } from "./ui/card";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/input";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { SortTH } from "./DataTable";
import { DropdownButton, RowMenuCell, type MenuItems } from "./ui/menu";

export function ReminderStatusChip({ status }: { status: string | null | undefined }) {
  const s = REMINDER_STATUS[status ?? ""];
  return s ? <Badge tone={s.tone}>{s.label}</Badge> : <span className="text-muted-foreground">—</span>;
}

/** The reminder form's id, for the page header's Save button. */
export const REMINDER_FORM = "service-reminder-form";

export interface ReminderRow extends Schedule {
  id: string;
  vehicleId: string | null;
  vehicleName: string | null;
  unit: string | null;
  task: string | null;
  status: string | null;
  nextDate: string | null;
  nextMeter: number | null;
  vehicleMeter: number | null;
  woId: string | null;
  woNumber: number | null;
  lastDate: string | null;
  lastMeter: number | null;
  compliance: number | null;
  program: string | null;
  snoozedUntil: string | null;
}

function meterLeft(r: ReminderRow) {
  if (r.nextMeter == null) return null;
  if (r.vehicleMeter == null) return fmtMeter(r.nextMeter, r.unit);
  const left = r.nextMeter - r.vehicleMeter;
  return (
    <>
      {fmtMeter(r.nextMeter, r.unit)}{" "}
      <span className={cn("text-xs", left <= 0 ? "font-medium text-red-700" : "text-muted-foreground")}>
        · {left === 0 ? "due now" : left < 0 ? `${fmtMeter(-left, r.unit)} overdue` : `${fmtMeter(left, r.unit)} left`}
      </span>
    </>
  );
}

export function ReminderTable({
  rows,
  loading,
  error,
  showVehicle = true,
  onOpen,
  emptyText = "No service reminders here.",
  resolve,
  menu,
}: {
  rows: ReminderRow[];
  loading?: boolean;
  error?: string | null;
  showVehicle?: boolean;
  onOpen?: (r: ReminderRow) => void;
  emptyText?: string;
  /** Fleetio's "Resolve ▾" on the row (Draft Work Order, Add to service history). */
  resolve?: (r: ReminderRow) => MenuItems;
  /** The row's "…" menu (Remove Snooze, …). */
  menu?: (r: ReminderRow) => MenuItems;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading service reminders…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  return (
    <Table>
      <THead>
        <TR>
          {showVehicle && <SortTH column="vehicle.name">Vehicle</SortTH>}
          <SortTH column="service_task.name">Service task</SortTH>
          <SortTH column="status">Status</SortTH>
          <SortTH column="next_due_date">Next due</SortTH>
          <TH>Open work order</TH>
          <SortTH column="last_service_entry.completed_at">Last completed</SortTH>
          <TH>Compliance</TH>
          <SortTH column="program.name">Program</SortTH>
          {resolve && <TH className="w-24" aria-label="Resolve" />}
          {menu && <TH className="w-10" aria-label="Actions" />}
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id} onClick={() => onOpen?.(r)} className={cn(onOpen && "cursor-pointer", "align-top")}>
            {showVehicle && <TD className="font-medium">{r.vehicleName ?? "—"}</TD>}
            <TD>
              <div className="font-medium">{r.task ?? "—"}</div>
              <div className="text-xs text-muted-foreground">{intervalText(r, r.unit)}</div>
            </TD>
            <TD>
              <ReminderStatusChip status={r.status} />
              {r.status === "snoozed" && r.snoozedUntil && <div className="text-[11px] text-muted-foreground">until {date(r.snoozedUntil)}</div>}
            </TD>
            <TD className="whitespace-nowrap">
              {r.nextDate && (
                <div>
                  {date(r.nextDate)} <span className="text-xs text-muted-foreground">· {relDays(r.nextDate)}</span>
                </div>
              )}
              {r.nextMeter != null && <div>{meterLeft(r)}</div>}
              {!r.nextDate && r.nextMeter == null && "—"}
            </TD>
            <TD>
              {r.woId ? (
                <Link className="text-brand hover:underline" to={`/work-orders/${encodeURIComponent(r.woId)}`} onClick={(e) => e.stopPropagation()}>
                  #{r.woNumber}
                </Link>
              ) : (
                "—"
              )}
            </TD>
            <TD className="whitespace-nowrap">
              {r.lastDate ? (
                <>
                  {date(r.lastDate)}
                  {r.lastMeter != null && <div className="text-xs text-muted-foreground">{fmtMeter(r.lastMeter, r.unit)}</div>}
                </>
              ) : (
                "—"
              )}
            </TD>
            <TD className="tabular-nums">{r.compliance != null ? `${r.compliance}%` : "—"}</TD>
            <TD className="max-w-32 truncate">{r.program || "—"}</TD>
            {resolve && (
              <TD className="py-1 text-right" onClick={(e) => e.stopPropagation()}>
                <DropdownButton label="Resolve" variant="outline" size="sm" items={resolve(r)} />
              </TD>
            )}
            {menu && <RowMenuCell items={menu(r)} label={`Actions for ${r.task ?? "reminder"} on ${r.vehicleName ?? "this vehicle"}`} />}
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

// ---------- history ----------

export interface OccurrenceRow {
  id: string;
  dueDate: string | null;
  dueMeter: number | null;
  doneAt: string | null;
  doneMeter: number | null;
  onTime: boolean | null;
  entryId: string | null;
}

export function ReminderHistory({ rows, unit, loading }: { rows: OccurrenceRow[]; unit: string | null; loading?: boolean }) {
  if (loading && rows.length === 0) return <Loading label="Loading history…" />;
  const done = rows.length;
  const known = rows.filter((r) => r.onTime != null);
  const late = known.filter((r) => r.onTime === false).length;
  const pct = known.length ? Math.round(((known.length - late) * 100) / known.length) : null;
  return (
    <div>
      <div className="flex gap-6 px-4 py-3 text-[13px]">
        <span>
          Completed <b>{done}</b>
        </span>
        <span>
          Late <b>{late}</b>
        </span>
        <span>
          On-time compliance <b>{pct != null ? `${pct}%` : "—"}</b>
        </span>
      </div>
      {rows.length === 0 ? (
        <Empty>Not completed yet.</Empty>
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Was due</TH>
              <TH>Completed</TH>
              <TH>Result</TH>
            </TR>
          </THead>
          <TBody>
            {rows.map((r) => {
              const days = r.dueDate && r.doneAt ? Math.round((new Date(r.doneAt).getTime() - new Date(r.dueDate).getTime()) / 86400000) : null;
              const km = r.dueMeter != null && r.doneMeter != null ? r.doneMeter - r.dueMeter : null;
              return (
                <TR key={r.id}>
                  <TD>
                    {r.dueDate ? date(r.dueDate) : "—"}
                    {r.dueMeter != null && <span className="text-xs text-muted-foreground"> · {fmtMeter(r.dueMeter, unit)}</span>}
                  </TD>
                  <TD>
                    {r.entryId ? (
                      <Link className="text-brand hover:underline" to={`/service-history/${encodeURIComponent(r.entryId)}`}>
                        {date(r.doneAt)}
                      </Link>
                    ) : (
                      date(r.doneAt)
                    )}
                    {r.doneMeter != null && <span className="text-xs text-muted-foreground"> · {fmtMeter(r.doneMeter, unit)}</span>}
                  </TD>
                  <TD>
                    {r.onTime == null ? (
                      <span className="text-muted-foreground">No due point recorded</span>
                    ) : (
                      <>
                        <Badge tone={r.onTime ? "success" : "danger"}>{r.onTime ? "On time" : "Late"}</Badge>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {days != null && (days > 0 ? `${days} days late` : `${-days} days early`)}
                          {days != null && km != null && " · "}
                          {km != null && (km > 0 ? `${fmtMeter(km, unit)} over` : `${fmtMeter(-km, unit)} early`)}
                        </span>
                      </>
                    )}
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      )}
    </div>
  );
}

// ---------- the reminder form ----------

export interface ReminderValues {
  vehicle: string;
  service_task: string;
  time_interval: string;
  time_unit: string;
  time_due_soon: string;
  time_due_soon_unit: string;
  meter_interval: string;
  meter_due_soon: string;
  next_due_date_override: string;
  next_due_meter_override: string;
  notify: boolean;
}

export const emptyReminder = (vehicle = ""): ReminderValues => ({
  vehicle,
  service_task: "",
  time_interval: "",
  time_unit: "months",
  time_due_soon: "2",
  time_due_soon_unit: "weeks",
  meter_interval: "",
  meter_due_soon: "500",
  next_due_date_override: "",
  next_due_meter_override: "",
  notify: true,
});

const num = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")));

export function reminderArgs(v: ReminderValues, fromProgram: boolean) {
  const base = {
    vehicle: v.vehicle,
    service_task: v.service_task,
    next_due_date_override: v.next_due_date_override || "",
    next_due_meter_override: num(v.next_due_meter_override),
    notify: v.notify,
  };
  if (fromProgram) return base;
  return {
    ...base,
    time_interval: num(v.time_interval),
    time_unit: v.time_unit,
    time_due_soon: num(v.time_due_soon),
    time_due_soon_unit: v.time_due_soon_unit,
    meter_interval: num(v.meter_interval),
    meter_due_soon: num(v.meter_due_soon),
  };
}

export function ReminderForm({
  initial,
  editing = false,
  program,
  base,
  vehicles,
  tasks,
  onSubmit,
  onCancel,
}: {
  initial: ReminderValues;
  editing?: boolean;
  /** the program the reminder belongs to: its intervals are read-only here */
  program?: string | null;
  /** counting from (editing: the reminder's base) */
  base?: { date: string | null; meter: number | null };
  vehicles: VehicleOption[];
  tasks: Option[];
  onSubmit: (v: ReminderValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState(!!(initial.next_due_date_override || initial.next_due_meter_override));
  const set = <K extends keyof ReminderValues>(k: K, value: ReminderValues[K]) => setV((x) => ({ ...x, [k]: value }));
  const vehicle = vehicles.find((o) => o.value === v.vehicle);
  const unit = vehicle?.unit === "hr" ? "hr" : "km";
  const s = schedule({
    time_interval: num(v.time_interval),
    time_unit: v.time_unit,
    time_due_soon: num(v.time_due_soon),
    time_due_soon_unit: v.time_due_soon_unit,
    meter_interval: num(v.meter_interval),
    meter_due_soon: num(v.meter_due_soon),
    base_date: base?.date ?? null,
    base_meter: base?.meter ?? vehicle?.meter ?? null,
  });
  const next = v.next_due_date_override ? new Date(v.next_due_date_override) : s.next;
  const nextMeter = num(v.next_due_meter_override) ?? s.nextMeter;
  const preview =
    next || nextMeter != null
      ? `Next due ${[next ? date(next.toISOString()) : null, nextMeter != null ? fmtMeter(nextMeter, unit) : null].filter(Boolean).join(" or ")}, whichever comes first`
      : "Set a time interval, a meter interval, or both";
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!v.vehicle || !v.service_task) return setError("Pick a vehicle and a service task");
    setBusy(true);
    setError(null);
    const p = await onSubmit(v);
    setBusy(false);
    if (p) setError(p);
  }
  const ro = !!program;
  return (
    <form id={REMINDER_FORM} onSubmit={(e) => void submit(e)} className="grid max-w-xl gap-4">
      {!editing && <p className="rounded-md bg-muted p-2 text-xs text-muted-foreground">Do several vehicles need the same schedule? Use a service program instead.</p>}
      <div className="grid gap-1">
        <Label htmlFor="sr-vehicle">Vehicle *</Label>
        <select id="sr-vehicle" value={v.vehicle} disabled={editing} onChange={(e) => set("vehicle", e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
          <option value="">Pick a vehicle</option>
          {vehicles.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1">
        <Label htmlFor="sr-task">Service task *</Label>
        <select id="sr-task" value={v.service_task} disabled={editing} onChange={(e) => set("service_task", e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
          <option value="">Pick a service task</option>
          {tasks.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      {ro && <p className="rounded-md bg-muted p-2 text-xs">From program {program}: change the program to change its intervals.</p>}
      <fieldset disabled={ro} className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1">
          <Label htmlFor="sr-ti">Time interval</Label>
          <div className="flex gap-2">
            <Input id="sr-ti" inputMode="numeric" placeholder="Every" value={v.time_interval} onChange={(e) => set("time_interval", e.target.value)} />
            <select aria-label="Time unit" value={v.time_unit} onChange={(e) => set("time_unit", e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="sr-ts">Time due soon threshold</Label>
          <div className="flex gap-2">
            <Input id="sr-ts" inputMode="numeric" value={v.time_due_soon} onChange={(e) => set("time_due_soon", e.target.value)} />
            <select aria-label="Threshold unit" value={v.time_due_soon_unit} onChange={(e) => set("time_due_soon_unit", e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="sr-mi">Meter interval ({unit})</Label>
          <Input id="sr-mi" inputMode="decimal" placeholder="Every" value={v.meter_interval} onChange={(e) => set("meter_interval", e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="sr-ms">Meter due soon threshold ({unit})</Label>
          <Input id="sr-ms" inputMode="decimal" value={v.meter_due_soon} onChange={(e) => set("meter_due_soon", e.target.value)} />
        </div>
      </fieldset>
      {!manual ? (
        <button type="button" className="justify-self-start text-[13px] text-brand hover:underline" onClick={() => setManual(true)}>
          Manually set the next due date and/or meter
        </button>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1">
            <Label htmlFor="sr-nd">Next due date</Label>
            <Input id="sr-nd" type="date" value={v.next_due_date_override} onChange={(e) => set("next_due_date_override", e.target.value)} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="sr-nm">Next due meter ({unit})</Label>
            <Input id="sr-nm" inputMode="decimal" value={v.next_due_meter_override} onChange={(e) => set("next_due_meter_override", e.target.value)} />
          </div>
        </div>
      )}
      <label className="flex items-start gap-2 text-[13px]">
        <input type="checkbox" checked={v.notify} onChange={(e) => set("notify", e.target.checked)} className="mt-0.5" />
        <span>
          Notifications
          <span className="block text-xs text-muted-foreground">Admins and fleet managers are notified once the reminder is due soon or overdue, then weekly until it is done.</span>
        </span>
      </label>
      <p className="rounded-md border border-border p-2 text-[13px]" aria-live="polite">
        {preview}
      </p>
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
          {busy ? "Saving…" : "Save service reminder"}
        </Button>
      </div>
    </form>
  );
}

export function SnoozeForm({ task, onSubmit, onCancel }: { task: string | null; onSubmit: (untilLocal: string) => Promise<string | null>; onCancel: () => void }) {
  const d = new Date(Date.now() + 7 * 86400000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const [until, setUntil] = useState(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(await onSubmit(until));
      }}
    >
      <p className="text-[13px] text-muted-foreground">{task ?? "This reminder"} will be snoozed until the selected time, then return to its normal state.</p>
      <div className="grid gap-1">
        <Label htmlFor="snooze-until">Snooze until</Label>
        <Input id="snooze-until" type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} />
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
        <Button type="submit">Snooze</Button>
      </div>
    </form>
  );
}

// ---------- notifications ----------

export interface NotificationRow {
  id: string;
  kind: string | null;
  title: string | null;
  message: string | null;
  link: string | null;
  at: string | null;
  unread: boolean;
}

export function NotificationList({
  rows,
  loading,
  error,
  onOpen,
  onMarkAll,
  compact = false,
}: {
  rows: NotificationRow[];
  loading?: boolean;
  error?: string | null;
  onOpen?: (r: NotificationRow) => void;
  onMarkAll?: () => void;
  compact?: boolean;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading notifications…" />;
  const unread = rows.filter((r) => r.unread).length;
  return (
    <div>
      {onMarkAll && (
        <div className="flex items-center justify-between border-b border-border px-3 py-2 text-xs">
          <span className="text-muted-foreground">{unread ? `${unread} unread` : "All read"}</span>
          <Button size="sm" variant="ghost" disabled={!unread} onClick={onMarkAll}>
            <CheckCheck /> Mark all as read
          </Button>
        </div>
      )}
      {rows.length === 0 ? (
        <Empty>No notifications yet.</Empty>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => onOpen?.(r)} className={cn("flex w-full gap-2 px-3 py-2 text-left hover:bg-muted", r.unread && "bg-brand/5")}>
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", r.unread ? "bg-brand" : "bg-transparent")} aria-label={r.unread ? "Unread" : undefined} />
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-[13px]", r.unread && "font-medium", compact && "truncate")}>{r.title}</span>
                  {r.message && !compact && <span className="block text-xs text-muted-foreground">{r.message}</span>}
                  <span className="block text-[11px] text-muted-foreground">
                    {NOTIFICATION_KIND[r.kind ?? ""] ?? r.kind} · {ago(r.at)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function BellButton({ unread, onClick }: { unread: number; onClick?: () => void }) {
  return (
    <button type="button" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} onClick={onClick} className="relative rounded-md p-1.5 hover:bg-muted">
      <Bell className="size-4" />
      {unread > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] leading-4 font-semibold text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </button>
  );
}
