// Issues: the list (All / Open / Overdue / Resolved / Closed, filters, search), an issue's page
// (details, resolution, faults, timeline with comments; Resolve / Close / Reopen / Delete) and the
// report / edit form (phone first for drivers). Writes: save_issue, the issue row actions and
// add_comment; the server checks every role.
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useAction, useCollection, useRecord, useWindow } from "@vantage-ui/client/react";
import { ArrowLeft, CircleCheck, CircleX, Pencil, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { canResolve, useUser } from "@/auth";
import { issueRow, timelineItem, useDb } from "@/data";
import { date, dateTime, meter, toLocalInput } from "@/lib/format";
import { ORIGIN, fullId } from "@/lib/fuel";
import type { Issues } from "@/vantage.gen";
import { ErrorNote, Loading, PageHeader, QuickFilter, StatusDot } from "@/components/fleet";
import { IssueForm, IssueTable, StatusChip, emptyIssue, issueArgs, type IssueValues } from "@/components/Issues";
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
  const [selected, setSelected] = useState(0);
  const searchBox = useRef<HTMLInputElement>(null);
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
    setSelected(0);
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
  const page = useWindow(db.issues.where(where).sort("number", "desc"), 0, 300);
  const rows = page.items.flatMap((i) => (i ? [issueRow(i)] : []));
  const vehicles = useVehicleOptions();
  const groups = useCollection(db.vehicle_groups.all).items;
  const priorities = useCollection(db.issue_priorities.all).items;
  const labels = useCollection(db.labels.all).items;
  const people = useCollection(db.contacts.where({ is_archived: false }).sort("first_name", "asc")).items;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      const typing = el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA";
      if (e.key === "/" && !typing) return (e.preventDefault(), searchBox.current?.focus());
      if (typing && el !== searchBox.current) return;
      if (e.key === "ArrowDown") (e.preventDefault(), setSelected((s) => Math.min(s + 1, rows.length - 1)));
      else if (e.key === "ArrowUp") (e.preventDefault(), setSelected((s) => Math.max(s - 1, 0)));
      else if (e.key === "Enter" && rows[selected]) navigate(`/issues/${encodeURIComponent(rows[selected]!.id)}`);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div>
      <PageHeader title="Issues">
        <Button size="sm" onClick={() => navigate("/issues/new")}>
          <Plus /> Report issue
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
              onChange={(e) => (setQ(e.target.value), setSelected(0))}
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
        <IssueTable
          rows={rows}
          loading={!page.settled}
          error={page.error}
          selected={selected}
          onOpen={(r) => navigate(`/issues/${encodeURIComponent(r.id)}`)}
          emptyText={tab === "overdue" ? "Nothing overdue." : "No issues match these filters."}
        />
      </div>
      <p className="hidden px-6 py-3 text-xs text-muted-foreground md:block">↑ ↓ to move, Enter to open, / to search</p>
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

/** Resolve with note / Close (optional note) / Reopen (confirm) / Delete (admin, confirm). */
const IssueActions = observer(({ i, onDeleted }: { i: Issues; onDeleted: () => void }) => {
  const [mode, setMode] = useState<null | "resolve" | "close" | "reopen" | "delete">(null);
  const [note, setNote] = useState("");
  const resolve = useAction(() => i.resolve_issue({ note }));
  const close = useAction(() => i.close_issue({ note: note || undefined }));
  const reopen = useAction(() => i.reopen_issue());
  const del = useAction(() => i.delete_issue());
  const act = { resolve, close, reopen, delete: del };
  const busy = Object.values(act).some((a) => a.pending);
  const err = mode ? act[mode].error?.message : null;
  const done = async () => {
    if (!mode) return;
    const r = await act[mode].run();
    if (r.ok) {
      if (mode === "delete") return onDeleted();
      setMode(null);
      setNote("");
    }
  };
  // what the server offers on this row, narrowed to what this role may do (the server refuses the rest)
  const user = useUser();
  const may = (k: string) => (k === "delete_issue" ? user?.role === "admin" : canResolve(user));
  const has = (k: string) => i.$actions.includes(k as never) && may(k);
  if (mode)
    return (
      <div className="grid w-full max-w-md gap-2 rounded-md border border-border bg-card p-3">
        <div className="font-medium">
          {mode === "resolve" && `Resolve issue #${i.number}`}
          {mode === "close" && `Close issue #${i.number}`}
          {mode === "reopen" && `Reopen issue #${i.number}?`}
          {mode === "delete" && `Delete issue #${i.number} with its comments?`}
        </div>
        {(mode === "resolve" || mode === "close") && (
          <textarea
            autoFocus
            rows={3}
            aria-label="Note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={mode === "resolve" ? "Describe what work was performed to resolve the issue." : "Why are you closing it? (optional)"}
            className="rounded-md border border-border p-2 text-[13px]"
          />
        )}
        {err && (
          <p role="alert" className="text-xs text-red-700">
            {err}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => setMode(null)}>
            Cancel
          </Button>
          <Button size="sm" variant={mode === "delete" ? "danger" : "default"} disabled={busy} onClick={() => void done()}>
            {mode === "resolve" ? "Resolve issue" : mode === "close" ? "Close issue" : mode === "reopen" ? "Reopen" : "Delete issue"}
          </Button>
        </div>
      </div>
    );
  return (
    <div className="flex flex-wrap gap-2">
      {has("resolve_issue") && (
        <Button size="sm" onClick={() => setMode("resolve")}>
          <CircleCheck /> Resolve
        </Button>
      )}
      {has("close_issue") && (
        <Button size="sm" variant="outline" onClick={() => setMode("close")}>
          <CircleX /> Close
        </Button>
      )}
      {has("reopen_issue") && (
        <Button size="sm" variant="outline" onClick={() => setMode("reopen")}>
          <RotateCcw /> Reopen
        </Button>
      )}
      {has("delete_issue") && (
        <Button size="sm" variant="ghost" onClick={() => setMode("delete")}>
          <Trash2 /> Delete
        </Button>
      )}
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
  const open = i.status === "open";
  const mayEdit = open && (canResolve(user) || (user?.role === "driver" && i.reported_by.id === user.contact));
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
        <div className="flex flex-wrap gap-2">
          {mayEdit && (
            <Button size="sm" variant="outline" onClick={() => navigate(`/issues/${encodeURIComponent(id)}/edit`)}>
              <Pencil /> Edit
            </Button>
          )}
          <IssueActions i={i} onDeleted={() => navigate("/issues")} />
        </div>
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
  const rec = useRecord(useMemo(() => db.issues.ref(id), [db, id]));
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This issue can't be opened"} />;
  if (!rec.value) return <Loading label="Loading issue…" />;
  return (
    <div>
      <PageHeader title={`Edit issue #${rec.value.number}`} />
      <div className="px-4 pb-6 md:px-6">
        <Editor id={id} initial={valuesOf(rec.value)} />
      </div>
    </div>
  );
});

export function IssueEdit() {
  const { id } = useParams();
  const [params] = useSearchParams();
  if (id) return <EditIssue id={id} />;
  return (
    <div>
      <PageHeader title="Report issue" />
      <div className="px-4 pb-6 md:px-6">
        <Editor initial={emptyIssue(params.get("vehicle") ?? "")} />
      </div>
    </div>
  );
}
