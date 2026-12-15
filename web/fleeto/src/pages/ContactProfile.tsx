// Contact profile (chunk 02): header with classifications, Edit, Add Vehicle Assignment and
// Archive / Restore; tabs Overview (details in Fleetio's order, user access, current
// assignments) and Vehicle Assignments. Personal details are absent for technicians and
// drivers: the server removes those columns, and the card says so.
import { useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { observer, useAction, useRecord } from "@vantage-ui/client/react";
import { DataTable, useServerList } from "@/components/DataTable";
import { Archive, ArrowLeft, Pencil, RotateCcw, UserPlus } from "lucide-react";
import { canManage, useUser } from "@/auth";
import { date, dateTime, money, ROLE_LABELS } from "@/lib/format";
import { assignmentRow, contactRow, useDb } from "@/data";
import type { Contacts } from "@/vantage.gen";
import { Chips, ErrorNote, Loading, PersonMark } from "@/components/fleet";
import { classifications } from "@/components/ContactTable";
import { AssignmentTable, type AssignmentRow } from "@/components/AssignmentTable";
import { AssignVehicleButton, UnassignFlow } from "@/components/AssignmentFlows";
import { COUNTRIES } from "@/components/ContactForm";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RenewalOverdueBadge, SubjectRenewals } from "./Renewals";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-2 border-b border-border py-1.5 last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children ?? "—"}</dd>
    </div>
  );
}

const yesNo = (b: boolean | null) => (b ? "Yes" : "No");
const country = (code: string | null) => (code ? (COUNTRIES.find((c) => c.value === code)?.label ?? code) : null);

const Assignments = observer(({ c, current, onUnassign }: { c: Contacts; current: boolean; onUnassign?: (r: AssignmentRow) => void }) => {
  const coll = current ? c.assignments.where({ is_current: true }) : c.assignments;
  const list = useServerList(coll, { column: "started_at", direction: "desc" });
  return (
    <DataTable list={list} noun="assignments">
      <AssignmentTable
        rows={list.rows.map(assignmentRow)}
        loading={!list.settled}
        error={list.error}
        show="vehicle"
        onUnassign={onUnassign}
        emptyText={current ? "No currently active vehicle assignments" : "No vehicle assignments yet."}
      />
    </DataTable>
  );
});

const ArchiveButton = observer(({ c }: { c: Contacts }) => {
  const archive = useAction(() => c.archive_contact());
  const restore = useAction(() => c.restore_contact());
  const [confirm, setConfirm] = useState(false);
  if (c.$actions.includes("restore_contact"))
    return (
      <Button size="sm" variant="outline" disabled={restore.pending} onClick={() => void restore.run()}>
        <RotateCcw /> Restore
      </Button>
    );
  if (!c.$actions.includes("archive_contact")) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {confirm ? (
        <>
          <span className="max-w-xs text-xs text-muted-foreground">
            Archive {c.name}? Current assignments end and their sign-in is switched off.
          </span>
          <Button size="sm" variant="danger" disabled={archive.pending} onClick={() => void archive.run().then(() => setConfirm(false))}>
            Archive
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
            Cancel
          </Button>
        </>
      ) : (
        <Button size="sm" variant="outline" onClick={() => setConfirm(true)}>
          <Archive /> Archive
        </Button>
      )}
      {archive.error && (
        <span role="alert" className="text-xs text-red-700">
          {archive.error.message}
        </span>
      )}
    </span>
  );
});

export const ContactProfile = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const ref = useMemo(() => db.contacts.ref(id), [db, id]);
  const { value: c, status, error } = useRecord(ref);
  const [unassign, setUnassign] = useState<AssignmentRow | null>(null);

  if (status === "error") return <ErrorNote message={error ?? "This contact can't be opened"} />;
  if (status === "missing") return <ErrorNote message={`No contact ${id}`} />;
  if (!c) return <Loading label="Loading contact…" />;
  const r = contactRow(c);
  const manage = canManage(user) && !r.archived;
  // Technicians and drivers get no personal columns from the server (the role rule removes
  // them), so the card leaves those rows out for them.
  const personal = canManage(user);

  return (
    <div className="p-4 md:p-6">
      <Link to="/contacts" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Contacts
      </Link>
      {r.archived && (
        <p className="mb-3 rounded-md bg-amber-50 p-2 text-[13px] text-amber-900">
          This record is archived. Archived records are read-only and cannot be updated.
        </p>
      )}
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center">
        <PersonMark name={r.name} photo={r.photo} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold">
            {r.name}
            {r.archived && <Badge>Archived</Badge>}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
            <span>{r.groupPath ?? "No group"}</span>
            {r.email && <a href={`mailto:${r.email}`} className="text-brand hover:underline">{r.email}</a>}
            <Chips items={classifications(r)} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {manage && (
            <Button size="sm" variant="outline" asChild>
              <Link to={`/contacts/${encodeURIComponent(c.id)}/edit`}>
                <Pencil /> Edit
              </Link>
            </Button>
          )}
          {manage && r.operator && (
            <AssignVehicleButton
              contact={c.id}
              trigger={
                <Button size="sm">
                  <UserPlus /> Add Vehicle Assignment
                </Button>
              }
            />
          )}
          {canManage(user) && <ArchiveButton c={c} />}
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="assignments">Vehicle Assignments</TabsTrigger>
          <TabsTrigger value="renewals">
            Renewals <RenewalOverdueBadge kind="contact" id={c.id} />
          </TabsTrigger>
          <TabsTrigger value="files">Photos & documents</TabsTrigger>
        </TabsList>
        <TabsContent value="files" className="pt-4">
          <Card>
            <AttachmentsPanel subject="contact" id={c.id} bare />
          </Card>
        </TabsContent>
        <TabsContent value="renewals" className="pt-4">
          <Card>
            {manage && (
              <div className="flex justify-end border-b border-border p-2">
                <Button size="sm" variant="outline" asChild>
                  <Link to={`/contact-renewals/new?contact=${encodeURIComponent(c.id)}`}>Add renewal</Link>
                </Button>
              </div>
            )}
            <SubjectRenewals kind="contact" id={c.id} />
          </Card>
        </TabsContent>
        <TabsContent value="overview" className="grid gap-4 pt-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="py-2">
              <dl>
                <Field label="First Name">{c.first_name}</Field>
                <Field label="Middle Name">{c.middle_name}</Field>
                <Field label="Last Name">{c.last_name}</Field>
                <Field label="Email">{c.email}</Field>
                <Field label="Group">{r.groupPath}</Field>
                <Field label="Employee">{yesNo(r.employee)}</Field>
                <Field label="Operator">{yesNo(r.operator)}</Field>
                <Field label="Technician">{yesNo(r.technician)}</Field>
                {personal ? (
                  <>
                    <Field label="Mobile Phone">{c.mobile_phone}</Field>
                    <Field label="Home Phone">{c.home_phone}</Field>
                    <Field label="Work Phone">{c.work_phone}</Field>
                    <Field label="Other Phone">{c.other_phone}</Field>
                    <Field label="Date of Birth">{c.birth_date ? date(c.birth_date) : null}</Field>
                    <Field label="Address">
                      {[c.street_address, c.street_address_2, c.city, c.region, c.postal_code, country(c.country)]
                        .filter(Boolean)
                        .join(", ") || null}
                    </Field>
                    <Field label="Employee Number">{c.employee_number}</Field>
                    <Field label="Job Title">{c.job_title}</Field>
                    <Field label="Hourly Labor Rate">{c.hourly_labor_rate != null ? `${money(c.hourly_labor_rate)} / h` : null}</Field>
                    <Field label="License Class">{c.license_class}</Field>
                    <Field label="License Number">{c.license_number}</Field>
                    <Field label="License State/Province/Region">{c.license_region}</Field>
                    <Field label="Start Date">{c.start_date ? date(c.start_date) : null}</Field>
                    <Field label="Leave Date">{c.leave_date ? date(c.leave_date) : null}</Field>
                  </>
                ) : (
                  <p className="py-2 text-xs text-muted-foreground">Personal details are shown to admins and fleet managers.</p>
                )}
              </dl>
            </CardContent>
          </Card>
          <div className="grid content-start gap-4">
            <Card>
              <CardHeader>
                <CardTitle>User Access</CardTitle>
              </CardHeader>
              <CardContent className="py-3 text-[13px]">
                {c.user_role ? (
                  <span>
                    Signs in as <strong>{ROLE_LABELS[c.user_role] ?? c.user_role}</strong>.
                  </span>
                ) : (
                  <span className="text-muted-foreground">No sign-in. An admin gives access on the desktop.</span>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Current Vehicle Assignments</CardTitle>
              </CardHeader>
              <Assignments c={c} current onUnassign={manage ? setUnassign : undefined} />
            </Card>
            <p className="text-xs text-muted-foreground">
              {c.source === "fleetio" ? `Imported from Fleetio (no. ${c.fleetio_id}) · ` : ""}Created {dateTime(c.created_at)} · Updated{" "}
              {dateTime(c.updated_at)}
            </p>
          </div>
        </TabsContent>
        <TabsContent value="assignments" className="pt-4">
          <Card>
            <Assignments c={c} current={false} onUnassign={manage ? setUnassign : undefined} />
          </Card>
        </TabsContent>
      </Tabs>
      {unassign && <UnassignFlow row={unassign} onClose={() => setUnassign(null)} />}
    </div>
  );
});
