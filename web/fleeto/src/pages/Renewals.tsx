// Renewals (chunk 08): Vehicle Renewals and Contact Renewals (one list over `renewal` by
// applies_to; tabs All, Due Soon, Overdue, Inactive), a renewal's page (details, Renew, Edit,
// timeline), the add / edit form, the Renew dialog, and the profile tabs. Writes: save_renewal,
// renew, add_comment; the server checks every role.
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useCollection, useCount, useRecord } from "@vantage-ui/client/react";
import { DataTable, useServerList } from "@/components/DataTable";
import { ArrowLeft, Eye, Pencil, Plus, RefreshCw } from "lucide-react";
import { canManage, useUser } from "@/auth";
import { renewalRow, timelineItem, useDb } from "@/data";
import { date } from "@/lib/format";
import { fullId } from "@/lib/fuel";
import { daysLeftText } from "@/lib/inspection";
import { ErrorNote, Loading, PageHeader, QuickFilter } from "@/components/fleet";
import { RENEWAL_FORM, RenewForm, RenewalForm, RenewalStatusChip, RenewalTable, type RenewalRow, type RenewalValues, type TypeOption } from "@/components/Renewals";
import { HeaderSave } from "@/components/Service";
import { Timeline } from "@/components/Timeline";
import type { Renewals } from "@/vantage.gen";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useVehicleOptions } from "./Fuel";

type Kind = "vehicle" | "contact";
const ROUTE: Record<Kind, string> = { vehicle: "/vehicle-renewals", contact: "/contact-renewals" };

/** Renewal types of one subject, with their interval. */
function useTypes(kind: Kind): TypeOption[] {
  const db = useDb();
  const items = useCollection(db.renewal_types.where({ applies_to: kind }).sort("name", "asc")).items;
  return useMemo(() => items.map((t) => ({ value: t.id, label: t.name ?? t.id, intervalMonths: t.interval_months })), [items]);
}

function useContactOptions() {
  const db = useDb();
  const items = useCollection(db.contacts.where({ is_archived: false }).sort("first_name", "asc")).items;
  return useMemo(() => items.map((c) => ({ value: c.id, label: c.name ?? c.id })), [items]);
}

function useVendorOptions() {
  const db = useDb();
  const items = useCollection(db.vendors.where({ is_archived: false }).sort("name", "asc")).items;
  return useMemo(() => items.map((v) => ({ value: v.id, label: v.name ?? v.id })), [items]);
}

/** The Renew dialog for one row; closes itself when renewed. */
export const RenewDialog = observer(({ row, model, onClose }: { row: RenewalRow | null; model: Renewals | null; onClose: () => void }) => {
  const vendors = useVendorOptions();
  const vehicle = !!model?.vehicle.id;
  return (
    <Dialog open={!!row && !!model} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={row ? `Renew ${row.type ?? "renewal"} for ${row.subject ?? ""}` : "Renew"}>
        {row && model && (
          <RenewForm
            row={row}
            vehicle={vehicle}
            vendors={vendors}
            onCancel={onClose}
            onSubmit={async (v) => {
              const cost = v.cost.trim() === "" ? undefined : Number(v.cost.replace(",", "."));
              if (cost != null && Number.isNaN(cost)) return "Enter the cost as a number";
              const out = await model.renew({ renewed_on: v.renewed_on || undefined, next_due_date: v.next_due_date || undefined, cost, vendor: v.vendor || undefined, note: v.note || undefined });
              if (!out.ok) return out.error?.message ?? "The renewal could not be renewed";
              onClose();
              return null;
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
});

/** A renewal list: the page's own (with tabs and filters) or a profile tab (one subject). */
const RenewalRows = observer(({ kind, where, showSubject = true, emptyText }: { kind: Kind; where: Record<string, unknown>; showSubject?: boolean; emptyText: string }) => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const types = useTypes(kind);
  // Soonest due first, in the server's order (overdue ones have the earliest dates).
  const list = useServerList(db.renewals.where({ applies_to: kind, ...where }), { column: "next_due_date", direction: "asc" });
  const models = list.rows;
  const interval = (id: string | null) => types.find((t) => t.value === id)?.intervalMonths ?? null;
  const rows = models.map((r) => renewalRow(r, interval(r.renewal_type.id ?? null)));
  const [renewing, setRenewing] = useState<RenewalRow | null>(null);
  return (
    <>
      <DataTable list={list} noun="renewals">
        <RenewalTable
          rows={rows}
          subjectLabel={kind === "vehicle" ? "Vehicle" : "Contact"}
          showSubject={showSubject}
          loading={!list.settled}
          error={list.error}
          onOpen={(r) => navigate(`/renewals/${encodeURIComponent(r.id)}`)}
          onRenew={canManage(user) ? setRenewing : undefined}
          menu={(r) => [
            { label: "View", icon: Eye, to: `/renewals/${encodeURIComponent(r.id)}` },
            canManage(user) && { label: "Edit", icon: Pencil, to: `${ROUTE[kind]}/${encodeURIComponent(r.id)}/edit` },
          ]}
          emptyText={emptyText}
        />
      </DataTable>
      <RenewDialog row={renewing} model={models.find((m) => m.id === renewing?.id) ?? null} onClose={() => setRenewing(null)} />
    </>
  );
});

const TabCount = observer(({ kind, status }: { kind: Kind; status: string }) => {
  const db = useDb();
  const n = useCount(db.renewals.where({ applies_to: kind, status })).count ?? 0;
  return n > 0 ? <span className="ml-1 text-muted-foreground">({n})</span> : null;
});

export const RenewalList = observer(({ kind }: { kind: Kind }) => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "all";
  const subject = params.get("subject") ?? "";
  const type = params.get("type") ?? "";
  const group = params.get("group") ?? "";
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  const where: Record<string, unknown> = {};
  if (tab === "inactive") where.active = false;
  else if (tab !== "all") where.status = tab;
  if (subject) where[kind] = subject;
  if (type) where.renewal_type = type;
  const vehicles = useVehicleOptions();
  const contacts = useContactOptions();
  const types = useTypes(kind);
  const groups = useCollection(db.vehicle_groups.all).items;
  if (group && kind === "vehicle") where["vehicle.group"] = group;
  const title = kind === "vehicle" ? "Vehicle Renewal Reminders" : "Contact Renewal Reminders";
  return (
    <div>
      <PageHeader title={title}>
        {canManage(user) && (
          <Button size="sm" onClick={() => navigate(`${ROUTE[kind]}/new`)}>
            <Plus /> Add {kind} renewal reminder
          </Button>
        )}
      </PageHeader>
      <p className="px-4 pb-3 text-[13px] text-muted-foreground md:px-6">
        {kind === "vehicle"
          ? "Keep your vehicles current on non-maintenance activities such as registration, insurance and emission tests."
          : "Keep your people current on licences, medical cards and certifications."}
      </p>
      <div className="px-4 md:px-6">
        <Tabs value={tab} onValueChange={(v) => set("tab", v === "all" ? "" : v)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="due_soon">
              Due Soon <TabCount kind={kind} status="due_soon" />
            </TabsTrigger>
            <TabsTrigger value="overdue">
              Overdue <TabCount kind={kind} status="overdue" />
            </TabsTrigger>
            <TabsTrigger value="inactive">Inactive</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2 py-3">
          <QuickFilter label={kind === "vehicle" ? "Vehicle" : "Contact"} value={subject} onChange={(v) => set("subject", v)} options={kind === "vehicle" ? vehicles : contacts} />
          <QuickFilter label="Renewal type" value={type} onChange={(v) => set("type", v)} options={types} />
          {kind === "vehicle" && <QuickFilter label="Group" value={group} onChange={(v) => set("group", v)} options={groups.map((g) => ({ value: g.id, label: g.path ?? g.name ?? g.id }))} />}
        </div>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <RenewalRows key={`${kind}-${tab}-${subject}-${type}-${group}`} kind={kind} where={where} emptyText={tab === "overdue" ? "Nothing overdue." : tab === "due_soon" ? "Nothing due soon." : "No renewals match."} />
      </div>
    </div>
  );
});

/** Profile tabs: one vehicle's or one contact's renewals. */
export function SubjectRenewals({ kind, id }: { kind: Kind; id: string }) {
  return <RenewalRows kind={kind} where={{ [kind]: id }} showSubject={false} emptyText={`No renewals for this ${kind}.`} />;
}

export const RenewalOverdueBadge = observer(({ kind, id }: { kind: Kind; id: string }) => {
  const db = useDb();
  const n = useCount(db.renewals.where({ [kind]: id, status: "overdue" })).count ?? 0;
  return n > 0 ? <Badge tone="danger" className="ml-1.5">{n}</Badge> : null;
});

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-2 border-b border-border py-1.5 last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children ?? "—"}</dd>
    </div>
  );
}

export const RenewalPage = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const rec = useRecord(useMemo(() => db.renewals.ref(id), [db, id]));
  const comments = useCollection(db.comments.where({ renewal: id }).sort("created_at", "desc"));
  const types = useCollection(db.renewal_types.all).items;
  const [renewing, setRenewing] = useState(false);
  const r = rec.value;
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This renewal can't be opened"} />;
  if (rec.status === "missing") return <ErrorNote message="This renewal doesn't exist (any more), or isn't yours to see." />;
  if (!r) return <Loading label="Loading renewal…" />;
  const kind: Kind = r.applies_to === "contact" ? "contact" : "vehicle";
  const row = renewalRow(r, types.find((t) => t.id === r.renewal_type.id)?.interval_months ?? null);
  const subjectPath = kind === "vehicle" ? `/vehicles/${encodeURIComponent(r.vehicle.id ?? "")}` : `/contacts/${encodeURIComponent(r.contact.id ?? "")}`;
  return (
    <div className="p-4 md:p-6">
      <Link to={ROUTE[kind]} className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> {kind === "vehicle" ? "Vehicle Renewals" : "Contact Renewals"}
      </Link>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">
            {kind === "vehicle" ? "Vehicle" : "Contact"} Renewal {r.subject_name} - {r["renewal_type.name"]}
          </h1>
          <div className="mt-1">
            <RenewalStatusChip status={r.status} />
          </div>
        </div>
        {canManage(user) && (
          // Fleetio: "…" · Edit; Renew (ours) is the primary, rightmost
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate(`${ROUTE[kind]}/${encodeURIComponent(id)}/edit`)}>
              <Pencil /> Edit
            </Button>
            {r.active !== false && (
              <Button size="sm" onClick={() => setRenewing(true)}>
                <RefreshCw /> Renew
              </Button>
            )}
          </div>
        )}
      </div>
      <RenewDialog row={renewing ? row : null} model={renewing ? r : null} onClose={() => setRenewing(false)} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="py-2">
            <dl>
              <Field label={kind === "vehicle" ? "Vehicle" : "Contact"}>
                <Link className="text-brand hover:underline" to={subjectPath}>
                  {r.subject_name}
                </Link>
              </Field>
              <Field label="Renewal type">{r["renewal_type.name"]}</Field>
              <Field label="Status">
                <RenewalStatusChip status={r.status} />
              </Field>
              <Field label="Due date">
                {date(r.next_due_date)} <span className="text-xs text-muted-foreground">· {daysLeftText(r.days_left)}</span>
              </Field>
              <Field label="Due soon threshold">
                {r.due_soon ?? 3} {r.due_soon_unit ?? "weeks"} before ({date(r.due_soon_date)})
              </Field>
              <Field label="Notifications">{r.notify === false ? "Off" : "On"}</Field>
              <Field label="Last renewed">{r.last_renewed_on ? date(r.last_renewed_on) : null}</Field>
              {r.active === false && <Field label="Active">Switched off</Field>}
            </dl>
            {r.source === "fleetio" && <p className="pt-2 text-xs text-muted-foreground">Imported from Fleetio (no. {r.fleetio_id}).</p>}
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
              const out = await db.run.add_comment.start({ parent: "renewal", record: id, body }).done;
              return out.ok ? null : (out.error?.message ?? "The comment could not be added");
            }}
          />
        </Card>
      </div>
    </div>
  );
});

const RenewalEditor = observer(({ kind, id, r }: { kind: Kind; id?: string; r?: Renewals }) => {
  const db = useDb();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const vehicles = useVehicleOptions();
  const contacts = useContactOptions();
  const types = useTypes(kind);
  // The duplicate check asks the server for the chosen subject's active renewals only (a
  // handful), not every renewal of the fleet.
  const [subject, setSubject] = useState(r ? ((kind === "vehicle" ? r.vehicle.id : r.contact.id) ?? "") : (params.get(kind) ?? ""));
  const existing = useCollection(db.renewals.where({ applies_to: kind, active: true, [kind]: subject || "-" })).items;
  const initial: RenewalValues = r
    ? {
        subject: (kind === "vehicle" ? r.vehicle.id : r.contact.id) ?? "",
        renewal_type: r.renewal_type.id ?? "",
        next_due_date: (r.next_due_date ?? "").slice(0, 10),
        due_soon: String(r.due_soon ?? 3),
        due_soon_unit: r.due_soon_unit ?? "weeks",
        notify: r.notify !== false,
        active: r.active !== false,
      }
    : { subject: params.get(kind) ?? "", renewal_type: "", next_due_date: "", due_soon: "3", due_soon_unit: "weeks", notify: true, active: true };
  return (
    <div>
      <PageHeader title={r ? `Edit ${kind === "vehicle" ? "Vehicle" : "Contact"} Renewal Reminder: ${r.subject_name} - ${r["renewal_type.name"]}` : `New ${kind === "vehicle" ? "Vehicle" : "Contact"} Renewal Reminder`}>
        <HeaderSave
          form={RENEWAL_FORM}
          label="Save renewal reminder"
          onCancel={() => navigate(id ? `/renewals/${encodeURIComponent(id)}` : params.get(kind) ? `/${kind === "vehicle" ? "vehicles" : "contacts"}/${encodeURIComponent(params.get(kind)!)}` : ROUTE[kind])}
        />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <RenewalForm
          initial={initial}
          editing={!!r}
          subjectLabel={kind === "vehicle" ? "Vehicle" : "Contact"}
          subjects={kind === "vehicle" ? vehicles : contacts}
          types={types}
          taken={(s) => existing.flatMap((x) => (x.id !== id && (kind === "vehicle" ? x.vehicle.id : x.contact.id) === s ? [x.renewal_type.id ?? ""] : []))}
          onSubject={setSubject}
          onCancel={() => navigate(id ? `/renewals/${encodeURIComponent(id)}` : ROUTE[kind])}
          onSubmit={async (v) => {
            if (!v.subject) return kind === "vehicle" ? "Pick a vehicle" : "Pick a contact";
            if (!v.renewal_type) return "Pick a renewal type";
            const soon = v.due_soon.trim() === "" ? 3 : Number(v.due_soon);
            if (Number.isNaN(soon)) return "The threshold is a number";
            const args = r
              ? { id, next_due_date: v.next_due_date || undefined, due_soon: soon, due_soon_unit: v.due_soon_unit, notify: v.notify, active: v.active }
              : { renewal_type: v.renewal_type, [kind]: v.subject, next_due_date: v.next_due_date || undefined, due_soon: soon, due_soon_unit: v.due_soon_unit, notify: v.notify };
            const out = await db.run.save_renewal.start(args).done;
            if (!out.ok) return out.error?.message ?? "The renewal could not be saved";
            const saved = fullId("renewal", (out.value as { renewal?: string } | null)?.renewal ?? id);
            navigate(`/renewals/${encodeURIComponent(saved)}`);
            return null;
          }}
        />
      </div>
    </div>
  );
});

const LoadRenewal = observer(({ kind, id }: { kind: Kind; id: string }) => {
  const db = useDb();
  const rec = useRecord(useMemo(() => db.renewals.ref(id), [db, id]));
  if (!rec.value) return rec.status === "error" ? <ErrorNote message={rec.error ?? "This renewal can't be opened"} /> : <Loading label="Loading renewal…" />;
  return <RenewalEditor kind={kind} id={id} r={rec.value} />;
});

export function RenewalEdit({ kind }: { kind: Kind }) {
  const { id } = useParams();
  return id ? <LoadRenewal kind={kind} id={id} /> : <RenewalEditor kind={kind} />;
}
