// Service history (chunk 06): the list (filters, totals line), a service entry's page (details,
// resolved issues, line items with On time / Late, cost summary, timeline) and the add / edit
// form. Writes: save_service_entry and delete_service_entry. Also the Service Tasks list.
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useAction, useCollection, useRecord } from "@vantage-ui/client/react";
import { ArrowLeft, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { canManage, canService, useUser } from "@/auth";
import { serviceEntryRow, timelineItem, useDb } from "@/data";
import { dateTime, fromLocalInput, meter, toLocalInput } from "@/lib/format";
import { fullId } from "@/lib/fuel";
import { Empty, ErrorNote, Loading, PageHeader, QuickFilter } from "@/components/fleet";
import { CostSummary, LineItems, PriorityChip, ServiceEntryForm, ServiceEntryTable, emptyServiceEntry, entryArgs, type ServiceEntryValues } from "@/components/Service";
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
  return (
    <div>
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
  const del = useAction(() => rec.value!.delete_service_entry());
  const e = rec.value;
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This service entry can't be opened"} />;
  if (rec.status === "missing") return <ErrorNote message="This service entry doesn't exist (any more)." />;
  if (!e) return <Loading label="Loading service entry…" />;
  const unit = e["vehicle.meter_unit"];
  return (
    <div className="p-4 md:p-6">
      <Link to="/service-history" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Service History
      </Link>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-xl font-semibold">
          Service entry · {e["vehicle.name"]} · {dateTime(e.completed_at)}
        </h1>
        <div className="flex gap-2">
          {canService(user) && !e.work_order.id && (
            <Button size="sm" variant="outline" onClick={() => navigate(`/service-history/${encodeURIComponent(id)}/edit`)}>
              <Pencil /> Edit
            </Button>
          )}
          {canManage(user) && (
            <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}>
              <Trash2 /> Delete
            </Button>
          )}
        </div>
      </div>
      {confirm && (
        <div className="mb-4 grid max-w-md gap-2 rounded-md border border-border bg-card p-3">
          <div className="font-medium">Delete the service entry of {dateTime(e.completed_at)} on {e["vehicle.name"]}?</div>
          <p className="text-xs text-muted-foreground">Its reminders count again from the previous service; a work order that made it goes back to open. Resolved issues stay resolved.</p>
          {del.error && <p className="text-xs text-red-700">{del.error.message}</p>}
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button size="sm" variant="danger" disabled={del.pending} onClick={async () => (await del.run()).ok && navigate("/service-history")}>
              Delete entry
            </Button>
          </div>
        </div>
      )}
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
      <PageHeader title="Edit service entry" />
      <div className="px-4 pb-6 md:px-6">
        <EntryEditor id={id} initial={initial} />
      </div>
    </div>
  );
});

export function ServiceEntryEdit() {
  const { id } = useParams();
  const [params] = useSearchParams();
  if (id) return <EditEntry id={id} />;
  const start = emptyServiceEntry(params.get("vehicle") ?? "", toLocalInput(new Date().toISOString()));
  const task = params.get("task");
  if (task) start.lines = [{ service_task: task, service_reminder: params.get("reminder") ?? "", labor_cost: "", parts_cost: "" }];
  return (
    <div>
      <PageHeader title="Add service entry" />
      <div className="px-4 pb-6 md:px-6">
        <EntryEditor initial={start} />
      </div>
    </div>
  );
}

// ---------- service tasks ----------

export const ServiceTaskList = observer(() => {
  const db = useDb();
  const user = useUser();
  const [q, setQ] = useState("");
  const searchBox = useRef<HTMLInputElement>(null);
  const [archived, setArchived] = useState(false);
  const [custom, setCustom] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const where: Record<string, unknown> = { is_archived: archived };
  if (custom) where.is_standard = false;
  if (q.trim()) where.search_text = { like: q.trim().toLowerCase() };
  const list = useServerList(db.service_tasks.where(where), { column: "name", direction: "asc" });
  const rows = list.rows;
  return (
    <div>
      <PageHeader title="Service Tasks">
        {canService(user) && (
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const out = await db.run.save_service_task.start({ name }).done;
              setError(out.ok ? null : (out.error?.message ?? "The task could not be added"));
              if (out.ok) setName("");
            }}
          >
            <input aria-label="New service task" value={name} onChange={(e) => setName(e.target.value)} placeholder="New custom task" className="h-8 rounded-md border border-border bg-card px-2 text-[13px]" />
            <Button size="sm" type="submit" disabled={!name.trim()}>
              <Plus /> Add
            </Button>
          </form>
        )}
      </PageHeader>
      {error && <ErrorNote message={error} />}
      <div className="flex flex-wrap items-center gap-3 px-4 pb-3 md:px-6">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input ref={searchBox} type="search" aria-label="Search service tasks" placeholder="Search service tasks" value={q} onChange={(e) => setQ(e.target.value)} className="h-8 w-full rounded-md border border-border bg-card pr-2 pl-8 text-[13px]" />
        </div>
        <label className="flex items-center gap-1.5 text-[13px]">
          <input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} /> Custom only
        </label>
        <label className="flex items-center gap-1.5 text-[13px]">
          <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> Archived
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
                {canManage(user) && <TH />}
              </TR>
            </THead>
            <TBody>
              {rows.map((t) => (
                <TR key={t.id}>
                  <TD className="font-medium">{t.name}</TD>
                  <TD>{t["category.name"] ?? "—"}</TD>
                  <TD className="max-w-72 truncate">{t["vmrs_system.name"] ?? "—"}</TD>
                  <TD>{t.is_standard ? <Badge>Standard</Badge> : <Badge tone="info">Custom</Badge>}</TD>
                  {canManage(user) && (
                    <TD className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => void db.run.save_service_task.start({ id: t.id, archived: !t.is_archived }).done}>
                        {t.is_archived ? "Restore" : "Archive"}
                      </Button>
                    </TD>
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
