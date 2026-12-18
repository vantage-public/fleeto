// Work orders (chunk 06): the list (a tab per status, filters, search; "Assigned to me" is the
// technician's own list), a work order's page (details, resolved issues, line items, cost
// summary, timeline; status menu with the completion dialog, Edit, Delete, Print) and the
// new / edit form. Writes: save_work_order and the row actions; the server checks every role.
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useAction, useCollection, useRecord } from "@vantage-ui/client/react";
import { DataTable, useServerList } from "@/components/DataTable";
import { ArrowLeft, Eye, Pencil, Plus, Printer, Search, Trash2 } from "lucide-react";
import { canManage, canService, useUser } from "@/auth";
import { timelineItem, useDb, workOrderRow } from "@/data";
import { dateTime, duration, fromLocalInput, meter, toLocalInput } from "@/lib/format";
import { fullId } from "@/lib/fuel";
import type { WorkOrders } from "@/vantage.gen";
import { ConfirmDialog, ErrorNote, Loading, PageHeader, QuickFilter } from "@/components/fleet";
import {
  CompleteForm,
  CostSummary,
  HeaderSave,
  WORK_ORDER_FORM,
  usePrintOnOpen,
  type WorkOrderRow,
  LineItems,
  PriorityChip,
  WorkOrderForm,
  WorkOrderStatusChip,
  WorkOrderTable,
  emptyWorkOrder,
  workOrderArgs,
  type LineView,
  type ReminderPick,
  type Technician,
  type WorkOrderValues,
} from "@/components/Service";
import { Timeline } from "@/components/Timeline";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ActionMenu, DropdownButton } from "@/components/ui/menu";
import { useVehicleOptions } from "./Fuel";
import { usePartPicks, useStockPicks } from "./PurchaseOrders";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";

export const WorkOrderList = observer(({ mine = false }: { mine?: boolean }) => {
  const db = useDb();
  const navigate = useNavigate();
  const user = useUser();
  const [params, setParams] = useSearchParams();
  const tab = params.get("status") ?? "";
  const vehicle = params.get("vehicle") ?? "";
  const group = params.get("group") ?? "";
  const assignee = mine ? "me" : (params.get("assignee") ?? "");
  const vendor = params.get("vendor") ?? "";
  const priority = params.get("priority") ?? "";
  const [q, setQ] = useState("");
  const searchBox = useRef<HTMLInputElement>(null);
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  const statuses = useCollection(db.work_order_statuses.all).items;
  const where: Record<string, unknown> = {};
  if (tab) where.status = tab;
  if (vehicle) where.vehicle = vehicle;
  if (group) where["vehicle.group"] = group;
  if (assignee) where.assigned_to = assignee === "me" ? (user?.contact ?? "none") : assignee;
  if (vendor) where.vendor = vendor;
  if (priority) where.repair_priority = priority;
  const term = q.trim().toLowerCase();
  if (term) where.search_text = { like: term };
  const list = useServerList(db.work_orders.where(where), { column: "number", direction: "desc" });
  const rows = list.rows.map(workOrderRow);
  const vehicles = useVehicleOptions();
  const groups = useCollection(db.vehicle_groups.all).items;
  const people = useCollection(db.contacts.where({ is_archived: false }).sort("first_name", "asc")).items;
  const vendors = useCollection(db.vendors.where({ is_service: true, is_archived: false }).sort("name", "asc")).items;
  const [deleting, setDeleting] = useState<WorkOrders | null>(null);
  const path = (id: string) => `/work-orders/${encodeURIComponent(id)}`;
  // Fleetio's row "…": View, Edit, Print, Make a Copy, Delete (Make a Copy isn't built)
  const menu = (r: WorkOrderRow) => {
    const m = list.rows.find((x) => x.id === r.id);
    const open = !m?.is_completed;
    return [
      { label: "View", icon: Eye, to: path(r.id) },
      open && canService(user) && { label: "Edit", icon: Pencil, to: `${path(r.id)}/edit` },
      { label: "Print", icon: Printer, to: `${path(r.id)}?print=1` },
      open && canManage(user) && m?.$actions.includes("delete_work_order") && { label: "Delete", icon: Trash2, danger: true, separator: true, onSelect: () => setDeleting(m) },
    ];
  };

  return (
    <div>
      <DeleteWorkOrderDialog w={deleting} onClose={() => setDeleting(null)} />
      <PageHeader title={assignee === "me" ? "My Work Orders" : "Work Orders"}>
        {canService(user) && (
          <Button size="sm" onClick={() => navigate("/work-orders/new")}>
            <Plus /> Add work order
          </Button>
        )}
      </PageHeader>
      <div className="px-4 md:px-6">
        <Tabs value={tab || "all"} onValueChange={(v) => set("status", v === "all" ? "" : v)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            {[...statuses]
              .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
              .map((s) => (
                <TabsTrigger key={s.id} value={s.id}>
                  {s.name}
                </TabsTrigger>
              ))}
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2 py-3">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={searchBox}
              type="search"
              aria-label="Search number, vehicle or invoice"
              placeholder="Search #, vehicle, invoice  ( / )"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-8 w-full rounded-md border border-border bg-card pr-2 pl-8 text-[13px]"
            />
          </div>
          <QuickFilter label="Vehicle" value={vehicle} onChange={(v) => set("vehicle", v)} options={vehicles} />
          <QuickFilter label="Group" value={group} onChange={(v) => set("group", v)} options={groups.map((g) => ({ value: g.id, label: g.path ?? g.name ?? g.id }))} />
          <QuickFilter
            label="Assigned"
            value={assignee}
            onChange={(v) => set("assignee", v)}
            options={[...(user?.contact ? [{ value: "me", label: "Assigned to me" }] : []), ...people.map((p) => ({ value: p.id, label: p.name ?? p.id }))]}
          />
          <QuickFilter label="Vendor" value={vendor} onChange={(v) => set("vendor", v)} options={vendors.map((v) => ({ value: v.id, label: v.name ?? v.id }))} />
          <QuickFilter
            label="Repair priority"
            value={priority}
            onChange={(v) => set("priority", v)}
            options={[
              { value: "scheduled", label: "Scheduled" },
              { value: "non_scheduled", label: "Non-scheduled" },
              { value: "emergency", label: "Emergency" },
            ]}
          />
        </div>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="work orders" search={searchBox} onOpen={(w) => navigate(`/work-orders/${encodeURIComponent(w.id)}`)}>
          <WorkOrderTable
            rows={rows}
            loading={!list.settled}
            error={list.error}
            onOpen={(r) => navigate(`/work-orders/${encodeURIComponent(r.id)}`)}
            emptyText="No work orders match these filters."
            menu={menu}
          />
        </DataTable>
      </div>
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

/** Lines with their items, read for the page. */
export function useLines(woId: string): { lines: LineView[]; loading: boolean } {
  const db = useDb();
  const lines = useCollection(db.work_order_lines.where({ work_order: woId }).sort("position", "asc"));
  const items = useCollection(db.work_order_items.where({ work_order: woId }));
  return {
    loading: lines.loadState === "loading",
    lines: lines.items.map((l) => ({
      id: l.id,
      task: l["service_task.name"],
      description: l.description,
      labor: l.labor_cost,
      parts: l.parts_cost,
      items: items.items
        .filter((it) => it.line.id === l.id)
        .map((it) => ({
          id: it.id,
          kind: it.kind ?? "labor",
          who: it.contact_name || null,
          description: it.description,
          quantity: it.quantity,
          unitCost: it.unit_cost,
          amount: it.amount,
          partNumber: it["part.number"],
          unit: it["part.unit"],
          location: it.location_name || null,
          consumed: it.consumed === true,
        })),
    })),
  };
}

/** Fleetio's "Status ▾": a menu of the statuses; a completed one opens the completion dialog. */
const StatusMenu = observer(({ w }: { w: WorkOrders }) => {
  const db = useDb();
  const statuses = [...useCollection(db.work_order_statuses.all).items].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const [completing, setCompleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const change = useAction((status: string) => w.set_work_order_status({ status }));
  if (w.is_completed) return <WorkOrderStatusChip name={w["status.name"]} color={w["status.color"]} />;
  return (
    <>
      <DropdownButton
        label={w["status.name"] ?? "Status"}
        variant="outline"
        size="sm"
        disabled={change.pending}
        items={statuses.map((s) => ({
          label: s.name ?? s.id,
          disabled: s.id === w.status.id,
          onSelect: async () => {
            if (s.is_completed) return setCompleting(s.id);
            setError(null);
            const r = await change.run(s.id);
            if (!r.ok) setError(r.error?.message ?? "The status could not change");
          },
        }))}
      />
      {error && <span className="text-xs text-red-700">{error}</span>}
      <Dialog open={!!completing} onOpenChange={(o) => !o && setCompleting(null)}>
        <DialogContent title={`Complete work order #${w.number}`}>
          <CompleteForm
            number={w.number}
            startMeter={w.start_meter}
            unit={w["vehicle.meter_unit"]}
            onCancel={() => setCompleting(null)}
            onSubmit={async (v) => {
              const out = await w.complete_work_order({
                status: completing ?? undefined,
                completed_at: fromLocalInput(v.completed_at),
                completion_meter: v.completion_meter.trim() === "" ? undefined : Number(v.completion_meter.replace(",", ".")),
              });
              if (!out.ok) return out.error?.message ?? "The work order could not be completed";
              setCompleting(null);
              return null;
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
});

/** "Delete work order #N with its lines?" in red, from the page's "…" or a list row's "…". */
function DeleteWorkOrderDialog({ w, onClose, onDeleted }: { w: WorkOrders | null; onClose: () => void; onDeleted?: () => void }) {
  return (
    <ConfirmDialog
      open={!!w}
      title={`Delete work order #${w?.number ?? ""} with its lines?`}
      confirmLabel="Delete work order"
      onClose={onClose}
      onConfirm={async () => {
        if (!w) return null;
        const out = await w.delete_work_order();
        if (!out.ok) return out.error?.message ?? "The work order could not be deleted";
        onClose();
        onDeleted?.();
        return null;
      }}
    />
  );
}

const ResolvedIssues = observer(({ id }: { id: string }) => {
  const db = useDb();
  const links = useCollection(db.work_order_issues.where({ work_order: id })).items;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Issues</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-1 py-2 text-[13px]">
        {links.length === 0 && <span className="text-muted-foreground">No issues linked.</span>}
        {links.map((l) => (
          <div key={l.id}>
            {l.issue.id ? (
              <Link className="text-brand hover:underline" to={`/issues/${encodeURIComponent(l.issue.id)}`}>
                #{l["issue.number"]} · {l["issue.summary"]}
              </Link>
            ) : (
              "—"
            )}{" "}
            <span className="text-xs text-muted-foreground">{l["issue.status"]}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
});

export const WorkOrderPage = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const rec = useRecord(useMemo(() => db.work_orders.ref(id), [db, id]));
  const comments = useCollection(db.comments.where({ work_order: id }).sort("created_at", "desc"));
  const { lines, loading } = useLines(id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const w = rec.value;
  usePrintOnOpen(!!w && !loading);
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This work order can't be opened"} />;
  if (rec.status === "missing") return <ErrorNote message="This work order doesn't exist (any more)." />;
  if (!w) return <Loading label="Loading work order…" />;
  const unit = w["vehicle.meter_unit"];
  const open = !w.is_completed;
  return (
    <div className="p-4 md:p-6 print:p-0">
      <Link to="/work-orders" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground print:hidden">
        <ArrowLeft className="size-3.5" /> Work Orders
      </Link>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="hidden text-xs text-muted-foreground print:block">Fleeto · work order</p>
          <h1 className="text-xl font-semibold">
            Work order #{w.number}{" "}
            {w.vehicle.id && (
              <Link className="text-brand hover:underline" to={`/vehicles/${encodeURIComponent(w.vehicle.id)}`}>
                {w["vehicle.name"]}
              </Link>
            )}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <WorkOrderStatusChip name={w["status.name"]} color={w["status.color"]} />
            <PriorityChip value={w.repair_priority} />
          </div>
        </div>
        {/* Fleetio's header, left to right: "…" (Print, Make a Copy, Delete) · Status ▾ · Edit */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <ActionMenu
            items={[
              { label: "Print", icon: Printer, onSelect: () => window.print() },
              open && canManage(user) && w.$actions.includes("delete_work_order") && { label: "Delete", icon: Trash2, danger: true, separator: true, onSelect: () => setConfirmDelete(true) },
            ]}
          />
          {canService(user) && <StatusMenu w={w} />}
          {open && canService(user) && (
            <Button size="sm" variant="outline" onClick={() => navigate(`/work-orders/${encodeURIComponent(id)}/edit`)}>
              <Pencil /> Edit
            </Button>
          )}
        </div>
      </div>
      <DeleteWorkOrderDialog w={confirmDelete ? w : null} onClose={() => setConfirmDelete(false)} onDeleted={() => navigate("/work-orders")} />
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem] print:block">
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="py-2">
              <dl>
                <Field label="Vehicle">{w["vehicle.name"]}</Field>
                <Field label="Status">{w["status.name"]}</Field>
                <Field label="Repair priority">
                  <PriorityChip value={w.repair_priority} />
                </Field>
                {w.service_entry.id && (
                  <Field label="Service entry">
                    <Link className="text-brand hover:underline" to={`/service-history/${encodeURIComponent(w.service_entry.id)}`}>
                      {dateTime(w.completed_at)}
                    </Link>
                  </Field>
                )}
                <Field label="Issued">{dateTime(w.issued_at)}</Field>
                <Field label="Issued by">{w.issued_by_name || null}</Field>
                <Field label="Assigned to">{w.assigned_to_name || null}</Field>
                <Field label="Scheduled start">{w.scheduled_start_at ? dateTime(w.scheduled_start_at) : null}</Field>
                <Field label="Actual start">{w.started_at ? dateTime(w.started_at) : null}</Field>
                <Field label="Expected completion">{w.expected_completion_at ? dateTime(w.expected_completion_at) : null}</Field>
                <Field label="Completed">{w.completed_at ? dateTime(w.completed_at) : null}</Field>
                <Field label="Duration">{w.started_at ? duration(w.started_at, w.completed_at) : null}</Field>
                <Field label="Start odometer">{w.start_meter != null ? meter(w.start_meter, unit) : null}</Field>
                <Field label="Completion odometer">{w.completion_meter != null ? meter(w.completion_meter, unit) : null}</Field>
                <Field label="Vendor">{w["vendor.name"]}</Field>
                <Field label="Invoice number">{w.invoice_number}</Field>
                <Field label="PO number">{w.po_number}</Field>
                <Field label="Description">{w.description ? <span className="whitespace-pre-wrap">{w.description}</span> : null}</Field>
              </dl>
            </CardContent>
          </Card>
          <ResolvedIssues id={id} />
          <Card>
            <CardHeader>
              <CardTitle>Line items</CardTitle>
            </CardHeader>
            <LineItems lines={lines} loading={loading} />
          </Card>
          <AttachmentsPanel subject="work_order" id={id} />
          <div className="hidden pt-12 text-[13px] print:grid print:grid-cols-2 print:gap-12">
            <div className="border-t border-black pt-1">Technician signature</div>
            <div className="border-t border-black pt-1">Approved by</div>
          </div>
        </div>
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Cost summary</CardTitle>
            </CardHeader>
            <CardContent className="py-3">
              <CostSummary
                c={{
                  labor: w.labor_subtotal,
                  parts: w.parts_subtotal,
                  subtotal: w.subtotal,
                  discount: w.discount_amount,
                  tax: w.tax_amount,
                  total: w.total,
                  discountLabel: pct(w.discount_type, w.discount_value),
                  taxLabel: pct(w.tax_type, w.tax_value),
                }}
              />
            </CardContent>
          </Card>
          <Card className="print:hidden">
            <CardHeader>
              <CardTitle>Timeline</CardTitle>
            </CardHeader>
            <Timeline
              items={comments.items.map(timelineItem)}
              loading={comments.loadState === "loading"}
              error={comments.error}
              onAdd={async (body) => {
                const out = await db.run.add_comment.start({ parent: "work_order", record: id, body }).done;
                return out.ok ? null : (out.error?.message ?? "The comment could not be added");
              }}
            />
          </Card>
        </div>
      </div>
    </div>
  );
});

// ---------- the form ----------

/** Pickers the work order and service entry forms share. */
export function useServicePickers(vehicle: string) {
  const db = useDb();
  const vehicles = useVehicleOptions();
  const contacts = useCollection(db.contacts.where({ is_archived: false }).sort("first_name", "asc")).items;
  const vendors = useCollection(db.vendors.where({ is_service: true, is_archived: false }).sort("name", "asc")).items;
  const tasks = useCollection(db.service_tasks.where({ is_archived: false }).sort("name", "asc")).items;
  const issues = useCollection(db.issues.where({ vehicle: vehicle || "none", status: "open" }).sort("number", "desc")).items;
  const reminders = useCollection(db.service_reminders.where({ vehicle: vehicle || "none", active: true }).sort("next_due_date", "asc")).items;
  return {
    vehicles,
    people: contacts.map((c) => ({ value: c.id, label: c.name ?? c.id })),
    // a technician's rate fills the labour line when this role may read it (office); else typed
    technicians: contacts.filter((c) => c.is_technician).map((c): Technician => ({ value: c.id, label: c.name ?? c.id, rate: c.hourly_labor_rate ?? null })),
    vendors: vendors.map((v) => ({ value: v.id, label: [v.name, v.city].filter(Boolean).join(", ") })),
    tasks: tasks.map((t) => ({ value: t.id, label: t.name ?? t.id })),
    issues: issues.map((i) => ({ value: i.id, label: `#${i.number} ${i.summary ?? ""}` })),
    reminders: reminders.map((r): ReminderPick => ({ id: r.id, task: r.service_task.id ?? "", taskName: r["service_task.name"] ?? "", status: r.status, next: r.next_due_date })),
  };
}

const Editor = observer(({ id, initial, extraIssues = [] }: { id?: string; initial: WorkOrderValues; extraIssues?: { value: string; label: string }[] }) => {
  const db = useDb();
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState(initial.vehicle);
  const p = useServicePickers(vehicle);
  const parts = usePartPicks();
  const stocks = useStockPicks();
  const issues = [...extraIssues.filter((x) => !p.issues.some((i) => i.value === x.value)), ...p.issues];
  return (
    <WorkOrderForm
      parts={parts}
      stocks={stocks}
      initial={initial}
      editing={!!id}
      vehicles={p.vehicles}
      people={p.people}
      technicians={p.technicians}
      vendors={p.vendors}
      tasks={p.tasks}
      issues={issues}
      reminders={p.reminders}
      onVehicle={setVehicle}
      onCancel={() => navigate(id ? `/work-orders/${encodeURIComponent(id)}` : "/work-orders")}
      onSubmit={async (v) => {
        const out = await db.run.save_work_order.start({ ...workOrderArgs(v, fromLocalInput), id }).done;
        if (!out.ok) return out.error?.message ?? "The work order could not be saved";
        const saved = fullId("work_order", (out.value as { work_order?: string } | null)?.work_order ?? id);
        navigate(saved ? `/work-orders/${encodeURIComponent(saved)}` : "/work-orders");
        return null;
      }}
    />
  );
});

const EditWorkOrder = observer(({ id }: { id: string }) => {
  const db = useDb();
  const navigate = useNavigate();
  const rec = useRecord(useMemo(() => db.work_orders.ref(id), [db, id]));
  const lines = useCollection(db.work_order_lines.where({ work_order: id }).sort("position", "asc"));
  const items = useCollection(db.work_order_items.where({ work_order: id }));
  const links = useCollection(db.work_order_issues.where({ work_order: id }));
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This work order can't be opened"} />;
  const w = rec.value;
  if (!w || lines.loadState === "loading" || items.loadState === "loading" || links.loadState === "loading") return <Loading label="Loading work order…" />;
  if (w.is_completed) return <ErrorNote message={`Work order #${w.number} is completed. Change its service entry instead.`} />;
  const str = (n: number | null | undefined) => (n == null ? "" : String(n));
  const initial: WorkOrderValues = {
    vehicle: w.vehicle.id ?? "",
    repair_priority: w.repair_priority ?? "",
    assigned_to: w.assigned_to.id ?? "",
    vendor: w.vendor.id ?? "",
    scheduled_start_at: toLocalInput(w.scheduled_start_at),
    started_at: toLocalInput(w.started_at),
    expected_completion_at: toLocalInput(w.expected_completion_at),
    start_meter: str(w.start_meter),
    invoice_number: w.invoice_number ?? "",
    po_number: w.po_number ?? "",
    description: w.description ?? "",
    discount_type: w.discount_type === "fixed" ? "fixed" : "percent",
    discount_value: str(w.discount_value ?? 0),
    tax_type: w.tax_type === "fixed" ? "fixed" : "percent",
    tax_value: str(w.tax_value ?? 0),
    issues: links.items.map((l) => l.issue.id ?? "").filter(Boolean),
    lines: lines.items.map((l) => ({
      service_task: l.service_task.id ?? "",
      description: l.description ?? "",
      service_reminder: l.service_reminder.id ?? "",
      items: items.items
        .filter((it) => it.line.id === l.id)
        .map((it) => ({
          kind: it.kind === "part" ? ("part" as const) : ("labor" as const),
          contact: it.contact.id ?? "",
          description: it.description ?? "",
          quantity: str(it.quantity),
          unit_cost: str(it.unit_cost),
          part: it.part.id ?? "",
          stock: it.stock.id ?? "",
        })),
    })),
  };
  return (
    <div>
      <PageHeader title={`Edit Work Order #${w.number}`}>
        <HeaderSave form={WORK_ORDER_FORM} label="Save work order" onCancel={() => navigate(`/work-orders/${encodeURIComponent(id)}`)} />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <Editor id={id} initial={initial} extraIssues={links.items.map((l) => ({ value: l.issue.id ?? "", label: `#${l["issue.number"]} ${l["issue.summary"] ?? ""}` }))} />
      </div>
    </div>
  );
});

export function WorkOrderEdit() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  if (id) return <EditWorkOrder id={id} />;
  const start = emptyWorkOrder(params.get("vehicle") ?? "");
  const issue = params.get("issue");
  if (issue) start.issues = [issue];
  const task = params.get("task");
  if (task) start.lines = [{ service_task: task, description: "", service_reminder: params.get("reminder") ?? "", items: [] }];
  return (
    <div>
      <PageHeader title="New Work Order">
        <HeaderSave form={WORK_ORDER_FORM} label="Save work order" onCancel={() => navigate(params.get("vehicle") ? `/vehicles/${encodeURIComponent(params.get("vehicle")!)}` : "/work-orders")} />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <Editor initial={start} />
      </div>
    </div>
  );
}
