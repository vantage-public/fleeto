// Vehicle profile: header, Overview (details and lifecycle) and Meter History tabs.
import { useMemo, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { observer, useAction, useRecord, useWindow } from "@vantage-ui/client/react";
import { ArrowLeft, RefreshCw, UserMinus, UserPlus } from "lucide-react";
import { canManage, canPull, useUser } from "@/auth";
import { date, dateTime, meter, money, vehicleLine } from "@/lib/format";
import { assignmentRow, meterRow, useDb, vehicleRow } from "@/data";
import { AssignmentTable, type AssignmentRow } from "@/components/AssignmentTable";
import { AssignVehicleButton, UnassignFlow } from "@/components/AssignmentFlows";
import type { Vehicles } from "@/vantage.gen";
import { ErrorNote, Loading, StatusDot, VehicleMark } from "@/components/fleet";
import { MeterTable } from "@/components/MeterTable";
import { AddMeterEntryDialog } from "@/components/AddMeterEntryDialog";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-2 border-b border-border py-1.5 last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children ?? "—"}</dd>
    </div>
  );
}

const OWNERSHIP: Record<string, string> = { owned: "Owned", leased: "Leased", rented: "Rented", customer: "Customer" };

const MeterHistoryTab = observer(({ v }: { v: Vehicles }) => {
  const page = useWindow(v.meter_entries.sort("date", "desc"), 0, 100);
  const rows = page.items.flatMap((m) => (m ? [meterRow(m)] : []));
  return <MeterTable rows={rows} loading={!page.settled} error={page.error} showVehicle={false} />;
});

// chunk 02: the vehicle's assignments, newest first.
const AssignmentsTab = observer(({ v, onUnassign }: { v: Vehicles; onUnassign?: (r: AssignmentRow) => void }) => {
  const page = useWindow(v.assignments.sort("started_at", "desc"), 0, 100);
  const rows = page.items.flatMap((a) => (a ? [assignmentRow(a)] : []));
  return <AssignmentTable rows={rows} loading={!page.settled} error={page.error} show="contact" onUnassign={onUnassign} />;
});

// chunk 02: the current assignment as a row, for "Unassign" in the header.
const CurrentAssignment = observer(({ v, onUnassign }: { v: Vehicles; onUnassign: (r: AssignmentRow) => void }) => {
  const page = useWindow(v.assignments.where({ is_current: true }).sort("started_at", "desc"), 0, 1);
  const a = page.items[0];
  if (!a) return null;
  return (
    <Button size="sm" variant="outline" onClick={() => onUnassign(assignmentRow(a))}>
      <UserMinus /> Unassign
    </Button>
  );
});

const PullButton = observer(({ v }: { v: Vehicles }) => {
  const [done, setDone] = useState<string | null>(null);
  const pull = useAction(() => v.pull_vehicle());
  if (!v.$actions.includes("pull_vehicle")) return null;
  return (
    <span className="inline-flex items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={pull.pending}
        onClick={async () => {
          setDone(null);
          const r = await pull.run();
          if (r.ok) setDone("Pulled from Fleetio");
        }}
      >
        <RefreshCw className={pull.pending ? "animate-spin" : undefined} /> {pull.pending ? "Pulling…" : "Pull from Fleetio"}
      </Button>
      {pull.error && (
        <span role="alert" className="text-xs text-red-700">
          {pull.error.message}
        </span>
      )}
      {done && !pull.pending && <span className="text-xs text-green-700">{done}</span>}
    </span>
  );
});

export const VehicleProfile = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const ref = useMemo(() => db.vehicles.ref(id), [db, id]);
  const { value: v, status, error } = useRecord(ref);
  const [unassign, setUnassign] = useState<AssignmentRow | null>(null);

  if (status === "error") return <ErrorNote message={error ?? "This vehicle can't be opened"} />;
  if (status === "missing") return <ErrorNote message={`No vehicle ${id}`} />;
  if (!v) return <Loading label="Loading vehicle…" />;
  const r = vehicleRow(v);

  return (
    <div className="p-4 md:p-6">
      <Link to="/vehicles" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Vehicles
      </Link>
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center">
        <VehicleMark name={r.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold">
            {r.name}
            {r.archived && <Badge>Archived</Badge>}
          </h1>
          <div className="text-muted-foreground">
            {vehicleLine(r)} · {r.typeName ?? "No type"}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <StatusDot name={r.statusName} color={r.statusColor} />
            <span className="tabular-nums">{meter(r.meter, r.meterUnit)}</span>
            <span className="text-muted-foreground">{r.groupPath}</span>
            <span>
              Operator:{" "}
              {r.operatorId ? (
                <Link to={`/contacts/${encodeURIComponent(r.operatorId)}`} className="font-medium text-brand hover:underline">
                  {r.operator}
                </Link>
              ) : (
                <span className="text-muted-foreground">Unassigned</span>
              )}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canPull(user) && <PullButton v={v} />}
          {canManage(user) && !r.archived && (r.operatorId ? (
            <CurrentAssignment v={v} onUnassign={setUnassign} />
          ) : (
            <AssignVehicleButton
              vehicle={v.id}
              trigger={
                <Button size="sm" variant="outline">
                  <UserPlus /> Assign
                </Button>
              }
            />
          ))}
          <AddMeterEntryDialog
            unit={r.meterUnit}
            current={r.meter}
            onSubmit={async (input) => {
              const res = await v.add_meter_entry(input);
              return res.ok ? null : res.error.message;
            }}
          />
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="meter">Meter History</TabsTrigger>
          <TabsTrigger value="assignments">Vehicle Assignments</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="grid gap-4 pt-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="py-2">
              <dl>
                <Field label="Name">{v.name}</Field>
                <Field label="Year / make / model">{vehicleLine(r)}</Field>
                <Field label="Trim">{v.trim}</Field>
                <Field label="VIN">
                  <span className="font-mono text-xs">{v.vin}</span>
                </Field>
                <Field label="License plate">{v.license_plate}</Field>
                <Field label="Registration state">{v.registration_state}</Field>
                <Field label="Colour">{v.color}</Field>
                <Field label="Ownership">{v.ownership ? OWNERSHIP[v.ownership] : null}</Field>
                <Field label="Type">{r.typeName}</Field>
                <Field label="Fuel type">{v["fuel_type.name"]}</Field>
                <Field label="Group">{r.groupPath}</Field>
                <Field label="Operator">{r.operator || null}</Field>
                <Field label="Status">
                  <StatusDot name={r.statusName} color={r.statusColor} />
                </Field>
              </dl>
            </CardContent>
          </Card>
          <div className="grid content-start gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Meter</CardTitle>
              </CardHeader>
              <CardContent className="py-2">
                <dl>
                  <Field label="Current meter">{meter(v.current_meter, v.meter_unit)}</Field>
                  <Field label="Last reading">{date(v.current_meter_date)}</Field>
                  {v.secondary_meter_unit === "hr" && <Field label="Secondary meter">{meter(v.secondary_meter, "hr")}</Field>}
                </dl>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Lifecycle</CardTitle>
              </CardHeader>
              <CardContent className="py-2">
                <dl>
                  <Field label="In service">
                    {date(v.in_service_date)}
                    {v.in_service_meter != null && ` · ${meter(v.in_service_meter, v.meter_unit)}`}
                  </Field>
                  <Field label="Est. service life">
                    {v.estimated_service_months != null ? `${v.estimated_service_months} months` : null}
                  </Field>
                  <Field label="Est. replacement at">
                    {v.estimated_replacement_meter != null ? meter(v.estimated_replacement_meter, v.meter_unit) : null}
                  </Field>
                  <Field label="Est. resale price">{v.estimated_resale_price != null ? money(v.estimated_resale_price) : null}</Field>
                  <Field label="Out of service">
                    {v.out_of_service_date
                      ? `${date(v.out_of_service_date)}${v.out_of_service_meter != null ? ` · ${meter(v.out_of_service_meter, v.meter_unit)}` : ""}`
                      : null}
                  </Field>
                </dl>
              </CardContent>
            </Card>
            {v.source === "fleetio" && (
              <p className="text-xs text-muted-foreground">
                Imported from Fleetio (no. {v.fleetio_id}), last synced {dateTime(v.fleetio_synced_at)}.
              </p>
            )}
          </div>
        </TabsContent>
        <TabsContent value="meter" className="pt-4">
          <Card>
            <MeterHistoryTab v={v} />
          </Card>
        </TabsContent>
        <TabsContent value="assignments" className="pt-4">
          <Card>
            <AssignmentsTab v={v} onUnassign={canManage(user) ? setUnassign : undefined} />
          </Card>
        </TabsContent>
      </Tabs>
      {unassign && <UnassignFlow row={unassign} currentMeter={r.meter} onClose={() => setUnassign(null)} />}
    </div>
  );
});
