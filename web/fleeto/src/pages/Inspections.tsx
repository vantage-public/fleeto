// Inspections (chunk 09): Inspection History, an inspection's page (details, failure timeline,
// answers with photos and signature, comments; prints as a report), Item Failures (Acknowledge,
// Create issue), Schedules (+ Schedule vehicles), Forms (list and builder), and the phone flow:
// Start inspection (vehicle, then form, due ones first) and the inspection itself (one scrolling
// list of item cards, each answer saved as it is given, Submit with every problem shown).
// Writes go through the inspection actions; the server checks every role and whose draft it is.
import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useCollection, useCount, useRecord } from "@vantage-ui/client/react";
import { DataTable, useServerList } from "@/components/DataTable";
import { cn } from "@/lib/utils";
import { ArrowLeft, Check, ClipboardCheck, Copy, Archive, Eye, Plus, Printer, RotateCcw, Send, Trash2, CircleAlert } from "lucide-react";
import { canManage, canResolve, isAdmin, useUser, type User } from "@/auth";
import { ActionMenu, type MenuItems } from "@/components/ui/menu";
import { failureRow, inspectionRow, scheduleRow, timelineItem, useDb } from "@/data";
import { date, dateTime, meter as fmtMeter } from "@/lib/format";
import { fullId } from "@/lib/fuel";
import { answerProblem, everyText, fileUrl, seconds, todayIso, type AnswerState, type ItemDef } from "@/lib/inspection";
import { ConfirmDialog, Empty, ErrorNote, Loading, PageHeader, QuickFilter } from "@/components/fleet";
import {
  AcknowledgeForm,
  AnswersTable,
  FailureTable,
  FormTable,
  InspectionTable,
  ItemCard,
  ItemEditor,
  KindPalette,
  ScheduleStatusChip,
  ScheduleTable,
  type AnswerRow,
  type FailureRow,
  type ItemEdit,
  type ScheduleRow,
} from "@/components/Inspections";
import { Timeline } from "@/components/Timeline";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import type { InspectionAnswers, InspectionForms, Inspections } from "@/vantage.gen";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useVehicleOptions } from "./Fuel";

const msg = (out: { ok: boolean; error?: { message?: string } | null }, fallback: string) => (out.ok ? null : (out.error?.message ?? fallback));

// ---------- history ----------

export const InspectionHistory = observer(() => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "all";
  const vehicle = params.get("vehicle") ?? "";
  const form = params.get("form") ?? "";
  const group = params.get("group") ?? "";
  const since = params.get("since") ?? new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  const driver = user?.role === "driver";
  const where: Record<string, unknown> = { status: "submitted", submitted_at: { gte: `${since}T00:00:00Z` } };
  if (tab === "failed") where.has_failures = true;
  if (vehicle) where.vehicle = vehicle;
  if (form) where.form = form;
  if (group) where["vehicle.group"] = group;
  const list = useServerList(db.inspections.where(where), { column: "submitted_at", direction: "desc" });
  const rows = list.rows.map(inspectionRow);
  const vehicles = useVehicleOptions();
  const forms = useCollection(db.inspection_forms.all.sort("title", "asc")).items;
  const groups = useCollection(db.vehicle_groups.all).items;
  const [deleting, setDeleting] = useState<Inspections | null>(null);
  return (
    <div>
      <PageHeader title={driver ? "My inspections" : "Inspection History"}>
        <Button size="sm" onClick={() => navigate("/inspections/start")}>
          <ClipboardCheck /> Start Inspection
        </Button>
      </PageHeader>
      <Drafts />
      <div className="px-4 md:px-6">
        <Tabs value={tab} onValueChange={(v) => set("tab", v === "all" ? "" : v)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="failed">Submissions with Failed Items</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2 py-3">
          <QuickFilter label="Vehicle" value={vehicle} onChange={(v) => set("vehicle", v)} options={vehicles} />
          {!driver && <QuickFilter label="Group" value={group} onChange={(v) => set("group", v)} options={groups.map((g) => ({ value: g.id, label: g.path ?? g.name ?? g.id }))} />}
          <QuickFilter label="Form" value={form} onChange={(v) => set("form", v)} options={forms.map((f) => ({ value: f.id, label: f.title ?? f.id }))} />
          <label className="flex items-center gap-1 text-[13px] text-muted-foreground">
            Since <input type="date" aria-label="Submitted since" value={since} onChange={(e) => set("since", e.target.value)} className="h-8 rounded-md border border-border bg-card px-2" />
          </label>
        </div>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="inspections" onOpen={(i) => navigate(`/inspections/${encodeURIComponent(i.id)}`)}>
          <InspectionTable
            rows={rows}
            loading={!list.settled}
            error={list.error}
            onOpen={(r) => navigate(`/inspections/${encodeURIComponent(r.id)}`)}
            menu={(r) => inspectionMenu(r, user, () => setDeleting(list.rows.find((m) => m.id === r.id) ?? null))}
            emptyText="No inspections in this period."
          />
        </DataTable>
      </div>
      <DeleteInspection i={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
});

/** Fleetio's row "…" on a submission: View, Print, Delete (admins). */
export function inspectionMenu(r: { id: string }, user: User | null, onDelete: () => void): MenuItems {
  const path = `/inspections/${encodeURIComponent(r.id)}`;
  return [
    { label: "View", icon: Eye, to: path },
    { label: "Print", icon: Printer, to: `${path}?print=1` },
    isAdmin(user) && { label: "Delete", icon: Trash2, danger: true, separator: true, onSelect: onDelete },
  ];
}

/** Asks before deleting a submitted inspection; `onDone` after it went. */
const DeleteInspection = observer(({ i, onClose, onDone }: { i: Inspections | null; onClose: () => void; onDone?: () => void }) => (
  <ConfirmDialog
    open={!!i}
    title={i ? `Delete the ${i["form.title"] ?? "inspection"} of ${dateTime(i.submitted_at)} on ${i["vehicle.name"] ?? "this vehicle"}?` : ""}
    confirmLabel="Delete inspection"
    onClose={onClose}
    onConfirm={async () => {
      if (!i) return null;
      const out = await i.delete_inspection();
      if (!out.ok) return out.error?.message ?? "The inspection could not be deleted";
      onClose();
      onDone?.();
      return null;
    }}
  >
    Its answers, comments and meter reading go. The issues it opened stay.
  </ConfirmDialog>
));

/**
 * The person's unfinished inspections, above the history, loaded as they scroll like any list.
 * The box stays mounted (hidden while there are none), and the keys stay with the history below
 * until the person clicks in here.
 */
const Drafts = observer(() => {
  const db = useDb();
  const navigate = useNavigate();
  const list = useServerList(db.inspections.where({ status: "draft" }), { column: "started_at", direction: "desc" });
  const rows = list.rows.map(inspectionRow);
  return (
    <div className={cn("mx-4 mb-3 rounded-lg border border-amber-200 bg-amber-50 text-[13px] md:mx-6", list.total === 0 && "hidden")}>
      <div className="px-3 pt-3 pb-1 font-medium">Your unfinished inspections</div>
      <DataTable list={list} noun="unfinished inspections" secondary footer={list.total > 10} onOpen={(d) => navigate(`/inspections/${encodeURIComponent(d.id)}/run`)}>
        <ul className="pb-2">
          {rows.map((d) => (
            <li key={d.id} className="px-3 py-0.5">
              <Link to={`/inspections/${encodeURIComponent(d.id)}/run`} className="block text-brand hover:underline">
                {d.vehicleName} · {d.form} · started {dateTime(d.startedAt)}
              </Link>
            </li>
          ))}
        </ul>
      </DataTable>
    </div>
  );
});

/** The vehicle profile's Inspections tab: its schedules, then its history. */
export const VehicleInspections = observer(({ vehicle }: { vehicle: string }) => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState<Inspections | null>(null);
  const sch = useCollection(db.inspection_schedules.where({ vehicle, active: true }));
  const list = useServerList(db.inspections.where({ vehicle, status: "submitted" }), { column: "submitted_at", direction: "desc" });
  return (
    <div className="grid gap-2">
      {sch.items.length > 0 && (
        <ScheduleTable rows={sch.items.map(scheduleRow)} showVehicle={false} menu={scheduleMenu} />
      )}
      <DataTable list={list} noun="inspections">
        <InspectionTable
          rows={list.rows.map(inspectionRow)}
          showVehicle={false}
          loading={!list.settled}
          error={list.error}
          onOpen={(r) => navigate(`/inspections/${encodeURIComponent(r.id)}`)}
          menu={(r) => inspectionMenu(r, user, () => setDeleting(list.rows.find((m) => m.id === r.id) ?? null))}
          emptyText="No inspections of this vehicle yet."
        />
      </DataTable>
      <DeleteInspection i={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
});

/** Fleetio's row "…" on a schedule: Start Inspection (Skip, Update Schedule Manually and the rest aren't in Fleeto). */
export function scheduleMenu(r: ScheduleRow): MenuItems {
  return [{ label: "Start Inspection", icon: ClipboardCheck, to: `/inspections/start?vehicle=${encodeURIComponent(r.vehicleId ?? "")}&form=${encodeURIComponent(r.formId ?? "")}` }];
}

export const FailureBadge = observer(({ vehicle }: { vehicle: string }) => {
  const db = useDb();
  const n = useCount(db.inspection_answers.where({ vehicle, failure_status: "needs_action" })).count ?? 0;
  return n > 0 ? <Badge tone="danger" className="ml-1.5">{n}</Badge> : null;
});

// ---------- one inspection ----------

function answerRow(a: InspectionAnswers): AnswerRow {
  return {
    id: a.id,
    label: a.label,
    kind: a.kind,
    result: a.result,
    text: a.value_text,
    number: a.value_number,
    dateValue: a.value_date,
    remark: a.remark,
    hasFile: a.has_file === true,
    fileUrl: a.has_file ? fileUrl(a.id, a.updated_at) : null,
    issueId: a.issue.id ?? null,
    issueNumber: a.issue_number,
    status: a.failure_status,
  };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 border-b border-border py-1.5 last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children ?? "—"}</dd>
    </div>
  );
}

export const InspectionPage = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const rec = useRecord(useMemo(() => db.inspections.ref(id), [db, id]));
  const answers = useCollection(db.inspection_answers.where({ inspection: id }).sort("position", "asc"));
  const comments = useCollection(db.comments.where({ inspection: id }).sort("created_at", "desc"));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const i = rec.value;
  // the row menu's "Print" opens the page and prints it once the answers are in
  const printNow = params.get("print") === "1" && !!i && answers.loadState !== "loading";
  useEffect(() => {
    if (!printNow) return;
    const t = setTimeout(() => {
      window.print();
      navigate(`/inspections/${encodeURIComponent(id)}`, { replace: true });
    }, 300);
    return () => clearTimeout(t);
  }, [printNow, id, navigate]);
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This inspection can't be opened"} />;
  if (rec.status === "missing") return <ErrorNote message="This inspection doesn't exist (any more), or isn't yours to see." />;
  if (!i) return <Loading label="Loading inspection…" />;
  if (i.status === "draft") return <Navigate to={`/inspections/${encodeURIComponent(id)}/run`} replace />;
  const rows = answers.items.map(answerRow);
  const failed = rows.filter((a) => a.result === "fail");
  const done = params.get("submitted")?.split(",");
  const unit = "km";
  return (
    <div className="p-4 md:p-6">
      <Link to="/inspections" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground print:hidden">
        <ArrowLeft className="size-3.5" /> Inspection History
      </Link>
      {done && (
        <p role="status" className="mb-3 rounded-md bg-emerald-50 p-2 text-[13px] text-emerald-800 print:hidden">
          Inspection submitted{Number(done[0]) > 0 ? `: ${done[0]} failed item${done[0] === "1" ? "" : "s"}, ${done[1]} issue${done[1] === "1" ? "" : "s"} opened` : ", everything passed"}.
        </p>
      )}
      <DeleteInspection i={confirmDelete ? i : null} onClose={() => setConfirmDelete(false)} onDone={() => navigate("/inspections")} />
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">
            {i["vehicle.name"]} · {i["form.title"]}
          </h1>
          <div className="text-muted-foreground">
            Submitted {dateTime(i.submitted_at)} by {i.inspector_name || "—"}
          </div>
        </div>
        {/* Fleetio: a Print link, then "…" with Delete */}
        <div className="flex items-center gap-2 print:hidden">
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer /> Print
          </Button>
          <ActionMenu label="More actions for this inspection" items={[isAdmin(user) && { label: "Delete", icon: Trash2, danger: true, onSelect: () => setConfirmDelete(true) }]} />
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Inspection items</CardTitle>
            </CardHeader>
            <AnswersTable rows={rows} unit={unit} loading={answers.loadState === "loading"} />
          </Card>
          <Card className="print:hidden">
            <CardHeader>
              <CardTitle>Comments</CardTitle>
            </CardHeader>
            <Timeline
              items={comments.items.map(timelineItem)}
              loading={comments.loadState === "loading"}
              error={comments.error}
              onAdd={async (body) => msg(await db.run.add_comment.start({ parent: "inspection", record: id, body }).done, "The comment could not be added")}
            />
          </Card>
          <AttachmentsPanel subject="inspection" id={id} />
        </div>
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Inspection details</CardTitle>
            </CardHeader>
            <CardContent className="py-2">
              <dl>
                <Field label="Vehicle">
                  <Link className="text-brand hover:underline" to={`/vehicles/${encodeURIComponent(i.vehicle.id ?? "")}`}>
                    {i["vehicle.name"]}
                  </Link>
                </Field>
                <Field label="Inspection form">{i["form.title"]}</Field>
                <Field label="Started">{dateTime(i.started_at)}</Field>
                <Field label="Submitted">{dateTime(i.submitted_at)}</Field>
                <Field label="Duration">{seconds(i.duration_s)}</Field>
                <Field label="Submitted by">{i.inspector_name || null}</Field>
                <Field label="Meter">{i.meter != null ? fmtMeter(i.meter, unit) : null}</Field>
                <Field label="Location">{i.latitude != null && i.longitude != null ? `${i.latitude.toFixed(5)}, ${i.longitude.toFixed(5)}` : "Not shared"}</Field>
              </dl>
              {i.source === "fleetio" && <p className="pt-2 text-xs text-muted-foreground">Imported from Fleetio (submission {i.fleetio_id}).</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Item failure timeline</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 py-3 text-[13px]">
              <div>
                <span className="font-medium">{i.inspector_name || "Someone"}</span> submitted this inspection — {failed.length === 0 ? "no failed items" : `${failed.length} failed item${failed.length === 1 ? "" : "s"}`}
              </div>
              {failed.map((a) => (
                <div key={a.id} className="border-l-2 border-red-300 pl-2">
                  failed <span className="font-medium">{a.label}</span>
                  {a.remark && <span className="text-muted-foreground"> — {a.remark}</span>}
                  <div>
                    {a.issueId ? (
                      <Link className="text-brand hover:underline" to={`/issues/${encodeURIComponent(a.issueId)}`}>
                        Issue #{a.issueNumber} opened
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">{a.status === "acknowledged" ? "Acknowledged" : "No issue opened"}</span>
                    )}
                  </div>
                </div>
              ))}
              {failed.some((a) => a.status === "needs_action") && canResolve(user) && (
                <Link to="/inspections/failures?tab=needs_action" className="text-brand hover:underline print:hidden">
                  Act on the failures that need action
                </Link>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
});

// ---------- item failures ----------

export const FailureList = observer(() => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "all";
  const where: Record<string, unknown> = { result: "fail", inspection_status: "submitted" };
  if (tab !== "all") where.failure_status = tab;
  const list = useServerList(db.inspection_answers.where(where), { column: "submitted_at", direction: "desc" });
  const models = list.rows;
  const [ack, setAck] = useState<FailureRow | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const model = (r: FailureRow) => models.find((m) => m.id === r.id);
  const may = canResolve(user);
  return (
    <div>
      <PageHeader title="Inspection Item Failures">
        <Button size="sm" onClick={() => navigate("/inspections/start")}>
          <ClipboardCheck /> Start Inspection
        </Button>
      </PageHeader>
      <div className="px-4 md:px-6">
        <Tabs value={tab} onValueChange={(v) => setParams(v === "all" ? {} : { tab: v }, { replace: true })}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="needs_action">Needs Action</TabsTrigger>
            <TabsTrigger value="open_issue">Open Issue</TabsTrigger>
            <TabsTrigger value="acknowledged">Acknowledged</TabsTrigger>
            <TabsTrigger value="resolved">Resolved</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {problem && <ErrorNote message={problem} />}
      <div className="mt-3 border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="failed items">
        <FailureTable
          rows={models.map(failureRow)}
          loading={!list.settled}
          error={list.error}
          onOpen={(r) => r.inspectionId && navigate(`/inspections/${encodeURIComponent(r.inspectionId)}`)}
          menu={(r) => [
            !!r.inspectionId && { label: "View Inspection", icon: Eye, to: `/inspections/${encodeURIComponent(r.inspectionId)}` },
            !!r.issueId && { label: `View Issue #${r.issueNumber ?? ""}`, icon: CircleAlert, to: `/issues/${encodeURIComponent(r.issueId)}` },
            may && r.status === "needs_action" && { label: "Acknowledge", icon: Check, separator: true, onSelect: () => setAck(r) },
            may &&
              r.status === "needs_action" && {
                label: "Create Issue",
                icon: Plus,
                onSelect: async () => {
                  setProblem(null);
                  // a run: its outcome carries the action's own answer ({ issue })
                  const out = await model(r)?.$run.create_issue_from_failure.start({}).done;
                  if (out && !out.ok) setProblem(out.error?.message ?? "The issue could not be created");
                  else if (out?.ok) {
                    const v = out.value as unknown as { issue?: string } | null;
                    if (v?.issue) navigate(`/issues/${encodeURIComponent(fullId("issue", v.issue))}`);
                  }
                },
              },
          ]}
          emptyText={tab === "needs_action" ? "No failed item needs action." : "No failed items here."}
        />
        </DataTable>
      </div>
      <Dialog open={!!ack} onOpenChange={(o) => !o && setAck(null)}>
        <DialogContent title="Acknowledge Failure">
          {ack && (
            <AcknowledgeForm
              item={ack.item}
              onCancel={() => setAck(null)}
              onSubmit={async (note) => {
                const out = await model(ack)?.acknowledge_failure({ note: note || undefined });
                if (!out) return "This failure isn't loaded any more";
                if (!out.ok) return out.error?.message ?? "The failure could not be acknowledged";
                setAck(null);
                return null;
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
});

// ---------- schedules ----------

export const ScheduleList = observer(() => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "all";
  const form = params.get("form") ?? "";
  const where: Record<string, unknown> = {};
  if (tab === "inactive") where.active = false;
  else if (tab !== "all") where.status = tab;
  if (form) where.form = form;
  const list = useServerList(db.inspection_schedules.where(where), { column: "next_due_date", direction: "asc" });
  const forms = useCollection(db.inspection_forms.all.sort("title", "asc")).items;
  const [open, setOpen] = useState(false);
  return (
    <div>
      <PageHeader title="Inspection Schedules">
        {canManage(user) && (
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            <Plus /> Schedule vehicles
          </Button>
        )}
        <Button size="sm" onClick={() => navigate("/inspections/start")}>
          <ClipboardCheck /> Start Inspection
        </Button>
      </PageHeader>
      <div className="px-4 md:px-6">
        <Tabs value={tab} onValueChange={(v) => setParams(v === "all" ? {} : { tab: v }, { replace: true })}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="due_soon">Due Soon</TabsTrigger>
            <TabsTrigger value="overdue">Overdue</TabsTrigger>
            <TabsTrigger value="inactive">Inactive</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2 py-3">
          <QuickFilter label="Form" value={form} onChange={(v) => setParams(v ? { tab, form: v } : { tab }, { replace: true })} options={forms.map((f) => ({ value: f.id, label: f.title ?? f.id }))} />
        </div>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="schedules">
          <ScheduleTable
            rows={list.rows.map(scheduleRow)}
            loading={!list.settled}
            error={list.error}
            menu={scheduleMenu}
            emptyText={tab === "overdue" ? "No inspection is overdue." : "No inspection schedules here."}
          />
        </DataTable>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Schedule vehicles">
          <ScheduleVehiclesForm onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
});

/** Schedule a form on many vehicles: all, by type, by group, or picked. */
export const ScheduleVehiclesForm = observer(({ formId, onDone }: { formId?: string; onDone: () => void }) => {
  const db = useDb();
  const forms = useCollection(db.inspection_forms.all.sort("title", "asc")).items.filter((f) => !f.archived_at);
  const vehicles = useCollection(db.vehicles.where({ is_archived: false }).sort("name", "asc")).items;
  const types = useCollection(db.vehicle_types.all).items;
  const groups = useCollection(db.vehicle_groups.all).items;
  const existing = useCollection(db.inspection_schedules.all).items;
  const [form, setForm] = useState(formId ?? "");
  const [chosen, setChosen] = useState<string[]>([]);
  const [every, setEvery] = useState("1");
  const [unit, setUnit] = useState("days");
  const [starts, setStarts] = useState(todayIso());
  const [error, setError] = useState<string | null>(null);
  const have = existing.filter((s) => s.form.id === form).map((s) => s.vehicle.id);
  const pick = (ids: string[]) => setChosen([...new Set(ids)]);
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const out = await db.run.schedule_inspections.start({ form, vehicles: chosen, every: Number(every), unit, starts_on: starts }).done;
        if (!out.ok) return setError(out.error?.message ?? "The schedules could not be saved");
        onDone();
      }}
    >
      <div className="grid gap-1">
        <Label htmlFor="sv-form">Inspection form *</Label>
        <select id="sv-form" value={form} disabled={!!formId} onChange={(e) => setForm(e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
          <option value="">Pick…</option>
          {forms.map((f) => (
            <option key={f.id} value={f.id}>
              {f.title}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        Vehicles:
        <Button type="button" size="sm" variant="outline" onClick={() => pick(vehicles.map((v) => v.id))}>
          All vehicles
        </Button>
        <select aria-label="By type" className="h-7 rounded-md border border-border bg-card px-1 text-xs" value="" onChange={(e) => pick([...chosen, ...vehicles.filter((v) => v.vehicle_type.id === e.target.value).map((v) => v.id)])}>
          <option value="">By type…</option>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <select aria-label="By group" className="h-7 rounded-md border border-border bg-card px-1 text-xs" value="" onChange={(e) => pick([...chosen, ...vehicles.filter((v) => v.group.id === e.target.value).map((v) => v.id)])}>
          <option value="">By group…</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.path ?? g.name}
            </option>
          ))}
        </select>
        <Button type="button" size="sm" variant="ghost" onClick={() => setChosen([])}>
          Clear
        </Button>
      </div>
      <div className="grid max-h-48 gap-1 overflow-y-auto rounded-md border border-border p-2 sm:grid-cols-3">
        {vehicles.map((v) => (
          <label key={v.id} className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={chosen.includes(v.id)} onChange={() => setChosen(chosen.includes(v.id) ? chosen.filter((x) => x !== v.id) : [...chosen, v.id])} />
            {v.name}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="grid gap-1">
          <Label htmlFor="sv-every">Every</Label>
          <Input id="sv-every" className="w-16" inputMode="numeric" value={every} onChange={(e) => setEvery(e.target.value)} />
        </div>
        <select aria-label="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
          <option value="days">day(s)</option>
          <option value="weeks">week(s)</option>
          <option value="months">month(s)</option>
          <option value="years">year(s)</option>
        </select>
        <div className="grid gap-1">
          <Label htmlFor="sv-start">Starts on</Label>
          <Input id="sv-start" type="date" value={starts} onChange={(e) => setStarts(e.target.value)} />
        </div>
      </div>
      <p className="text-[13px] text-muted-foreground">
        {chosen.length} vehicles: {chosen.filter((c) => !have.includes(c)).length} new, {chosen.filter((c) => have.includes(c)).length} change · {everyText(Number(every) || 1, unit)}
      </p>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={!form || chosen.length === 0}>
          Save schedules
        </Button>
      </div>
    </form>
  );
});

// ---------- forms ----------

function appliesTo(f: InspectionForms) {
  const parts = [f["vehicle_type.name"], f["group.name"]].filter(Boolean);
  return parts.length ? parts.join(" · ") : "All vehicles";
}

/**
 * Fleetio's "…" on an inspection form, in its order, kept to what Fleeto has: Start Inspection,
 * Make a Copy, Archive (or Restore). Print, Share Submission Link and View History aren't built.
 */
function formMenu(f: InspectionForms, may: boolean, navigate: (to: string) => void, setProblem: (p: string | null) => void): MenuItems {
  return [
    !f.archived_at && { label: "Start Inspection", icon: ClipboardCheck, to: `/inspections/start?form=${encodeURIComponent(f.id)}` },
    may && {
      label: "Make a Copy",
      icon: Copy,
      onSelect: async () => {
        const out = await f.$run.copy_inspection_form.start({}).done;
        if (!out.ok) return setProblem(out.error?.message ?? "The form could not be copied");
        navigate(`/inspection-forms/${encodeURIComponent(fullId("inspection_form", (out.value as unknown as { form?: string } | null)?.form))}`);
      },
    },
    may &&
      (f.archived_at
        ? { label: "Restore", icon: RotateCcw, separator: true, onSelect: async () => setProblem(msg(await f.restore_inspection_form(), "The form could not be restored")) }
        : { label: "Archive", icon: Archive, separator: true, onSelect: async () => setProblem(msg(await f.archive_inspection_form(), "The form could not be archived")) }),
  ];
}

export const FormList = observer(() => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [tab, setTab] = useState("active");
  const list = useServerList(db.inspection_forms.where({ is_archived: tab === "archived" }), { column: "title", direction: "asc" });
  const rows = list.rows;
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div>
      <PageHeader title="Inspection Forms">
        <Button size="sm" variant="outline" onClick={() => navigate("/inspections/start")}>
          <ClipboardCheck /> Start Inspection
        </Button>
        {canManage(user) && (
          <Button
            size="sm"
            onClick={async () => {
              const out = await db.run.save_inspection_form.start({ title: `New form ${new Date().toLocaleDateString("en-GB")}` }).done;
              if (out.ok) navigate(`/inspection-forms/${encodeURIComponent(fullId("inspection_form", (out.value as { form?: string } | null)?.form))}`);
            }}
          >
            <Plus /> Add Inspection Form
          </Button>
        )}
      </PageHeader>
      {problem && <ErrorNote message={problem} />}
      <div className="px-4 pb-3 md:px-6">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="forms">
        <FormTable
          rows={rows.map((f) => ({
            id: f.id,
            title: f.title,
            description: f.description,
            color: f.color,
            items: f.item_count,
            submissions: f.submission_count,
            schedules: f.schedule_count,
            appliesTo: appliesTo(f),
            archived: !!f.archived_at,
          }))}
          loading={!list.settled}
          error={list.error}
          onOpen={(r) => navigate(`/inspection-forms/${encodeURIComponent(r.id)}`)}
          menu={(r) => {
            const f = rows.find((x) => x.id === r.id);
            return f ? [{ label: "View", icon: Eye, to: `/inspection-forms/${encodeURIComponent(f.id)}` }, ...formMenu(f, canManage(user), navigate, setProblem)] : [];
          }}
          emptyText={tab === "archived" ? "No archived forms." : "Easily customise forms, and schedule recurring inspections."}
        />
        </DataTable>
      </div>
    </div>
  );
});

export const FormBuilder = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const rec = useRecord(useMemo(() => db.inspection_forms.ref(id), [db, id]));
  const items = useCollection(db.inspection_items.where({ form: id }).sort("position", "asc"));
  const types = useCollection(db.vehicle_types.all).items;
  const groups = useCollection(db.vehicle_groups.all).items;
  const schedules = useCollection(db.inspection_schedules.where({ form: id })).items;
  const [problem, setProblem] = useState<string | null>(null);
  const [tab, setTab] = useState("items");
  const [scheduling, setScheduling] = useState(false);
  const [showOff, setShowOff] = useState(false);
  const f = rec.value;
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This form can't be opened"} />;
  if (!f) return <Loading label="Loading form…" />;
  const may = canManage(user);
  const all = items.items;
  const active = all.filter((x) => x.active !== false);
  const off = all.filter((x) => x.active === false);
  const save = async (args: Record<string, unknown>) => {
    setProblem(null);
    const out = await db.run.save_inspection_form.start({ id, ...args }).done;
    if (!out.ok) setProblem(out.error?.message ?? "The form could not be saved");
  };
  const edit = (x: (typeof all)[number]): ItemEdit => ({
    id: x.id,
    position: x.position,
    active: x.active !== false,
    kind: x.kind ?? "text",
    label: x.label ?? "",
    required: x.required,
    short_description: x.short_description,
    instructions: x.instructions,
    pass_label: x.pass_label,
    fail_label: x.fail_label,
    allow_na: x.allow_na,
    min: x.min,
    max: x.max,
    unit: x.unit,
    choices: x.choices,
    fail_choices: x.fail_choices,
    remark_on_fail: x.remark_on_fail,
    remark_on_pass: x.remark_on_pass,
  });
  const card = (x: (typeof all)[number], k: number, list: typeof all) => (
    <ItemEditor
      key={x.id}
      item={edit(x)}
      first={k === 0}
      last={k === list.length - 1}
      onSave={async (patch) => {
        // the action takes "" for an emptied text; an emptied number is left as it was
        const args: Record<string, unknown> = { id: x.id };
        for (const [k, val] of Object.entries(patch)) args[k] = val === null ? (["min", "max"].includes(k) ? undefined : "") : val;
        return msg(await db.run.save_inspection_item.start(args as never).done, "The item could not be saved");
      }}
      onMove={may ? (dir) => void x.move_inspection_item({ direction: dir }) : undefined}
      onRemove={may ? () => void x.delete_inspection_item() : undefined}
    />
  );
  return (
    <div className="p-4 md:p-6">
      <Link to="/inspection-forms" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Inspection Forms
      </Link>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-xl font-semibold">
          {f.title} {f.archived_at && <Badge>Archived</Badge>}
        </h1>
        <ActionMenu label={`More actions for ${f.title ?? "this form"}`} items={formMenu(f, may, navigate, setProblem)} />
      </div>
      {problem && <ErrorNote message={problem} />}
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Settings</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1">
            <Label htmlFor="ff-title">Title *</Label>
            <Input id="ff-title" disabled={!may} defaultValue={f.title ?? ""} onBlur={(e) => e.target.value !== f.title && void save({ title: e.target.value })} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="ff-desc">Description</Label>
            <Input id="ff-desc" disabled={!may} defaultValue={f.description ?? ""} onBlur={(e) => e.target.value !== (f.description ?? "") && void save({ description: e.target.value })} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="ff-type">Only for vehicle type</Label>
            <select id="ff-type" disabled={!may} value={f.vehicle_type.id ?? ""} onChange={(e) => void save({ vehicle_type: e.target.value })} className="h-9 rounded-md border border-border bg-card px-2">
              <option value="">All vehicle types</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="ff-group">Only for group</Label>
            <select id="ff-group" disabled={!may} value={f.group.id ?? ""} onChange={(e) => void save({ group: e.target.value })} className="h-9 rounded-md border border-border bg-card px-2">
              <option value="">All groups</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.path ?? g.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="ff-color">Colour</Label>
            <select id="ff-color" disabled={!may} value={f.color ?? ""} onChange={(e) => void save({ color: e.target.value })} className="h-9 rounded-md border border-border bg-card px-2">
              <option value="">—</option>
              {["blue", "green", "orange", "red", "purple", "teal", "grey"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 self-end pb-2 text-[13px]">
            <input type="checkbox" disabled={!may} checked={f.creates_issues !== false} onChange={(e) => void save({ creates_issues: e.target.checked })} /> Create an issue for each failed item
          </label>
        </CardContent>
      </Card>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="items">Inspection Items ({active.length})</TabsTrigger>
          <TabsTrigger value="schedules">Vehicles &amp; Schedules ({schedules.length})</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === "items" ? (
        <div className="mt-4 grid gap-2">
          {may && <KindPalette onAdd={async (kind) => setProblem(msg(await db.run.save_inspection_item.start({ form: id, kind, label: kind === "meter" ? "Odometer" : kind === "signature" ? "Driver signature" : "New item" }).done, "The item could not be added"))} />}
          {items.loadState === "loading" && all.length === 0 ? <Loading /> : active.length === 0 ? <Empty>No items yet. Add the first one above.</Empty> : active.map((x, k) => card(x, k, active))}
          {off.length > 0 && (
            <div className="mt-2">
              <button type="button" className="text-[13px] text-muted-foreground hover:text-foreground" onClick={() => setShowOff(!showOff)}>
                Switched off ({off.length}) {showOff ? "▴" : "▾"}
              </button>
              {showOff && <div className="mt-2 grid gap-2">{off.map((x, k) => card(x, k, off))}</div>}
            </div>
          )}
        </div>
      ) : (
        <Card className="mt-4">
          <div className="flex justify-end p-2">
            {may && (
              <Button size="sm" onClick={() => setScheduling(true)}>
                <Plus /> Schedule vehicles
              </Button>
            )}
          </div>
          <ScheduleTable rows={schedules.map(scheduleRow)} emptyText="No vehicle has a schedule for this form; it can still be used as needed." />
        </Card>
      )}
      <Dialog open={scheduling} onOpenChange={setScheduling}>
        <DialogContent title={`Schedule ${f.title}`}>
          <ScheduleVehiclesForm formId={id} onDone={() => setScheduling(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
});

// ---------- the phone: start ----------

export const StartInspection = observer(() => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const vehicles = useVehicleOptions();
  const vehicle = params.get("vehicle") ?? vehicles.find((v) => v.label.endsWith("(mine)"))?.value ?? "";
  const formParam = params.get("form") ?? "";
  const forms = useCollection(db.inspection_forms.all.sort("title", "asc")).items.filter((f) => !f.archived_at);
  const vrec = useRecord(useMemo(() => db.vehicles.ref(vehicle || "none"), [db, vehicle]));
  const sch = useCollection(db.inspection_schedules.where({ vehicle: vehicle || "none", active: true })).items;
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const start = async (form: string) => {
    setBusy(true);
    setProblem(null);
    const out = await db.run.start_inspection.start({ vehicle, form }).done;
    setBusy(false);
    if (!out.ok) return setProblem(out.error?.message ?? "The inspection could not be started");
    const r = out.value as { inspection?: string } | null;
    navigate(`/inspections/${encodeURIComponent(fullId("inspection", r?.inspection))}/run`, { replace: true });
  };
  useEffect(() => {
    if (vehicle && formParam) void start(formParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicle, formParam]);
  const v = vrec.value;
  const fits = forms.filter((f) => !v || ((!f.vehicle_type.id || f.vehicle_type.id === v.vehicle_type.id) && (!f.group.id || f.group.id === v.group.id || (v["group.path"] ?? "").startsWith(`${f["group.name"]} /`))));
  const due = (fid: string) => sch.find((s) => s.form.id === fid);
  fits.sort((a, b) => (due(b.id)?.days_left != null ? 1 : 0) - (due(a.id)?.days_left != null ? 1 : 0) || (due(a.id)?.days_left ?? 99) - (due(b.id)?.days_left ?? 99));
  return (
    <div className="mx-auto max-w-lg p-4">
      <h1 className="mb-3 text-xl font-semibold">Start Inspection</h1>
      <Label htmlFor="si-vehicle">Vehicle</Label>
      {formParam && !vehicle && (
        <p className="mb-2 text-[13px] text-muted-foreground">Form: {forms.find((f) => f.id === formParam)?.title ?? "…"}. Pick the vehicle to start.</p>
      )}
      <select id="si-vehicle" value={vehicle} onChange={(e) => setParams(formParam ? { vehicle: e.target.value, form: formParam } : { vehicle: e.target.value }, { replace: true })} className="mb-4 h-12 w-full rounded-lg border border-border bg-card px-3 text-[15px]">
        <option value="">Pick a vehicle…</option>
        {vehicles.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {problem && <ErrorNote message={problem} />}
      {vehicle && (
        <div className="grid gap-2">
          <div className="text-[13px] text-muted-foreground">
            {v ? `${v.name} · ${fmtMeter(v.current_meter, v.meter_unit)}` : "Loading…"} · pick a form
          </div>
          {fits.length === 0 && <Empty>No inspection form is used for this vehicle.</Empty>}
          {fits.map((f) => {
            const s = due(f.id);
            return (
              <button key={f.id} type="button" disabled={busy} onClick={() => void start(f.id)} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card p-4 text-left hover:bg-muted disabled:opacity-60">
                <span>
                  <span className="block text-[15px] font-semibold">{f.title}</span>
                  <span className="text-xs text-muted-foreground">{f.item_count ?? 0} items{f.description ? ` · ${f.description}` : ""}</span>
                </span>
                {s && <ScheduleStatusChip status={s.status} daysLeft={s.days_left} />}
              </button>
            );
          })}
        </div>
      )}
      {user?.role === "driver" && !vehicle && <p className="text-[13px] text-muted-foreground">Your assigned vehicles are marked “(mine)”.</p>}
    </div>
  );
});

/** Driver home: "Start inspection" and the inspections due today on my vehicles. */
export const DueInspections = observer(({ vehicles, start = true }: { vehicles: string[]; /** false on Home, whose tile already starts one */ start?: boolean }) => {
  const db = useDb();
  const navigate = useNavigate();
  // The server picks the due schedules of these vehicles; nothing is filtered here.
  const sch = useCollection(
    db.inspection_schedules.where({ active: true, status: ["due_soon", "overdue"], vehicle: vehicles.length ? vehicles : ["-"] }).sort("next_due_date", "asc"),
  ).items;
  return (
    <div className="mx-4 mb-4 grid gap-2 md:mx-6">
      {start && (
        <Button size="lg" className="h-12 text-[15px]" onClick={() => navigate("/inspections/start")}>
          <ClipboardCheck /> Start inspection
        </Button>
      )}
      {sch.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => navigate(`/inspections/start?vehicle=${encodeURIComponent(s.vehicle.id ?? "")}&form=${encodeURIComponent(s.form.id ?? "")}`)}
          className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-left"
        >
          <span>
            <span className="block font-medium">{s["form.title"]}</span>
            <span className="text-xs text-muted-foreground">{s["vehicle.name"]}</span>
          </span>
          <ScheduleStatusChip status={s.status} daysLeft={s.days_left} />
        </button>
      ))}
    </div>
  );
});

// ---------- the phone: the inspection ----------

async function shrink(file: File): Promise<Blob> {
  if (file.size < 1_500_000 || !file.type.startsWith("image/") || file.type === "image/heic") return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise<Blob>((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", 0.8));
  } catch {
    return file;
  }
}

function position(): Promise<{ latitude?: number; longitude?: number }> {
  return new Promise((res) => {
    if (!navigator.geolocation) return res({});
    navigator.geolocation.getCurrentPosition(
      (p) => res({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
      () => res({}),
      { timeout: 4000, maximumAge: 300000 },
    );
  });
}

function stateOf(a: InspectionAnswers): AnswerState {
  return { result: a.result, value_text: a.value_text, value_number: a.value_number, value_date: a.value_date, remark: a.remark, has_file: a.has_file === true };
}

export const InspectionRun = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const navigate = useNavigate();
  const rec = useRecord(useMemo(() => db.inspections.ref(id), [db, id]));
  const answers = useCollection(db.inspection_answers.where({ inspection: id }).sort("position", "asc"));
  const i = rec.value;
  const formId = i?.form.id ?? "none";
  const items = useCollection(db.inspection_items.where({ form: formId }));
  const vrec = useRecord(useMemo(() => db.vehicles.ref(i?.vehicle.id ?? "none"), [db, i?.vehicle.id]));
  const openIssues = useCollection(db.issues.where({ vehicle: i?.vehicle.id ?? "none", status: "open" }).sort("number", "desc")).items;
  const [saving, setSaving] = useState<Record<string, "saving" | "saved">>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showIssues, setShowIssues] = useState(false);
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This inspection can't be opened"} />;
  if (rec.status === "missing") return <ErrorNote message="This inspection was discarded, or isn't yours." />;
  if (!i) return <Loading label="Loading inspection…" />;
  if (i.status === "submitted") return <Navigate to={`/inspections/${encodeURIComponent(id)}`} replace />;
  const v = vrec.value;
  const def = (a: InspectionAnswers): ItemDef => {
    const it = items.items.find((x) => x.id === a.item.id);
    return {
      kind: a.kind ?? it?.kind ?? "text",
      label: a.label ?? it?.label ?? "",
      required: it?.required,
      pass_label: it?.pass_label,
      fail_label: it?.fail_label,
      allow_na: it?.allow_na,
      min: it?.min,
      max: it?.max,
      unit: it?.unit,
      choices: it?.choices,
      fail_choices: it?.fail_choices,
      remark_on_fail: it?.remark_on_fail,
      remark_on_pass: it?.remark_on_pass,
      short_description: it?.short_description,
      instructions: it?.instructions,
    };
  };
  const list = answers.items;
  const answered = list.filter((a) => a.result != null || a.value_text || a.value_number != null || a.has_file).length;
  const saveAnswer = async (a: InspectionAnswers, args: Record<string, unknown>) => {
    setSaving((s) => ({ ...s, [a.id]: "saving" }));
    setProblems((p) => ({ ...p, [a.id]: "" }));
    const out = await db.run.save_answer.start({ answer: a.id, ...args } as never).done;
    if (!out.ok) {
      setProblems((p) => ({ ...p, [a.id]: out.error?.message ?? "Not saved; try again" }));
      setSaving((s) => ({ ...s, [a.id]: undefined as never }));
      return;
    }
    setSaving((s) => ({ ...s, [a.id]: "saved" }));
  };
  const upload = async (a: InspectionAnswers, blob: Blob, type: string) => {
    setSaving((s) => ({ ...s, [a.id]: "saving" }));
    setNotes((n) => ({ ...n, [a.id]: "" }));
    const started = await a.$run.start_answer_upload.start({ content_type: type, size: blob.size }).done;
    if (!started.ok) {
      setSaving((s) => ({ ...s, [a.id]: undefined as never }));
      setNotes((n) => ({ ...n, [a.id]: `The ${a.kind === "signature" ? "drawn signature" : "photo"} wasn't stored: ${started.error?.message ?? "uploads are unavailable"}.${a.kind === "signature" ? " Your typed name signs the inspection." : ""}` }));
      return;
    }
    const put = started.value as unknown as { url: string; headers: Record<string, string> };
    const u = new URL(put.url);
    const res = await fetch(u.pathname + u.search, { method: "PUT", headers: put.headers, body: blob });
    if (!res.ok) {
      setSaving((s) => ({ ...s, [a.id]: undefined as never }));
      return setNotes((n) => ({ ...n, [a.id]: `The upload failed (${res.status}); try again.` }));
    }
    const done = await a.confirm_answer_upload();
    setSaving((s) => ({ ...s, [a.id]: done.ok ? "saved" : (undefined as never) }));
    if (!done.ok) setNotes((n) => ({ ...n, [a.id]: done.error?.message ?? "The upload wasn't confirmed" }));
  };
  const submit = async () => {
    setError(null);
    const found: Record<string, string> = {};
    for (const a of list) {
      const p = answerProblem(def(a), stateOf(a));
      if (p) found[a.id] = p;
    }
    setProblems(found);
    const first = list.findIndex((a) => found[a.id]);
    if (first >= 0) {
      document.getElementById(`item-${first}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setSubmitting(true);
    const where = await position();
    const out = await i.$run.submit_inspection.start(where).done;
    setSubmitting(false);
    if (!out.ok) return setError(out.error?.message ?? "The inspection could not be submitted");
    const r = out.value as unknown as { failed?: number; issues?: number } | null;
    navigate(`/inspections/${encodeURIComponent(id)}?submitted=${r?.failed ?? 0},${r?.issues ?? 0}`, { replace: true });
  };
  return (
    <div className="mx-auto max-w-lg pb-28">
      <div className="sticky top-0 z-10 border-b border-border bg-card/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-[15px] font-semibold">{i["form.title"]}</div>
            <div className="truncate text-xs text-muted-foreground">
              {i["vehicle.name"]} · {v ? fmtMeter(v.current_meter, v.meter_unit) : "…"}
            </div>
          </div>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground" aria-live="polite">
            {answered} of {list.length}
          </span>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded bg-muted" aria-hidden>
          <div className="h-full bg-brand transition-all" style={{ width: `${list.length ? (answered * 100) / list.length : 0}%` }} />
        </div>
      </div>
      <div className="grid gap-3 p-4">
        {openIssues.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px]">
            <button type="button" className="flex w-full items-center gap-2 font-medium" onClick={() => setShowIssues(!showIssues)} aria-expanded={showIssues}>
              <CircleAlert className="size-4 text-amber-700" /> {openIssues.length} open issue{openIssues.length === 1 ? "" : "s"} on this vehicle {showIssues ? "▴" : "▾"}
            </button>
            {showIssues && (
              <ul className="mt-2 grid gap-1">
                {openIssues.slice(0, 10).map((x) => (
                  <li key={x.id}>
                    #{x.number} {x.summary}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {answers.loadState === "loading" && list.length === 0 && <Loading label="Loading items…" />}
        {list.map((a, k) => (
          <ItemCard
            key={a.id}
            index={k}
            item={def(a)}
            answer={stateOf(a)}
            problem={problems[a.id] || null}
            saving={saving[a.id] === "saving"}
            saved={saving[a.id] === "saved"}
            photoUrl={a.has_file ? fileUrl(a.id, a.updated_at) : null}
            meterHint={v ? `Last reading ${fmtMeter(v.current_meter, v.meter_unit)} (${date(v.current_meter_date)})` : null}
            uploadNote={notes[a.id] || null}
            onChoice={(c) => void saveAnswer(a, { choice: c })}
            onText={(t) => void saveAnswer(a, { value_text: t })}
            onNumber={(n) => void saveAnswer(a, { value_number: n ?? undefined })}
            onDate={(d) => void saveAnswer(a, { value_date: d ? new Date(d).toISOString() : undefined })}
            onRemark={(r) => void saveAnswer(a, { remark: r })}
            onPhoto={async (f) => {
              const b = await shrink(f);
              void upload(a, b, b.type || f.type || "image/jpeg");
            }}
            onSignature={(png) => void upload(a, png, "image/png")}
          />
        ))}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 p-3 backdrop-blur md:left-56">
        <div className="mx-auto flex max-w-lg items-center gap-2">
          {error && (
            <p role="alert" className="flex-1 text-[13px] text-red-700">
              {error}
            </p>
          )}
          {!error && Object.values(problems).some(Boolean) && <p className="flex-1 text-[13px] text-red-700">{Object.values(problems).filter(Boolean).length} items need attention</p>}
          <Button
            variant="ghost"
            onClick={async () => {
              if (!window.confirm("Discard this inspection?")) return;
              const out = await i.discard_inspection();
              if (out.ok) navigate("/inspections/start", { replace: true });
            }}
          >
            <Trash2 /> Discard
          </Button>
          <Button size="lg" className="ml-auto h-12 px-6 text-[15px]" disabled={submitting} onClick={() => void submit()}>
            <Send /> {submitting ? "Submitting…" : "Submit"}
          </Button>
        </div>
      </div>
    </div>
  );
});

export type { Inspections };
