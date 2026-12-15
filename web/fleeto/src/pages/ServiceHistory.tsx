// Service history (chunk 06): the list (filters, totals line), a service entry's page (details,
// resolved issues, line items with On time / Late, cost summary, timeline) and the add / edit
// form. Writes: save_service_entry and delete_service_entry. Also the Service Tasks list.
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { ArrowLeft, Archive, ArchiveRestore, Eye, Pencil, Plus, Printer, Search, Trash2 } from "lucide-react";
import { canManage, canService, useUser } from "@/auth";
import { serviceEntryRow, timelineItem, useDb } from "@/data";
import { dateTime, fromLocalInput, meter, toLocalInput } from "@/lib/format";
import { fullId } from "@/lib/fuel";
import { ConfirmDialog, Empty, ErrorNote, Loading, PageHeader, QuickFilter } from "@/components/fleet";
import { CostSummary, HeaderSave, LineItems, PriorityChip, SERVICE_ENTRY_FORM, ServiceEntryForm, ServiceEntryTable, emptyServiceEntry, entryArgs, usePrintOnOpen, type ServiceEntryRow, type ServiceEntryValues } from "@/components/Service";
import { ActionMenu, RowMenuCell } from "@/components/ui/menu";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ServiceEntries, ServiceTasks } from "@/vantage.gen";
import { Timeline } from "@/components/Timeline";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { useServicePickers } from "./WorkOrders";
import { useVehicleOptions } from "./Fuel";
import { DataTable, SortTH, countLabel, sumNote, useServerList } from "@/components/DataTable";
import { TaskFilter } from "@/components/TaskFilter";

export const ServiceEntryList = observer(() => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const vehicle = params.get("vehicle") ?? "";
  const group = params.get("group") ?? "";
  const vendor = params.get("vendor") ?? "";
  const task = params.get("task") ?? "";
  const from = params.get("from") ?? "";
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  const where: Record<string, unknown> = {};
  if (vehicle) where.vehicle = vehicle;
  if (group) where["vehicle.group"] = group;
  if (vendor) where.vendor = vendor;
  if (task) where.task_ids = { like: task };
  if (from) where.completed_at = { gte: from };
  const list = useServerList(db.service_entries.where(where), { column: "completed_at", direction: "desc" });
  const rows = list.rows.map(serviceEntryRow);
  const vehicles = useVehicleOptions();
  const groups = useCollection(db.vehicle_groups.all).items;
  const vendors = useCollection(db.vendors.where({ is_service: true }).sort("name", "asc")).items;
  const [deleting, setDeleting] = useState<ServiceEntries | null>(null);
  const path = (id: string) => `/service-history/${encodeURIComponent(id)}`;
  // Fleetio's row "…": View, Edit, Print PDF, Delete (Edit only for entries no work order made)
  const menu = (r: ServiceEntryRow) => [
    { label: "View", icon: Eye, to: path(r.id) },
    canService(user) && !r.woId && { label: "Edit", icon: Pencil, to: `${path(r.id)}/edit` },
    { label: "Print", icon: Printer, to: `${path(r.id)}?print=1` },
    canManage(user) && { label: "Delete", icon: Trash2, danger: true, separator: true, onSelect: () => setDeleting(list.rows.find((m) => m.id === r.id) ?? null) },
  ];
  return (
    <div>
      <DeleteEntryDialog entry={deleting} onClose={() => setDeleting(null)} />
      <PageHeader title="Service History">
        {canService(user) && (
          <Button size="sm" onClick={() => navigate("/service-history/new")}>
            <Plus /> Add service entry
          </Button>
        )}
      </PageHeader>
      <div className="flex flex-wrap items-center gap-2 px-4 pb-3 md:px-6">
        <QuickFilter label="Vehicle" value={vehicle} onChange={(v) => set("vehicle", v)} options={vehicles} />
        <QuickFilter label="Group" value={group} onChange={(v) => set("group", v)} options={groups.map((g) => ({ value: g.id, label: g.path ?? g.name ?? g.id }))} />
        <QuickFilter label="Vendor" value={vendor} onChange={(v) => set("vendor", v)} options={vendors.map((v) => ({ value: v.id, label: v.name ?? v.id }))} />
        <TaskFilter value={task} onChange={(v) => set("task", v)} />
        <label className="flex items-center gap-1 text-[13px] text-muted-foreground">
          From
          <input type="date" aria-label="From" value={from} onChange={(e) => set("from", e.target.value)} className="h-8 rounded-md border border-border bg-card px-2" />
        </label>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="service entries" onOpen={(s) => navigate(`/service-history/${encodeURIComponent(s.id)}`)}>
          <ServiceEntryTable
            rows={rows}
            loading={!list.settled}
            error={list.error}
            onOpen={(r) => navigate(`/service-history/${encodeURIComponent(r.id)}`)}
            emptyText="No service matches these filters."
            summary={list.all ? countLabel(list, "entries") : null}
            menu={menu}
          />
        </DataTable>
      </div>
      {!list.all && list.settled && list.total > 0 && <p className="px-4 py-2 text-xs text-muted-foreground md:px-6">{sumNote(list, "entries")}</p>}
    </div>
  );
});

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-2 border-b border-border py-1.5 last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children ?? "—"}</dd>
    </div>
  );
}

const pct = (type: string | null, v: number | null) => (type === "fixed" ? undefined : `${v ?? 0}%`);

export const ServiceEntryPage = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const rec = useRecord(useMemo(() => db.service_entries.ref(id), [db, id]));
  const lines = useCollection(db.service_entry_lines.where({ service_entry: id }));
  const links = useCollection(db.service_entry_issues.where({ service_entry: id })).items;
  const comments = useCollection(db.comments.where({ service_entry: id }).sort("created_at", "desc"));
  const [confirm, setConfirm] = useState(false);
  const e = rec.value;
  usePrintOnOpen(!!e && lines.loadState !== "loading");
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This service entry can't be opened"} />;
  if (rec.status === "missing") return <ErrorNote message="This service entry doesn't exist (any more)." />;
  if (!e) return <Loading label="Loading service entry…" />;
  const unit = e["vehicle.meter_unit"];
  return (
    <div className="p-4 md:p-6">
      <Link to="/service-history" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground print:hidden">
        <ArrowLeft className="size-3.5" /> Service History
      </Link>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-xl font-semibold">
          Service entry · {e["vehicle.name"]} · {dateTime(e.completed_at)}
        </h1>
        {/* Fleetio's header: "…" (Print PDF, View Record History, Delete) · Edit */}
        <div className="flex items-center gap-2 print:hidden">
          <ActionMenu
            items={[
              { label: "Print", icon: Printer, onSelect: () => window.print() },
              canManage(user) && { label: "Delete", icon: Trash2, danger: true, separator: true, onSelect: () => setConfirm(true) },
            ]}
          />
          {canService(user) &&
            (e.work_order.id ? (
              // part-2 #13: an entry a work order made is changed through its work order
              <Button size="sm" variant="outline" disabled title={`Made by work order #${e["work_order.number"]}: change it there`}>
                <Pencil /> Edit
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => navigate(`/service-history/${encodeURIComponent(id)}/edit`)}>
                <Pencil /> Edit
              </Button>
            ))}
        </div>
      </div>
      {canService(user) && e.work_order.id && (
        <p className="mb-4 text-xs text-muted-foreground print:hidden">
          Work order{" "}
          <Link className="text-brand hover:underline" to={`/work-orders/${encodeURIComponent(e.work_order.id)}`}>
            #{e["work_order.number"]}
          </Link>{" "}
          made this entry: edit the work order to change it.
        </p>
      )}
      <DeleteEntryDialog entry={confirm ? e : null} onClose={() => setConfirm(false)} onDeleted={() => navigate("/service-history")} />
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="py-2">
              <dl>
                <Field label="Vehicle">
                  {e.vehicle.id ? (
                    <Link className="text-brand hover:underline" to={`/vehicles/${encodeURIComponent(e.vehicle.id)}`}>
                      {e["vehicle.name"]}
                    </Link>
                  ) : null}
                </Field>
                <Field label="Work order">
                  {e.work_order.id ? (
                    <Link className="text-brand hover:underline" to={`/work-orders/${encodeURIComponent(e.work_order.id)}`}>
                      #{e["work_order.number"]}
                    </Link>
                  ) : null}
                </Field>
                <Field label="Completed">{dateTime(e.completed_at)}</Field>
                <Field label="Started">{e.started_at ? dateTime(e.started_at) : null}</Field>
                <Field label="Odometer">{e.meter != null ? meter(e.meter, unit) : null}</Field>
                <Field label="Repair priority">
                  <PriorityChip value={e.repair_priority} />
                </Field>
                <Field label="Vendor">{e["vendor.name"]}</Field>
                <Field label="Reference">{e.reference}</Field>
                <Field label="General notes">{e.general_notes}</Field>
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Resolved issues</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-1 py-2 text-[13px]">
              {links.length === 0 && <span className="text-muted-foreground">None.</span>}
              {links.map((l) => (
                <div key={l.id}>
                  {l.issue.id && (
                    <Link className="text-brand hover:underline" to={`/issues/${encodeURIComponent(l.issue.id)}`}>
                      #{l["issue.number"]} · {l["issue.summary"]}
                    </Link>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Line items</CardTitle>
            </CardHeader>
            <LineItems
              loading={lines.loadState === "loading"}
              lines={lines.items.map((l) => ({ id: l.id, task: l["service_task.name"], description: l.description, labor: l.labor_cost, parts: l.parts_cost, items: [], onTime: l.service_reminder.id ? l.on_time : undefined }))}
            />
          </Card>
        </div>
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Cost summary</CardTitle>
            </CardHeader>
            <CardContent className="py-3">
              <CostSummary
                c={{
                  labor: e.labor_subtotal,
                  parts: e.parts_subtotal,
                  subtotal: e.subtotal,
                  discount: e.discount_amount,
                  tax: e.tax_amount,
                  total: e.total,
                  discountLabel: pct(e.discount_type, e.discount_value),
                  taxLabel: pct(e.tax_type, e.tax_value),
                }}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Timeline</CardTitle>
            </CardHeader>
            <Timeline
              items={comments.items.map(timelineItem)}
              loading={comments.loadState === "loading"}
              error={comments.error}
              onAdd={async (body) => {
                const out = await db.run.add_comment.start({ parent: "service_entry", record: id, body }).done;
                return out.ok ? null : (out.error?.message ?? "The comment could not be added");
              }}
            />
          </Card>
          <AttachmentsPanel subject="service_entry" id={id} />
        </div>
      </div>
    </div>
  );
});

/** "Delete the service entry of …?" in red, from the page's "…" or a list row's "…". */
function DeleteEntryDialog({ entry, onClose, onDeleted }: { entry: ServiceEntries | null; onClose: () => void; onDeleted?: () => void }) {
  return (
    <ConfirmDialog
      open={!!entry}
      title={entry ? `Delete the service entry of ${dateTime(entry.completed_at)} on ${entry["vehicle.name"] ?? "this vehicle"}?` : "Delete service entry?"}
      confirmLabel="Delete entry"
      onClose={onClose}
      onConfirm={async () => {
        if (!entry) return null;
        const out = await entry.delete_service_entry();
        if (!out.ok) return out.error?.message ?? "The service entry could not be deleted";
        onClose();
        onDeleted?.();
        return null;
      }}
    >
      Its reminders count again from the previous service; a work order that made it goes back to open. Resolved issues stay resolved.
    </ConfirmDialog>
  );
}

const EntryEditor = observer(({ id, initial }: { id?: string; initial: ServiceEntryValues }) => {
  const db = useDb();
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState(initial.vehicle);
  const p = useServicePickers(vehicle);
  return (
    <ServiceEntryForm
      initial={initial}
      editing={!!id}
      vehicles={p.vehicles}
      vendors={p.vendors}
      tasks={p.tasks}
      issues={p.issues}
      reminders={p.reminders}
      onVehicle={setVehicle}
      onCancel={() => navigate(id ? `/service-history/${encodeURIComponent(id)}` : "/service-history")}
      onSubmit={async (v) => {
        const out = await db.run.save_service_entry.start({ ...entryArgs(v, fromLocalInput), id }).done;
        if (!out.ok) return out.error?.message ?? "The service entry could not be saved";
        const saved = fullId("service_entry", (out.value as { service_entry?: string } | null)?.service_entry ?? id);
        navigate(saved ? `/service-history/${encodeURIComponent(saved)}` : "/service-history");
        return null;
      }}
    />
  );
});

const EditEntry = observer(({ id }: { id: string }) => {
  const db = useDb();
  const navigate = useNavigate();
  const rec = useRecord(useMemo(() => db.service_entries.ref(id), [db, id]));
  const lines = useCollection(db.service_entry_lines.where({ service_entry: id }));
  const links = useCollection(db.service_entry_issues.where({ service_entry: id }));
  const e = rec.value;
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This service entry can't be opened"} />;
  if (!e || lines.loadState === "loading" || links.loadState === "loading") return <Loading label="Loading service entry…" />;
  const initial: ServiceEntryValues = {
    vehicle: e.vehicle.id ?? "",
    completed_at: toLocalInput(e.completed_at),
    meter: e.meter != null ? String(e.meter) : "",
    vendor: e.vendor.id ?? "",
    reference: e.reference ?? "",
    repair_priority: e.repair_priority ?? "",
    general_notes: e.general_notes ?? "",
    issues: links.items.map((l) => l.issue.id ?? "").filter(Boolean),
    lines: lines.items.map((l) => ({ service_task: l.service_task.id ?? "", service_reminder: l.service_reminder.id ?? "", labor_cost: String(l.labor_cost ?? 0), parts_cost: String(l.parts_cost ?? 0) })),
  };
  return (
    <div>
      <PageHeader title="Edit Service Entry">
        <HeaderSave form={SERVICE_ENTRY_FORM} label="Save service entry" onCancel={() => navigate(`/service-history/${encodeURIComponent(id)}`)} />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <EntryEditor id={id} initial={initial} />
      </div>
    </div>
  );
});

export function ServiceEntryEdit() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  if (id) return <EditEntry id={id} />;
  // ?vehicle= from the vehicle's "+ Add ▾", ?issue= from an issue's "Resolve ▾", ?task=&reminder= from a reminder
  const start = emptyServiceEntry(params.get("vehicle") ?? "", toLocalInput(new Date().toISOString()));
  const issue = params.get("issue");
  if (issue) start.issues = [issue];
  const task = params.get("task");
  if (task) start.lines = [{ service_task: task, service_reminder: params.get("reminder") ?? "", labor_cost: "", parts_cost: "" }];
  const back = params.get("vehicle") ? `/vehicles/${encodeURIComponent(params.get("vehicle")!)}` : "/service-history";
  return (
    <div>
      <PageHeader title="New Service Entry">
        <HeaderSave form={SERVICE_ENTRY_FORM} label="Save service entry" onCancel={() => navigate(back)} />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <EntryEditor initial={start} />
      </div>
    </div>
  );
}

// ---------- service tasks ----------

/** Fleetio's "Add Service Task" / row "…" ▸ Edit: name and description (admin, manager edit). */
function TaskDialog({ task, open, onClose }: { task: ServiceTasks | null; open: boolean; onClose: () => void }) {
  const db = useDb();
  const [name, setName] = useState(task?.name ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={task ? `Edit ${task.name ?? "service task"}` : "New Service Task"}>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const out = await db.run.save_service_task.start(task ? { id: task.id, name, description } : { name, description }).done;
            setBusy(false);
            if (!out.ok) return setError(out.error?.message ?? "The service task could not be saved");
            onClose();
          }}
        >
          <div className="grid gap-1">
            <Label htmlFor="task-name">Name</Label>
            <Input id="task-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="task-description">Description</Label>
            <textarea id="task-description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="rounded-md border border-border bg-card p-2 text-[13px]" />
          </div>
          {error && <p className="text-xs text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !name.trim()}>
              Save service task
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export const ServiceTaskList = observer(() => {
  const db = useDb();
  const user = useUser();
  const [q, setQ] = useState("");
  const searchBox = useRef<HTMLInputElement>(null);
  const [archived, setArchived] = useState(false);
  const [custom, setCustom] = useState(false);
  const [editing, setEditing] = useState<{ task: ServiceTasks | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const where: Record<string, unknown> = { is_archived: archived };
  if (custom) where.is_standard = false;
  if (q.trim()) where.search_text = { like: q.trim().toLowerCase() };
  const list = useServerList(db.service_tasks.where(where), { column: "name", direction: "asc" });
  const rows = list.rows;
  const archive = async (t: ServiceTasks) => {
    const out = await db.run.save_service_task.start({ id: t.id, archived: !t.is_archived }).done;
    setError(out.ok ? null : (out.error?.message ?? "The service task could not change"));
  };
  return (
    <div>
      <PageHeader title="Service Tasks">
        {canService(user) && (
          <Button size="sm" onClick={() => setEditing({ task: null })}>
            <Plus /> Add service task
          </Button>
        )}
      </PageHeader>
      {editing && <TaskDialog key={editing.task?.id ?? "new"} task={editing.task} open onClose={() => setEditing(null)} />}
      {error && <ErrorNote message={error} />}
      <div className="px-4 md:px-6">
        <Tabs value={archived ? "archived" : "active"} onValueChange={(v) => setArchived(v === "archived")}>
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 md:px-6">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input ref={searchBox} type="search" aria-label="Search service tasks" placeholder="Search service tasks" value={q} onChange={(e) => setQ(e.target.value)} className="h-8 w-full rounded-md border border-border bg-card pr-2 pl-8 text-[13px]" />
        </div>
        <label className="flex items-center gap-1.5 text-[13px]">
          <input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} /> Custom only
        </label>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="service tasks" search={searchBox}>
        {list.error ? (
          <ErrorNote message={list.error} />
        ) : !list.settled && rows.length === 0 ? (
          <Loading label="Loading service tasks…" />
        ) : rows.length === 0 ? (
          <Empty>No service tasks match.</Empty>
        ) : (
          <Table>
            <THead>
              <TR>
                <SortTH column="name">Name</SortTH>
                <SortTH column="category.name">Category</SortTH>
                <SortTH column="vmrs_system.name">VMRS system</SortTH>
                <TH>Kind</TH>
                {canManage(user) && <TH className="w-10" aria-label="Actions" />}
              </TR>
            </THead>
            <TBody>
              {rows.map((t) => (
                <TR key={t.id}>
                  <TD className="font-medium">{t.name}</TD>
                  <TD>{t["category.name"] ?? "—"}</TD>
                  <TD className="max-w-72 truncate">{t["vmrs_system.name"] ?? "—"}</TD>
                  <TD>{t.is_standard ? <Badge>Standard</Badge> : <Badge tone="info">Custom</Badge>}</TD>
                  {/* Fleetio's row "…": Edit, Merge, Archive, View Record History */}
                  {canManage(user) && (
                    <RowMenuCell
                      label={`Actions for ${t.name ?? "service task"}`}
                      items={[
                        { label: "Edit", icon: Pencil, onSelect: () => setEditing({ task: t }) },
                        t.is_archived
                          ? { label: "Restore", icon: ArchiveRestore, onSelect: () => void archive(t) }
                          : { label: "Archive", icon: Archive, onSelect: () => void archive(t) },
                      ]}
                    />
                  )}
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
