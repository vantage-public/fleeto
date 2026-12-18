// Issues: the list (All / Open / Overdue / Resolved / Closed, filters, search), an issue's page
// (details, resolution, faults, timeline with comments; Resolve / Close / Reopen / Delete) and the
// report / edit form (phone first for drivers). Writes: save_issue, the issue row actions and
// add_comment; the server checks every role.
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useAction, useCollection, useRecord } from "@vantage-ui/client/react";
import { DataTable, useServerList } from "@/components/DataTable";
import { ArrowLeft, CircleCheck, CircleX, ClipboardList, Eye, History, Pencil, Plus, RotateCcw, Search, Trash2, Wrench } from "lucide-react";
import { canResolve, canService, useUser, type User } from "@/auth";
import { cn } from "@/lib/utils";
import { ActionMenu, DropdownButton, type MenuItems } from "@/components/ui/menu";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { issueRow, timelineItem, useDb } from "@/data";
import { date, dateTime, meter, toLocalInput } from "@/lib/format";
import { ORIGIN, fullId } from "@/lib/fuel";
import type { Issues } from "@/vantage.gen";
import { ErrorNote, Loading, PageHeader, QuickFilter, StatusDot } from "@/components/fleet";
import { ISSUE_FORM_ID, IssueForm, IssueTable, StatusChip, emptyIssue, issueArgs, type IssueValues } from "@/components/Issues";
import { Timeline } from "@/components/Timeline";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useVehicleOptions } from "./Fuel";

const TABS = ["all", "open", "overdue", "resolved", "closed"] as const;

export const IssueList = observer(() => {
  const db = useDb();
  const navigate = useNavigate();
  const user = useUser();
  const [params, setParams] = useSearchParams();
  const t = params.get("tab");
  const tab = (TABS as readonly string[]).includes(t ?? "") ? t! : "open";
  const vehicle = params.get("vehicle") ?? "";
  const group = params.get("group") ?? "";
  const assignee = params.get("assignee") ?? "";
  const priority = params.get("priority") ?? "";
  const label = params.get("label") ?? "";
  const origin = params.get("origin") ?? "";
  const [q, setQ] = useState("");
  const [acting, setActing] = useState<{ i: Issues; mode: IssueMode } | null>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  const where: Record<string, unknown> = {};
  if (tab === "overdue") where.is_overdue = true;
  else if (tab !== "all") where.status = tab;
  if (vehicle) where.vehicle = vehicle;
  if (group) where["vehicle.group"] = group;
  if (assignee) where.assignee_ids = { like: assignee };
  if (priority) where.priority = priority;
  if (label) where.label_ids = { like: label };
  if (origin) where.origin = origin;
  const term = q.trim().toLowerCase();
  if (term) where.search_text = { like: term };
  const list = useServerList(db.issues.where(where), { column: "number", direction: "desc" });
  const rows = list.rows.map(issueRow);
  const vehicles = useVehicleOptions();
  const groups = useCollection(db.vehicle_groups.all).items;
  const priorities = useCollection(db.issue_priorities.all).items;
  const labels = useCollection(db.labels.all).items;
  const people = useCollection(db.contacts.where({ is_archived: false }).sort("first_name", "asc")).items;

  return (
    <div>
      <PageHeader title="Issues">
        <Button size="sm" onClick={() => navigate("/issues/new")}>
          <Plus /> Add Issue
        </Button>
      </PageHeader>
      <div className="px-4 md:px-6">
        <Tabs value={tab} onValueChange={(v) => set("tab", v === "open" ? "" : v)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="open">Open</TabsTrigger>
            <TabsTrigger value="overdue">Overdue</TabsTrigger>
            <TabsTrigger value="resolved">Resolved</TabsTrigger>
            <TabsTrigger value="closed">Closed</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2 py-3">
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={searchBox}
              type="search"
              aria-label="Search number or summary"
              placeholder="Search # or summary  ( / )"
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
            options={[
              ...(user?.contact ? [{ value: user.contact, label: "Assigned to me" }] : []),
              ...people.filter((p) => p.id !== user?.contact).map((p) => ({ value: p.id, label: p.name ?? p.id })),
            ]}
          />
          <QuickFilter label="Priority" value={priority} onChange={(v) => set("priority", v)} options={priorities.map((p) => ({ value: p.id, label: p.name ?? p.id }))} />
          {labels.length > 0 && <QuickFilter label="Label" value={label} onChange={(v) => set("label", v)} options={labels.map((l) => ({ value: l.id, label: l.name ?? l.id }))} />}
          <QuickFilter label="Source" value={origin} onChange={(v) => set("origin", v)} options={Object.entries(ORIGIN).map(([value, label]) => ({ value, label }))} />
        </div>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="issues" search={searchBox} onOpen={(i) => navigate(`/issues/${encodeURIComponent(i.id)}`)}>
          <IssueTable
            rows={rows}
            loading={!list.settled}
            error={list.error}
            onOpen={(r) => navigate(`/issues/${encodeURIComponent(r.id)}`)}
            menu={(r) => {
              const m = list.rows.find((x) => x.id === r.id);
              if (!m) return [];
              return issueMenus({ id: r.id, number: r.number, vehicleId: r.vehicleId, open: r.status === "open", mayEdit: mayEditIssue(m, user) }, user, m.$actions, (mode) => setActing({ i: m, mode })).row;
            }}
            emptyText={tab === "overdue" ? "Nothing overdue." : "No issues match these filters."}
          />
        </DataTable>
      </div>
      {acting && <IssueActionDialog i={acting.i} mode={acting.mode} onClose={() => setActing(null)} />}
    </div>
  );
});

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 border-b border-border py-1.5 last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children ?? "—"}</dd>
    </div>
  );
}

export type IssueMode = "resolve" | "close" | "reopen" | "delete";

/** An open issue is edited by the office and technicians, and by the driver who reported it. */
export const mayEditIssue = (i: Issues, user: User | null) =>
  i.status === "open" && (canResolve(user) || (user?.role === "driver" && i.reported_by.id === user.contact));

/**
 * What this person may do to an issue: the row actions the server offers on it, narrowed to the
 * role (the server refuses the rest). Delete is the admin's; the rest the office's and technicians'.
 */
export function issueMay(user: User | null, actions: readonly string[]) {
  const may = (k: string) => (k === "delete_issue" ? user?.role === "admin" : canResolve(user));
  return (k: "resolve_issue" | "close_issue" | "reopen_issue" | "delete_issue") => actions.includes(k) && may(k);
}

/**
 * Fleetio's items for one issue, in Fleetio's order, kept to what Fleeto has and this person may
 * do. `resolve` is the "Resolve ▾" list (Add to Service Entry, Draft Work Order, Resolve with
 * Note); `more` the "…" (Close, Reopen, Delete). The row menu shows View, Edit, then both.
 */
export function issueMenus(
  i: { id: string; number: number | null; vehicleId: string | null; open: boolean; mayEdit: boolean },
  user: User | null,
  actions: readonly string[],
  setMode: (m: IssueMode) => void,
): { resolve: MenuItems; more: MenuItems; row: MenuItems } {
  const has = issueMay(user, actions);
  const key = encodeURIComponent(i.id);
  const veh = encodeURIComponent(i.vehicleId ?? "");
  const service = i.open && canService(user);
  const resolve: MenuItems = [
    service && { label: "Add to Service Entry", icon: Wrench, to: `/service-history/new?vehicle=${veh}&issue=${key}` },
    service && { label: "Draft Work Order", icon: ClipboardList, to: `/work-orders/new?vehicle=${veh}&issue=${key}` },
    has("resolve_issue") && { label: "Resolve with Note", icon: CircleCheck, onSelect: () => setMode("resolve") },
  ];
  const more: MenuItems = [
    has("close_issue") && { label: "Close", icon: CircleX, onSelect: () => setMode("close") },
    has("reopen_issue") && { label: "Reopen", icon: RotateCcw, onSelect: () => setMode("reopen") },
    has("delete_issue") && { label: "Delete", icon: Trash2, danger: true, separator: true, onSelect: () => setMode("delete") },
  ];
  const row: MenuItems = [
    { label: "View", icon: Eye, to: `/issues/${key}` },
    i.mayEdit && { label: "Edit", icon: Pencil, to: `/issues/${key}/edit` },
    ...resolve,
    !!i.vehicleId && canService(user) && { label: "Check Service History", icon: History, to: `/service-history?vehicle=${veh}` },
    ...more,
  ];
  return { resolve, more, row };
}

/** Resolve with note / Close (optional note) / Reopen / Delete (confirm), as one dialog. */
export const IssueActionDialog = observer(({ i, mode, onClose, onDeleted }: { i: Issues; mode: IssueMode | null; onClose: () => void; onDeleted?: () => void }) => {
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const resolve = useAction(() => i.resolve_issue({ note }));
  const close = useAction(() => i.close_issue({ note: note || undefined }));
  const reopen = useAction(() => i.reopen_issue());
  const del = useAction(() => i.delete_issue());
  const act = { resolve, close, reopen, delete: del };
  const busy = Object.values(act).some((a) => a.pending);
  // a problem shows only once the person has pressed the button (not while they start typing)
  const err = mode && tried ? act[mode].error?.message : null;
  const empty = mode === "resolve" && tried && !note.trim();
  const shut = () => {
    setNote("");
    setTried(false);
    onClose();
  };
  const done = async () => {
    if (!mode) return;
    setTried(true);
    if (mode === "resolve" && !note.trim()) return;
    const r = await act[mode].run();
    if (r.ok) {
      if (mode === "delete") onDeleted?.();
      shut();
    }
  };
  const title =
    mode === "resolve" ? `Resolve issue #${i.number}` : mode === "close" ? `Close issue #${i.number}` : mode === "reopen" ? `Reopen issue #${i.number}?` : `Delete issue #${i.number}?`;
  return (
    <Dialog open={!!mode} onOpenChange={(o) => !o && shut()}>
      <DialogContent title={title}>
        <div className="grid gap-2 text-[13px]">
          {mode === "delete" && <p className="text-muted-foreground">The issue goes with its comments and files. This can't be undone.</p>}
          {mode === "reopen" && <p className="text-muted-foreground">It goes back to open, with its resolution kept in the timeline.</p>}
          {(mode === "resolve" || mode === "close") && (
            <>
              <label htmlFor="issue-note" className="font-medium">
                {mode === "resolve" ? "Resolution note" : "Note (optional)"}
              </label>
              <textarea
                id="issue-note"
                autoFocus
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                aria-invalid={empty || undefined}
                placeholder={mode === "resolve" ? "Describe what work was performed to resolve the issue." : "Why are you closing it?"}
                className={cn("rounded-md border border-border p-2", empty && "border-red-400")}
              />
            </>
          )}
          {empty && (
            <p role="alert" className="text-xs text-red-700">
              Describe what was done to resolve it.
            </p>
          )}
          {err && (
            <p role="alert" className="text-xs text-red-700">
              {err}
            </p>
          )}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={shut}>
            Cancel
          </Button>
          <Button variant={mode === "delete" ? "danger" : "default"} disabled={busy} onClick={() => void done()}>
            {mode === "resolve" ? "Resolve issue" : mode === "close" ? "Close issue" : mode === "reopen" ? "Reopen issue" : "Delete issue"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
});

/** The issue page header: "…" (Close, Reopen, Delete) · Edit · "Resolve ▾", Fleetio's arrangement. */
const IssueActions = observer(({ i, mayEdit, onDeleted }: { i: Issues; mayEdit: boolean; onDeleted: () => void }) => {
  const user = useUser();
  const navigate = useNavigate();
  const [mode, setMode] = useState<IssueMode | null>(null);
  const menus = issueMenus({ id: i.id, number: i.number, vehicleId: i.vehicle.id ?? null, open: i.status === "open", mayEdit }, user, i.$actions, setMode);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ActionMenu items={menus.more} label={`More actions for issue #${i.number}`} />
      {mayEdit && (
        <Button size="sm" variant="outline" onClick={() => navigate(`/issues/${encodeURIComponent(i.id)}/edit`)}>
          <Pencil /> Edit
        </Button>
      )}
      <DropdownButton size="sm" label="Resolve" icon={CircleCheck} items={menus.resolve} />
      <IssueActionDialog i={i} mode={mode} onClose={() => setMode(null)} onDeleted={onDeleted} />
    </div>
  );
});

const LinkedFaults = observer(({ id }: { id: string }) => {
  const db = useDb();
  const faults = useCollection(db.faults.where({ issue: id })).items;
  if (faults.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Faults</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-1 py-2 text-[13px]">
        {faults.map((f) => (
          <div key={f.id}>
            <span className="font-mono text-xs">{f.code}</span> {f.name} · <span className="text-muted-foreground">{f.status}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
});

export const IssuePage = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const rec = useRecord(useMemo(() => db.issues.ref(id), [db, id]));
  const comments = useCollection(db.comments.where({ issue: id }).sort("created_at", "desc"));
  const i = rec.value;
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This issue can't be opened"} />;
  if (rec.status === "missing") return <ErrorNote message="This issue doesn't exist (any more)." />;
  if (!i) return <Loading label="Loading issue…" />;
  const unit = i["vehicle.meter_unit"];
  const mayEdit = mayEditIssue(i, user);
  return (
    <div className="p-4 md:p-6">
      <Link to="/issues" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Issues
      </Link>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold break-words">
            <span className="text-muted-foreground">#{i.number}</span> {i.summary}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <StatusChip status={i.status} />
            {i.is_overdue && <Badge tone="danger">Overdue</Badge>}
            <StatusDot name={i["priority.name"]} color={i["priority.color"]} />
            {i.vehicle.id && (
              <Link className="text-brand hover:underline" to={`/vehicles/${encodeURIComponent(i.vehicle.id)}`}>
                {i["vehicle.name"]}
              </Link>
            )}
          </div>
        </div>
        <IssueActions i={i} mayEdit={mayEdit} onDeleted={() => navigate("/issues")} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_24rem]">
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="py-2">
              <dl>
                <Field label="Issue">#{i.number}</Field>
                <Field label="Status">
                  <StatusChip status={i.status} />
                </Field>
                <Field label="Summary">{i.summary}</Field>
                <Field label="Description">{i.description ? <span className="whitespace-pre-wrap">{i.description}</span> : null}</Field>
                <Field label="Priority">
                  {i["priority.name"]}
                </Field>
                <Field label="Vehicle">{i["vehicle.name"]}</Field>
                <Field label="Reported">{dateTime(i.reported_at)}</Field>
                <Field label="Reported by">{i.reported_by_name || null}</Field>
                <Field label="Odometer">{i.meter != null ? meter(i.meter, unit) : null}</Field>
                <Field label="Source">{ORIGIN[i.origin ?? ""] ?? null}</Field>
                <Field label="Assigned to">{i.assignee_names || null}</Field>
                <Field label="Due date">{i.due_date ? date(i.due_date) : null}</Field>
                <Field label="Due meter">{i.due_meter != null ? meter(i.due_meter, unit) : null}</Field>
                <Field label="Labels">{i.label_names || null}</Field>
              </dl>
            </CardContent>
          </Card>
          {i.status === "resolved" && (
            <Card>
              <CardHeader>
                <CardTitle>Resolution details</CardTitle>
              </CardHeader>
              <CardContent className="py-2">
                <dl>
                  <Field label="Resolved">{dateTime(i.resolved_at)}</Field>
                  <Field label="Resolved by">{i.resolved_by_name || null}</Field>
                  <Field label="Note">{i.resolution_note}</Field>
                  <Field label="Time to resolve">{i.time_to_resolve_h != null ? `${i.time_to_resolve_h} h` : null}</Field>
                  <Field label="Distance to resolve">{i.km_to_resolve != null ? meter(i.km_to_resolve, unit) : null}</Field>
                </dl>
              </CardContent>
            </Card>
          )}
          {i.status === "closed" && (
            <Card>
              <CardHeader>
                <CardTitle>Closed details</CardTitle>
              </CardHeader>
              <CardContent className="py-2">
                <dl>
                  <Field label="Closed">{dateTime(i.closed_at)}</Field>
                  <Field label="Closed by">{i.closed_by_name || null}</Field>
                  <Field label="Note">{i.close_note}</Field>
                </dl>
              </CardContent>
            </Card>
          )}
          <LinkedFaults id={id} />
          <AttachmentsPanel subject="issue" id={id} />
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Issue timeline</CardTitle>
          </CardHeader>
          <Timeline
            items={comments.items.map(timelineItem)}
            loading={comments.loadState === "loading"}
            error={comments.error}
            onAdd={async (body) => {
              const out = await db.run.add_comment.start({ parent: "issue", record: id, body }).done;
              return out.ok ? null : (out.error?.message ?? "The comment could not be added");
            }}
          />
        </Card>
      </div>
    </div>
  );
});

function valuesOf(i: Issues): IssueValues {
  return {
    vehicle: i.vehicle.id ?? "",
    priority: i.priority.id ?? "",
    summary: i.summary ?? "",
    description: i.description ?? "",
    reported_at: toLocalInput(i.reported_at),
    meter: i.meter != null ? String(i.meter) : "",
    meter_void: false,
    due_date: (i.due_date ?? "").slice(0, 10),
    due_meter: i.due_meter != null ? String(i.due_meter) : "",
    assignees: (i.assignee_ids ?? "").split(",").filter(Boolean),
    labels: (i.label_ids ?? "").split(",").filter(Boolean),
  };
}

const Editor = observer(({ id, initial }: { id?: string; initial: IssueValues }) => {
  const db = useDb();
  const navigate = useNavigate();
  const vehicles = useVehicleOptions();
  const priorities = useCollection(db.issue_priorities.all).items.filter((p) => !p.is_default).map((p) => ({ value: p.id, label: `${p.name}${p.description ? ` — ${p.description}` : ""}` }));
  const labels = useCollection(db.labels.all).items.map((l) => ({ value: l.id, label: l.name ?? l.id }));
  const people = useCollection(db.contacts.where({ is_archived: false }).sort("first_name", "asc")).items.map((c) => ({ value: c.id, label: c.name ?? c.id }));
  const start = id || initial.vehicle ? initial : emptyIssue(vehicles.find((v) => v.label.endsWith("(mine)"))?.value ?? "");
  if (!id && !initial.vehicle && vehicles.length === 0) return <Loading label="Loading vehicles…" />;
  return (
    <IssueForm
      key={start.vehicle}
      initial={start}
      editing={!!id}
      vehicles={vehicles}
      priorities={priorities}
      people={people}
      labels={labels}
      onCancel={() => navigate(id ? `/issues/${encodeURIComponent(id)}` : "/issues")}
      onSubmit={async (v) => {
        const out = await db.run.save_issue.start({ ...issueArgs(v), id }).done;
        if (!out.ok) return out.error?.message ?? "The issue could not be saved";
        const saved = fullId("issue", (out.value as { issue?: string } | null)?.issue ?? id);
        navigate(saved ? `/issues/${encodeURIComponent(saved)}` : "/issues");
        return null;
      }}
    />
  );
});

const EditIssue = observer(({ id }: { id: string }) => {
  const db = useDb();
  const navigate = useNavigate();
  const rec = useRecord(useMemo(() => db.issues.ref(id), [db, id]));
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This issue can't be opened"} />;
  if (!rec.value) return <Loading label="Loading issue…" />;
  return (
    <div>
      <PageHeader title={`Edit Issue #${rec.value.number}`}>
        <FormHeaderButtons onCancel={() => navigate(`/issues/${encodeURIComponent(id)}`)} />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <Editor id={id} initial={valuesOf(rec.value)} />
      </div>
    </div>
  );
});

/** Fleetio's form header: Cancel · Save Issue at the top right (the form keeps its own copy at the bottom). */
function FormHeaderButtons({ onCancel }: { onCancel: () => void }) {
  return (
    <>
      <Button size="sm" variant="outline" type="button" onClick={onCancel}>
        Cancel
      </Button>
      <Button size="sm" type="submit" form={ISSUE_FORM_ID}>
        Save Issue
      </Button>
    </>
  );
}

export function IssueEdit() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  if (id) return <EditIssue id={id} />;
  return (
    <div>
      <PageHeader title="New Issue">
        <FormHeaderButtons onCancel={() => navigate("/issues")} />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <Editor initial={emptyIssue(params.get("vehicle") ?? "")} />
      </div>
    </div>
  );
}
