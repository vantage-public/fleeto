// Service reminders, service programs and notifications (chunk 07): the reminder list (All, Due
// Soon, Overdue, Snoozed), a reminder's page (overview, history; Edit, Snooze, Resolve ▾), the
// reminder form; programs (list, page, form that applies itself); the notifications page and the
// bell's data. Writes: save_reminder, snooze/unsnooze, save_service_program,
// delete_service_program, mark_notifications_read; the server checks every role.
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useAction, useCollection, useRecord, useWindow } from "@vantage-ui/client/react";
import { AlarmClock, ArrowLeft, ClipboardList, Eye, Pencil, Plus, Trash2, Wrench } from "lucide-react";
import { canManage, canService, useUser } from "@/auth";
import { notificationRow, reminderRow, useDb } from "@/data";
import { date, dateTime, fromLocalInput, meter } from "@/lib/format";
import { fullId } from "@/lib/fuel";
import { UNITS, intervalText, relDays } from "@/lib/service";
import { ConfirmDialog, Empty, ErrorNote, Loading, PageHeader, QuickFilter } from "@/components/fleet";
import {
  NotificationList,
  ReminderForm,
  ReminderHistory,
  ReminderStatusChip,
  ReminderTable,
  REMINDER_FORM,
  SnoozeForm,
  emptyReminder,
  reminderArgs,
  type NotificationRow,
  type ReminderRow,
  type ReminderValues,
} from "@/components/Reminders";
import { HeaderSave } from "@/components/Service";
import { ActionMenu, DropdownButton, RowMenuCell, type MenuItems } from "@/components/ui/menu";
import type { ServicePrograms, ServiceReminders } from "@/vantage.gen";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useVehicleOptions } from "./Fuel";
import { DataTable, SortTH, useServerList } from "@/components/DataTable";
import { TaskFilter } from "@/components/TaskFilter";

const TABS = ["all", "due_soon", "overdue", "snoozed"] as const;

export const ReminderList = observer(() => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const t = params.get("tab") ?? "all";
  const tab = (TABS as readonly string[]).includes(t) ? t : "all";
  const vehicle = params.get("vehicle") ?? "";
  const group = params.get("group") ?? "";
  const task = params.get("task") ?? "";
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  const where: Record<string, unknown> = { active: true };
  if (tab !== "all") where.status = tab;
  if (vehicle) where.vehicle = vehicle;
  if (group) where["vehicle.group"] = group;
  if (task) where.service_task = task;
  // Soonest due first, as the server orders it (overdue reminders have the earliest dates); a
  // status re-sort in the browser would only reorder the page on screen.
  const list = useServerList(db.service_reminders.where(where), { column: "next_due_date", direction: "asc" });
  const rows = list.rows.map(reminderRow);
  const vehicles = useVehicleOptions();
  const groups = useCollection(db.vehicle_groups.all).items;
  const model = (id: string) => list.rows.find((m) => m.id === id);
  return (
    <div>
      <PageHeader title="Service Reminders">
        {canManage(user) && (
          <Button size="sm" onClick={() => navigate("/service-reminders/new")}>
            <Plus /> Add service reminder
          </Button>
        )}
      </PageHeader>
      <div className="px-4 md:px-6">
        <Tabs value={tab} onValueChange={(v) => set("tab", v === "all" ? "" : v)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="due_soon">Due Soon</TabsTrigger>
            <TabsTrigger value="overdue">Overdue</TabsTrigger>
            <TabsTrigger value="snoozed">Snoozed</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2 py-3">
          <QuickFilter label="Vehicle" value={vehicle} onChange={(v) => set("vehicle", v)} options={vehicles} />
          <QuickFilter label="Group" value={group} onChange={(v) => set("group", v)} options={groups.map((g) => ({ value: g.id, label: g.path ?? g.name ?? g.id }))} />
          <TaskFilter value={task} onChange={(v) => set("task", v)} />
        </div>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="service reminders">
          <ReminderTable
            rows={rows}
            loading={!list.settled}
            error={list.error}
            onOpen={(r) => navigate(`/service-reminders/${encodeURIComponent(r.id)}`)}
            resolve={canService(user) ? (r: ReminderRow) => (model(r.id) ? resolveItems(model(r.id)!) : []) : undefined}
            menu={(r: ReminderRow) => {
              const m = model(r.id);
              return [
                { label: "View", icon: Eye, to: `/service-reminders/${encodeURIComponent(r.id)}` },
                canManage(user) && { label: "Edit", icon: Pencil, to: `/service-reminders/${encodeURIComponent(r.id)}/edit` },
                canService(user) && m && r.status === "snoozed" && { label: "Remove Snooze", icon: AlarmClock, onSelect: () => void m.unsnooze_reminder() },
              ];
            }}
            emptyText={tab === "overdue" ? "Nothing overdue." : tab === "due_soon" ? "Nothing due soon." : "No service reminders match."}
          />
        </DataTable>
      </div>
    </div>
  );
});

/** Fleetio's "Resolve ▾": Draft Work Order, (Add to Work Order, Find a shop: not built), Add to service history. */
function resolveItems(r: ServiceReminders): MenuItems {
  const q = `vehicle=${encodeURIComponent(r.vehicle.id ?? "")}&task=${encodeURIComponent(r.service_task.id ?? "")}&reminder=${encodeURIComponent(r.id)}`;
  return [
    { label: "Draft Work Order", icon: ClipboardList, to: `/work-orders/new?${q}` },
    { label: "Add to service history", icon: Wrench, to: `/service-history/new?${q}` },
  ];
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-2 border-b border-border py-1.5 last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children ?? "—"}</dd>
    </div>
  );
}

export const ReminderPage = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const rec = useRecord(useMemo(() => db.service_reminders.ref(id), [db, id]));
  const lines = useCollection(db.service_entry_lines.where({ service_reminder: id }));
  const [tab, setTab] = useState("overview");
  const [snoozing, setSnoozing] = useState(false);
  const wake = useAction(() => rec.value!.unsnooze_reminder());
  const r = rec.value;
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This reminder can't be opened"} />;
  if (rec.status === "missing") return <ErrorNote message="This reminder doesn't exist (any more)." />;
  if (!r) return <Loading label="Loading reminder…" />;
  const unit = r["vehicle.meter_unit"];
  const left = r.next_due_meter != null && r.vehicle_meter != null ? r.next_due_meter - r.vehicle_meter : null;
  return (
    <div className="p-4 md:p-6">
      <Link to="/service-reminders" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Service Reminders
      </Link>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{r["service_task.name"]}</h1>
          <div className="mt-1 flex items-center gap-2">
            <ReminderStatusChip status={r.status} />
            {r.vehicle.id && (
              <Link className="text-brand hover:underline" to={`/vehicles/${encodeURIComponent(r.vehicle.id)}`}>
                {r["vehicle.name"]}
              </Link>
            )}
          </div>
        </div>
        {/* Fleetio's header: "…" (Snooze Service Reminder, …) · Edit · Resolve ▾ */}
        <div className="flex flex-wrap items-center gap-2">
          <ActionMenu
            items={[
              canService(user) && r.status !== "snoozed" && { label: "Snooze Service Reminder", icon: AlarmClock, onSelect: () => setSnoozing(true) },
              canService(user) && !!r.snooze_until && r.status === "snoozed" && { label: "Remove Snooze", icon: AlarmClock, disabled: wake.pending, onSelect: () => void wake.run() },
            ]}
          />
          {canManage(user) && (
            <Button size="sm" variant="outline" onClick={() => navigate(`/service-reminders/${encodeURIComponent(id)}/edit`)}>
              <Pencil /> Edit
            </Button>
          )}
          {canService(user) && <DropdownButton label="Resolve" size="sm" items={resolveItems(r)} />}
        </div>
      </div>
      <Dialog open={snoozing} onOpenChange={setSnoozing}>
        <DialogContent title="Snooze service reminder">
          <SnoozeForm
            task={r["service_task.name"]}
            onCancel={() => setSnoozing(false)}
            onSubmit={async (until) => {
              const out = await r.snooze_reminder({ until: fromLocalInput(until) });
              if (!out.ok) return out.error?.message ?? "The reminder could not be snoozed";
              setSnoozing(false);
              return null;
            }}
          />
        </DialogContent>
      </Dialog>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === "overview" ? (
        <Card className="mt-4 max-w-3xl">
          <CardContent className="py-2">
            <dl>
              <Field label="Vehicle">
                {r["vehicle.name"]} · {meter(r.vehicle_meter, unit)}
              </Field>
              <Field label="Status">
                <ReminderStatusChip status={r.status} />
                {r.status === "snoozed" && r.snooze_until && <span className="ml-2 text-xs text-muted-foreground">until {dateTime(r.snooze_until)}</span>}
              </Field>
              <Field label="Service task">{r["service_task.name"]}</Field>
              <Field label="Service program">{r["program.name"]}</Field>
              <Field label="Next due">
                {r.next_due_date && (
                  <div>
                    {date(r.next_due_date)} <span className="text-xs text-muted-foreground">· {relDays(r.next_due_date)}</span>
                  </div>
                )}
                {r.next_due_meter != null && (
                  <div>
                    {meter(r.next_due_meter, unit)}{" "}
                    {left != null && <span className={left <= 0 ? "text-xs font-medium text-red-700" : "text-xs text-muted-foreground"}>· {left <= 0 ? `${meter(-left, unit)} overdue` : `${meter(left, unit)} left`}</span>}
                  </div>
                )}
              </Field>
              <Field label="Due soon from">{[r.due_soon_date ? date(r.due_soon_date) : null, r.due_soon_meter != null ? meter(r.due_soon_meter, unit) : null].filter(Boolean).join(" or ") || null}</Field>
              <Field label="Last completed">
                {r["last_service_entry.completed_at"] ? `${date(r["last_service_entry.completed_at"])}${r["last_service_entry.meter"] != null ? ` · ${meter(r["last_service_entry.meter"], unit)}` : ""}` : null}
              </Field>
              <Field label="Counting from">{[r.base_date ? date(r.base_date) : null, r.base_meter != null ? meter(r.base_meter, unit) : null].filter(Boolean).join(" · ") || null}</Field>
              <Field label="Work order">
                {r.open_work_order ? (
                  <Link className="text-brand hover:underline" to={`/work-orders/${encodeURIComponent(r.open_work_order)}`}>
                    #{r.open_work_order_number}
                  </Link>
                ) : null}
              </Field>
              <Field label="Time interval">
                {r.time_interval ? `Every ${r.time_interval} ${r.time_unit}${r.time_due_soon ? ` · due soon ${r.time_due_soon} ${r.time_due_soon_unit} before` : ""}` : null}
              </Field>
              <Field label="Meter interval">{r.meter_interval ? `Every ${meter(r.meter_interval, unit)}${r.meter_due_soon ? ` · due soon ${meter(r.meter_due_soon, unit)} before` : ""}` : null}</Field>
              <Field label="Manually set next due">{r.next_due_date_override || r.next_due_meter_override != null ? "Yes" : "No"}</Field>
              <Field label="Notifications">{r.notify === false ? "Off" : "Active"}</Field>
            </dl>
          </CardContent>
        </Card>
      ) : (
        <Card className="mt-4 max-w-3xl">
          <ReminderHistory
            unit={unit}
            loading={lines.loadState === "loading"}
            rows={lines.items
              .map((l) => ({
                id: l.id,
                dueDate: l.reminder_due_date,
                dueMeter: l.reminder_due_meter,
                doneAt: l["service_entry.completed_at"],
                doneMeter: l["service_entry.meter"],
                onTime: l.on_time,
                entryId: l.service_entry.id ?? null,
              }))
              .sort((a, b) => String(b.doneAt).localeCompare(String(a.doneAt)))}
          />
        </Card>
      )}
    </div>
  );
});

const LoadReminder = observer(({ id }: { id: string }) => {
  const db = useDb();
  const rec = useRecord(useMemo(() => db.service_reminders.ref(id), [db, id]));
  if (!rec.value) return rec.status === "error" ? <ErrorNote message={rec.error ?? "This reminder can't be opened"} /> : <Loading label="Loading reminder…" />;
  return <ReminderEditor id={id} r={rec.value} />;
});

const ReminderEditor = observer(({ id, r }: { id?: string; r?: ServiceReminders }) => {
  const db = useDb();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const vehicles = useVehicleOptions();
  const tasks = useCollection(db.service_tasks.where({ is_archived: false }).sort("name", "asc")).items.map((t) => ({ value: t.id, label: t.name ?? t.id }));
  const s = (n: number | null | undefined) => (n == null ? "" : String(n));
  const initial: ReminderValues = r
    ? {
        vehicle: r.vehicle.id ?? "",
        service_task: r.service_task.id ?? "",
        time_interval: s(r.time_interval),
        time_unit: r.time_unit ?? "months",
        time_due_soon: s(r.time_due_soon),
        time_due_soon_unit: r.time_due_soon_unit ?? "weeks",
        meter_interval: s(r.meter_interval),
        meter_due_soon: s(r.meter_due_soon),
        next_due_date_override: (r.next_due_date_override ?? "").slice(0, 10),
        next_due_meter_override: s(r.next_due_meter_override),
        notify: r.notify !== false,
      }
    : emptyReminder(params.get("vehicle") ?? "");
  return (
    <div>
      <PageHeader title={r ? `Edit Service Reminder: ${r["service_task.name"]}` : "New Service Reminder"}>
        <HeaderSave form={REMINDER_FORM} label="Save service reminder" onCancel={() => navigate(id ? `/service-reminders/${encodeURIComponent(id)}` : params.get("vehicle") ? `/vehicles/${encodeURIComponent(params.get("vehicle")!)}` : "/service-reminders")} />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <ReminderForm
          initial={initial}
          editing={!!r}
          program={r?.program_task.id ? r["program.name"] : null}
          base={r ? { date: r.base_date, meter: r.base_meter } : undefined}
          vehicles={vehicles}
          tasks={tasks}
          onCancel={() => navigate(id ? `/service-reminders/${encodeURIComponent(id)}` : "/service-reminders")}
          onSubmit={async (v) => {
            const out = await db.run.save_reminder.start({ ...reminderArgs(v, !!r?.program_task.id), id }).done;
            if (!out.ok) return out.error?.message ?? "The reminder could not be saved";
            const saved = fullId("service_reminder", (out.value as { reminder?: string } | null)?.reminder ?? id);
            navigate(saved ? `/service-reminders/${encodeURIComponent(saved)}` : "/service-reminders");
            return null;
          }}
        />
      </div>
    </div>
  );
});

export function ReminderEdit() {
  const { id } = useParams();
  return id ? <LoadReminder id={id} /> : <ReminderEditor />;
}

// ---------- service programs ----------

export const ProgramList = observer(() => {
  const db = useDb();
  const navigate = useNavigate();
  const user = useUser();
  const list = useServerList(db.service_programs.all, { column: "name", direction: "asc" });
  const rows = list.rows;
  const [deleting, setDeleting] = useState<ServicePrograms | null>(null);
  return (
    <div>
      <ConfirmDialog
        open={!!deleting}
        title={`Delete service program ${deleting?.name ?? ""}?`}
        confirmLabel="Delete program"
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          const out = await deleting!.delete_service_program();
          if (!out.ok) return out.error?.message ?? "The program could not be deleted";
          setDeleting(null);
          return null;
        }}
      >
        Its active reminders are switched off and kept for their history. Its schedules and vehicle links go.
      </ConfirmDialog>
      <PageHeader title="Service Programs">
        {canManage(user) && (
          <Button size="sm" onClick={() => navigate("/service-programs/new")}>
            <Plus /> Add service program
          </Button>
        )}
      </PageHeader>
      <p className="px-4 pb-3 text-[13px] text-muted-foreground md:px-6">One schedule for many vehicles: saving a program adds, updates or switches off its vehicles' reminders.</p>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="service programs">
        {list.error ? (
          <ErrorNote message={list.error} />
        ) : !list.settled && rows.length === 0 ? (
          <Loading />
        ) : rows.length === 0 ? (
          <Empty>No service programs yet.</Empty>
        ) : (
          <Table>
            <THead>
              <TR>
                <SortTH column="name">Service program</SortTH>
                <SortTH column="vehicle_count">Vehicles</SortTH>
                <SortTH column="task_count">Schedules</SortTH>
                <SortTH column="meter_unit">Meter</SortTH>
                <TH className="w-10" aria-label="Actions" />
              </TR>
            </THead>
            <TBody>
              {rows.map((p) => (
                <TR key={p.id} className="cursor-pointer" onClick={() => navigate(`/service-programs/${encodeURIComponent(p.id)}`)}>
                  <TD className="font-medium">{p.name}</TD>
                  <TD className="tabular-nums">{p.vehicle_count ?? 0}</TD>
                  <TD className="tabular-nums">{p.task_count ?? 0}</TD>
                  <TD>{p.meter_unit === "hr" ? "Hours" : "Kilometres"}</TD>
                  <RowMenuCell
                    label={`Actions for ${p.name ?? "service program"}`}
                    items={[
                      { label: "View", icon: Eye, to: `/service-programs/${encodeURIComponent(p.id)}` },
                      canManage(user) && { label: "Edit", icon: Pencil, to: `/service-programs/${encodeURIComponent(p.id)}/edit` },
                      canManage(user) && { label: "Delete", icon: Trash2, danger: true, separator: true, onSelect: () => setDeleting(p) },
                    ]}
                  />
                </TR>
              ))}
            </TBody>
          </Table>
        )}
        </DataTable>
      </div>
    </div>
  );
});

interface Sched {
  service_task: string;
  time_interval: string;
  time_unit: string;
  time_due_soon: string;
  time_due_soon_unit: string;
  meter_interval: string;
  meter_due_soon: string;
}
const n = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")));

const LoadProgram = observer(({ id }: { id: string }) => {
  const db = useDb();
  const rec = useRecord(useMemo(() => db.service_programs.ref(id), [db, id]));
  if (!rec.value) return rec.status === "error" ? <ErrorNote message={rec.error ?? "This program can't be opened"} /> : <Loading label="Loading program…" />;
  return <ProgramEditor id={id} p={rec.value} />;
});

const ProgramEditor = observer(({ id, p }: { id?: string; p?: ServicePrograms }) => {
  const db = useDb();
  const navigate = useNavigate();
  const tasksOf = useCollection(db.service_program_tasks.where({ program: id ?? "none" }));
  const vehiclesOf = useCollection(db.service_program_vehicles.where({ program: id ?? "none" }));
  const allTasks = useCollection(db.service_tasks.where({ is_archived: false }).sort("name", "asc")).items;
  const vehicles = useVehicleOptions();
  const ready = !id || (tasksOf.loadState !== "loading" && vehiclesOf.loadState !== "loading");
  if (!ready) return <Loading label="Loading program…" />;
  const s = (x: number | null | undefined) => (x == null ? "" : String(x));
  return (
    <ProgramForm
      key={id ?? "new"}
      name={p?.name ?? ""}
      unit={p?.meter_unit ?? "km"}
      scheds={tasksOf.items.map((t) => ({
        service_task: t.service_task.id ?? "",
        time_interval: s(t.time_interval),
        time_unit: t.time_unit ?? "months",
        time_due_soon: s(t.time_due_soon),
        time_due_soon_unit: t.time_due_soon_unit ?? "weeks",
        meter_interval: s(t.meter_interval),
        meter_due_soon: s(t.meter_due_soon),
      }))}
      chosen={vehiclesOf.items.map((v) => v.vehicle.id ?? "")}
      tasks={allTasks.map((t) => ({ value: t.id, label: t.name ?? t.id }))}
      vehicles={vehicles}
      onCancel={() => navigate(id ? `/service-programs/${encodeURIComponent(id)}` : "/service-programs")}
      onSubmit={async (v) => {
        const out = await db.run.save_service_program.start({
          id,
          name: v.name,
          meter_unit: v.unit,
          vehicles: v.chosen,
          tasks: v.scheds.map((x) => ({
            service_task: x.service_task,
            time_interval: n(x.time_interval),
            time_unit: x.time_unit,
            time_due_soon: n(x.time_due_soon),
            time_due_soon_unit: x.time_due_soon_unit,
            meter_interval: n(x.meter_interval),
            meter_due_soon: n(x.meter_due_soon),
          })),
        }).done;
        if (!out.ok) return out.error?.message ?? "The program could not be saved";
        const r = out.value as { program?: string; added?: number; changed?: number; switched_off?: number } | null;
        const saved = fullId("service_program", r?.program ?? id);
        navigate(`/service-programs/${encodeURIComponent(saved)}?applied=${r?.added ?? 0},${r?.changed ?? 0},${r?.switched_off ?? 0}`);
        return null;
      }}
    />
  );
});

const PROGRAM_FORM = "service-program-form";

function ProgramForm({
  name: name0,
  unit: unit0,
  scheds: scheds0,
  chosen: chosen0,
  tasks,
  vehicles,
  onSubmit,
  onCancel,
}: {
  name: string;
  unit: string;
  scheds: Sched[];
  chosen: string[];
  tasks: { value: string; label: string }[];
  vehicles: { value: string; label: string; unit: string | null }[];
  onSubmit: (v: { name: string; unit: string; scheds: Sched[]; chosen: string[] }) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(name0);
  const [unit, setUnit] = useState(unit0);
  const [scheds, setScheds] = useState(scheds0);
  const [chosen, setChosen] = useState(chosen0);
  const [add, setAdd] = useState("");
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const setS = (i: number, k: keyof Sched, v: string) => setScheds(scheds.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const label = (id: string) => tasks.find((t) => t.value === id)?.label ?? id;
  const fit = vehicles.filter((v) => (v.unit ?? "km") === unit && v.label.toLowerCase().includes(filter.toLowerCase()));
  return (
    <form
      id={PROGRAM_FORM}
      className="grid max-w-4xl gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(await onSubmit({ name, unit, scheds, chosen }));
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1">
          <Label htmlFor="sp-name">Name *</Label>
          <Input id="sp-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="sp-unit">Primary meter</Label>
          <select id="sp-unit" value={unit} onChange={(e) => setUnit(e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
            <option value="km">Kilometres</option>
            <option value="hr">Hours</option>
          </select>
        </div>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Schedules</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 py-3">
          {scheds.map((x, i) => (
            <div key={x.service_task} className="grid items-end gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
              <div className="text-[13px] font-medium">{label(x.service_task)}</div>
              <div className="flex items-center gap-1 text-[13px]">
                every <Input aria-label="Every" className="w-14" value={x.time_interval} onChange={(e) => setS(i, "time_interval", e.target.value)} />
                <select aria-label="Unit" value={x.time_unit} onChange={(e) => setS(i, "time_unit", e.target.value)} className="h-9 rounded-md border border-border bg-card px-1">
                  {UNITS.map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1 text-[13px]">
                or <Input aria-label="Every (meter)" className="w-24" value={x.meter_interval} onChange={(e) => setS(i, "meter_interval", e.target.value)} /> {unit}
              </div>
              <button type="button" aria-label="Remove schedule" className="rounded p-1 hover:bg-muted" onClick={() => setScheds(scheds.filter((_, j) => j !== i))}>
                <Trash2 className="size-3.5" />
              </button>
              <div className="text-xs text-muted-foreground sm:col-span-4">
                {intervalText({ time_interval: n(x.time_interval), time_unit: x.time_unit, meter_interval: n(x.meter_interval) }, unit)} · due soon {x.time_due_soon || 0} {x.time_due_soon_unit}
                {n(x.meter_interval) ? ` or ${x.meter_due_soon || 0} ${unit}` : ""} before
              </div>
            </div>
          ))}
          <div className="flex gap-2">
            <select aria-label="Add a schedule" value={add} onChange={(e) => setAdd(e.target.value)} className="h-9 flex-1 rounded-md border border-border bg-card px-2">
              <option value="">Add a service task…</option>
              {tasks.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!add || scheds.some((x) => x.service_task === add)}
              onClick={() => (setScheds([...scheds, { service_task: add, time_interval: "6", time_unit: "months", time_due_soon: "2", time_due_soon_unit: "weeks", meter_interval: "", meter_due_soon: unit === "hr" ? "25" : "500" }]), setAdd(""))}
            >
              <Plus /> Add schedule
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Vehicles ({chosen.length})</CardTitle>
          <div className="flex gap-2">
            <input aria-label="Filter vehicles" placeholder="Filter" value={filter} onChange={(e) => setFilter(e.target.value)} className="h-8 rounded-md border border-border bg-card px-2 text-[13px]" />
            <Button type="button" size="sm" variant="ghost" onClick={() => setChosen([...new Set([...chosen, ...fit.map((v) => v.value)])])}>
              Add all shown
            </Button>
          </div>
        </CardHeader>
        <CardContent className="grid max-h-64 gap-1 overflow-y-auto py-3 sm:grid-cols-3">
          {fit.map((v) => (
            <label key={v.value} className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={chosen.includes(v.value)} onChange={() => setChosen(chosen.includes(v.value) ? chosen.filter((x) => x !== v.value) : [...chosen, v.value])} />
              {v.label}
            </label>
          ))}
        </CardContent>
      </Card>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
          {error}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        <span className="mr-auto text-xs text-muted-foreground">Saving applies the program to {chosen.length} {chosen.length === 1 ? "vehicle" : "vehicles"}.</span>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">Save service program</Button>
      </div>
    </form>
  );
}

export const ProgramPage = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const rec = useRecord(useMemo(() => db.service_programs.ref(id), [db, id]));
  const tasks = useCollection(db.service_program_tasks.where({ program: id })).items;
  const reminders = useCollection(db.service_reminders.where({ program: id, active: true })).items;
  const del = useAction(() => rec.value!.delete_service_program());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const p = rec.value;
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This program can't be opened"} />;
  if (!p) return <Loading label="Loading program…" />;
  const applied = params.get("applied")?.split(",");
  return (
    <div className="p-4 md:p-6">
      <Link to="/service-programs" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Service Programs
      </Link>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-xl font-semibold">{p.name}</h1>
        {canManage(user) && (
          <div className="flex items-center gap-2">
            <ActionMenu items={[{ label: "Delete", icon: Trash2, danger: true, disabled: del.pending, onSelect: () => setConfirmDelete(true) }]} />
            <Button size="sm" variant="outline" onClick={() => navigate(`/service-programs/${encodeURIComponent(id)}/edit`)}>
              <Pencil /> Edit
            </Button>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete service program ${p.name}?`}
        confirmLabel="Delete program"
        onClose={() => setConfirmDelete(false)}
        onConfirm={async () => {
          const out = await del.run();
          if (!out.ok) return out.error?.message ?? "The program could not be deleted";
          navigate("/service-programs");
          return null;
        }}
      >
        Its {reminders.length} active {reminders.length === 1 ? "reminder is" : "reminders are"} switched off and kept for their history. Its schedules and vehicle links go.
      </ConfirmDialog>
      {applied && (
        <p role="status" className="mb-4 rounded-md bg-emerald-50 p-2 text-[13px] text-emerald-800">
          Applied: {applied[0]} reminders added, {applied[1]} changed, {applied[2]} switched off.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Schedules</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-1 py-2 text-[13px]">
            {tasks.length === 0 && <span className="text-muted-foreground">No schedules.</span>}
            {tasks.map((t) => (
              <div key={t.id}>
                <span className="font-medium">{t["service_task.name"]}</span> <span className="text-muted-foreground">· {intervalText(t, p.meter_unit)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Vehicles' reminders</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-1 py-2 text-[13px]">
            {reminders.length === 0 && <span className="text-muted-foreground">No vehicles.</span>}
            {reminders.map((r) => (
              <Link key={r.id} to={`/service-reminders/${encodeURIComponent(r.id)}`} className="flex items-center justify-between gap-2 hover:bg-muted">
                <span>
                  {r["vehicle.name"]} · {r["service_task.name"]}
                </span>
                <ReminderStatusChip status={r.status} />
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
});

export function ProgramEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  return (
    <div>
      <PageHeader title={id ? "Edit Service Program" : "New Service Program"}>
        <HeaderSave form={PROGRAM_FORM} label="Save service program" onCancel={() => navigate(id ? `/service-programs/${encodeURIComponent(id)}` : "/service-programs")} />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        {id ? <LoadProgram id={id} /> : <ProgramEditor />}
      </div>
    </div>
  );
}

// ---------- notifications ----------

/** The signed-in person's notifications, newest first (the rule shows only their own). */
function useMine(unreadOnly: boolean) {
  const db = useDb();
  const user = useUser();
  const key = (user?.contact ?? "").split(":").pop() || "none";
  const where: Record<string, unknown> = { recipient_key: key };
  if (unreadOnly) where.is_unread = true;
  return db.notifications.where(where);
}

/** The newest `limit` (the bell's short list). */
export function useMyNotifications(limit: number, unreadOnly = false) {
  const page = useWindow(useMine(unreadOnly).sort("created_at", "desc"), 0, limit);
  return { rows: page.items.flatMap((x) => (x ? [notificationRow(x)] : [])), settled: page.settled, error: page.error };
}

export function useOpenNotification() {
  const db = useDb();
  const navigate = useNavigate();
  return (r: NotificationRow) => {
    if (r.unread) void db.run.mark_notifications_read.start({ ids: [r.id] }).done;
    if (r.link) {
      // a link with a query (chunk 09's "start this inspection") is a path as it is
      if (r.link.includes("?")) return navigate(r.link);
      const m = r.link.match(/^\/([^/]+)\/(.+)$/);
      navigate(m ? `/${m[1]}/${encodeURIComponent(m[2]!)}` : r.link);
    }
  };
}

export const NotificationsPage = observer(() => {
  const db = useDb();
  const [tab, setTab] = useState("unread");
  const list = useServerList(useMine(tab === "unread"), { column: "created_at", direction: "desc" });
  const rows = list.rows.map(notificationRow);
  const open = useOpenNotification();
  return (
    <div>
      <PageHeader title="Notifications" />
      <div className="px-4 md:px-6">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="unread">Unread</TabsTrigger>
            <TabsTrigger value="all">All</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="mt-3 border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="notifications">
          <NotificationList rows={rows} loading={!list.settled} error={list.error} onOpen={open} onMarkAll={() => void db.run.mark_notifications_read.start({}).done} />
        </DataTable>
      </div>
    </div>
  );
});
