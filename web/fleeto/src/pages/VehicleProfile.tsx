// Vehicle profile: header, Overview (details and lifecycle) and Meter History tabs.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { observer, useAction, useCount, useRecord, useWindow } from "@vantage-ui/client/react";
import { DataTable, countLabel, sumNote, useServerList } from "@/components/DataTable";
import { ArrowLeft, CircleAlert, ClipboardCheck, Fuel, RefreshCw, UserMinus, UserPlus } from "lucide-react";
import { FailureBadge, VehicleInspections } from "./Inspections";
import { RenewalOverdueBadge, SubjectRenewals } from "./Renewals";
import { canLogFuel, canManage, canPull, canSeeExpenses, canService, useUser } from "@/auth";
import { reminderRow, serviceEntryRow, workOrderRow } from "@/data";
import { ServiceEntryTable, WorkOrderTable } from "@/components/Service";
import { ReminderTable } from "@/components/Reminders";
import { date, dateTime, meter, money, vehicleLine } from "@/lib/format";
import { costPer, economy } from "@/lib/fuel";
import { assignmentRow, expenseRow, fuelRow, issueRow, meterRow, useDb, vehicleRow } from "@/data";
import { FuelTable } from "@/components/FuelTable";
import { CostCard, ExpenseTable, type CostMonth } from "@/components/Expenses";
import { IssueTable } from "@/components/Issues";
import { useExpenseDelete } from "./Expenses";
import { AssignmentTable, type AssignmentRow } from "@/components/AssignmentTable";
import { AssignVehicleButton, UnassignFlow } from "@/components/AssignmentFlows";
import type { Vehicles } from "@/vantage.gen";
import { ErrorNote, Loading, StatusDot, VehicleMark } from "@/components/fleet";
import { MeterTable } from "@/components/MeterTable";
import { AddMeterEntryDialog } from "@/components/AddMeterEntryDialog";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";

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
  const list = useServerList(v.meter_entries, { column: "date", direction: "desc" });
  return (
    <DataTable list={list} noun="readings">
      <MeterTable rows={list.rows.map(meterRow)} loading={!list.settled} error={list.error} showVehicle={false} />
    </DataTable>
  );
});

// chunk 02: the vehicle's assignments, newest first.
const AssignmentsTab = observer(({ v, onUnassign }: { v: Vehicles; onUnassign?: (r: AssignmentRow) => void }) => {
  const list = useServerList(v.assignments, { column: "started_at", direction: "desc" });
  return (
    <DataTable list={list} noun="assignments">
      <AssignmentTable rows={list.rows.map(assignmentRow)} loading={!list.settled} error={list.error} show="contact" onUnassign={onUnassign} />
    </DataTable>
  );
});

// chunk 04: the vehicle's fuel entries with its 90-day averages; its expenses; its cost card.
const FuelTab = observer(({ v }: { v: Vehicles }) => {
  const navigate = useNavigate();
  const list = useServerList(v.fuel_entries, { column: "date", direction: "desc" });
  const rows = list.rows.map((f) => fuelRow(f, v.avg_economy));
  return (
    <>
      <p className="px-4 pt-3 text-[13px] text-muted-foreground">
        Last 90 days: {economy(v.avg_economy, v.meter_unit)} on average, {costPer(v.avg_cost_per_km, v.meter_unit)}. Amber: more than 25% off the average.
      </p>
      <DataTable list={list} noun="fuel entries">
        <FuelTable rows={rows} loading={!list.settled} error={list.error} showVehicle={false} onOpen={(r) => navigate(`/fuel/${encodeURIComponent(r.id)}`)} />
      </DataTable>
    </>
  );
});

const ExpensesTab = observer(({ v }: { v: Vehicles }) => {
  const list = useServerList(v.expense_entries, { column: "date", direction: "desc" });
  const del = useExpenseDelete();
  return (
    <>
      {del.problem && <ErrorNote message={del.problem} />}
      {del.dialog}
      <DataTable list={list} noun="expense entries">
        <ExpenseTable rows={list.rows.map(expenseRow)} loading={!list.settled} error={list.error} showVehicle={false} onDelete={(r, s) => del.run(r, s)} summary={list.all ? countLabel(list, "entries") : null} />
      </DataTable>
      {!list.all && list.settled && list.total > 0 && <p className="px-4 py-2 text-xs text-muted-foreground">{sumNote(list, "entries")}</p>}
    </>
  );
});

function CostSummary({ vehicle }: { vehicle: string }) {
  const db = useDb();
  const [state, setState] = useState<{ months: CostMonth[]; error: string | null; loading: boolean }>({ months: [], error: null, loading: true });
  useEffect(() => {
    let live = true;
    const to = new Date();
    const from = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() - 11, 1));
    void db.run.vehicle_cost_summary
      .start({ vehicle, from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) })
      .done.then((out) => {
        if (!live) return;
        if (!out.ok) return setState({ months: [], error: out.error?.message ?? "Costs can't be read", loading: false });
        setState({ months: ((out.value as { months?: CostMonth[] } | null)?.months ?? []), error: null, loading: false });
      });
    return () => {
      live = false;
    };
  }, [db, vehicle]);
  return <CostCard months={state.months} loading={state.loading} error={state.error} />;
}

// chunk 05: the vehicle's issues, newest first (the server's order; the Status column sorts).
const IssuesTab = observer(({ v }: { v: Vehicles }) => {
  const navigate = useNavigate();
  const list = useServerList(v.issues, { column: "number", direction: "desc" });
  return (
    <DataTable list={list} noun="issues">
      <IssueTable rows={list.rows.map(issueRow)} loading={!list.settled} error={list.error} showVehicle={false} onOpen={(r) => navigate(`/issues/${encodeURIComponent(r.id)}`)} emptyText="No issues reported for this vehicle." />
    </DataTable>
  );
});

// chunks 06/07: the vehicle's reminders (soonest due first), service history and work orders.
const RemindersTab = observer(({ vehicle }: { vehicle: string }) => {
  const db = useDb();
  const navigate = useNavigate();
  const list = useServerList(db.service_reminders.where({ vehicle, active: true }), { column: "next_due_date", direction: "asc" });
  return (
    <DataTable list={list} noun="service reminders">
      <ReminderTable rows={list.rows.map(reminderRow)} loading={!list.settled} error={list.error} showVehicle={false} onOpen={(r) => navigate(`/service-reminders/${encodeURIComponent(r.id)}`)} emptyText="No service reminders for this vehicle." />
    </DataTable>
  );
});

const OverdueBadge = observer(({ vehicle }: { vehicle: string }) => {
  const db = useDb();
  const n = useCount(db.service_reminders.where({ vehicle, status: "overdue", active: true })).count ?? 0;
  return n > 0 ? <Badge tone="danger" className="ml-1.5">{n}</Badge> : null;
});

const ServiceTab = observer(({ vehicle }: { vehicle: string }) => {
  const db = useDb();
  const navigate = useNavigate();
  const list = useServerList(db.service_entries.where({ vehicle }), { column: "completed_at", direction: "desc" });
  return (
    <>
      <DataTable list={list} noun="service entries">
        <ServiceEntryTable rows={list.rows.map(serviceEntryRow)} loading={!list.settled} error={list.error} showVehicle={false} onOpen={(r) => navigate(`/service-history/${encodeURIComponent(r.id)}`)} emptyText="No service recorded for this vehicle." summary={list.all ? countLabel(list, "entries") : null} />
      </DataTable>
      {!list.all && list.settled && list.total > 0 && <p className="px-4 py-2 text-xs text-muted-foreground">{sumNote(list, "entries")}</p>}
    </>
  );
});

const WorkOrdersTab = observer(({ vehicle }: { vehicle: string }) => {
  const db = useDb();
  const navigate = useNavigate();
  const list = useServerList(db.work_orders.where({ vehicle }), { column: "number", direction: "desc" });
  return (
    <DataTable list={list} noun="work orders">
      <WorkOrderTable rows={list.rows.map(workOrderRow)} loading={!list.settled} error={list.error} showVehicle={false} onOpen={(r) => navigate(`/work-orders/${encodeURIComponent(r.id)}`)} emptyText="No work orders for this vehicle." />
    </DataTable>
  );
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
        <VehicleMark name={r.name} photo={r.photo} size="lg" />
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
        <div className="flex flex-wrap gap-2 sm:max-w-[30rem] sm:justify-end">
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
          {canLogFuel(user) && !r.archived && (
            <Button size="sm" variant="outline" asChild>
              <Link to={`/fuel/new?vehicle=${encodeURIComponent(v.id)}`}>
                <Fuel /> Add fuel entry
              </Link>
            </Button>
          )}
          {!r.archived && (
            <Button size="sm" asChild>
              <Link to={`/inspections/start?vehicle=${encodeURIComponent(v.id)}`}>
                <ClipboardCheck /> Start inspection
              </Link>
            </Button>
          )}
          {!r.archived && (
            <Button size="sm" variant="outline" asChild>
              <Link to={`/issues/new?vehicle=${encodeURIComponent(v.id)}`}>
                <CircleAlert /> Report issue
              </Link>
            </Button>
          )}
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
          <TabsTrigger value="issues">
            Issues
            {(v.open_issues ?? 0) > 0 && <Badge tone="warning" className="ml-1.5">{v.open_issues}</Badge>}
          </TabsTrigger>
          {canService(user) && (
            <>
              <TabsTrigger value="reminders">
                Service Reminders
                <OverdueBadge vehicle={v.id} />
              </TabsTrigger>
              <TabsTrigger value="service">Service History</TabsTrigger>
              <TabsTrigger value="work_orders">Work Orders</TabsTrigger>
            </>
          )}
          <TabsTrigger value="fuel">Fuel History</TabsTrigger>
          {canSeeExpenses(user) && <TabsTrigger value="expenses">Expenses</TabsTrigger>}
          <TabsTrigger value="inspections">
            Inspections <FailureBadge vehicle={v.id} />
          </TabsTrigger>
          <TabsTrigger value="renewals">
            Renewals <RenewalOverdueBadge kind="vehicle" id={v.id} />
          </TabsTrigger>
          <TabsTrigger value="files">Photos & documents</TabsTrigger>
        </TabsList>
        <TabsContent value="files" className="pt-4">
          <Card>
            <AttachmentsPanel subject="vehicle" id={v.id} bare />
          </Card>
        </TabsContent>
        <TabsContent value="inspections" className="pt-4">
          <Card>
            <VehicleInspections vehicle={v.id} />
          </Card>
        </TabsContent>
        <TabsContent value="renewals" className="pt-4">
          <Card>
            {canManage(user) && (
              <div className="flex justify-end border-b border-border p-2">
                <Button size="sm" variant="outline" asChild>
                  <Link to={`/vehicle-renewals/new?vehicle=${encodeURIComponent(v.id)}`}>Add renewal</Link>
                </Button>
              </div>
            )}
            <SubjectRenewals kind="vehicle" id={v.id} />
          </Card>
        </TabsContent>
        {canService(user) && (
          <>
            <TabsContent value="reminders" className="pt-4">
              <Card>
                <RemindersTab vehicle={v.id} />
              </Card>
            </TabsContent>
            <TabsContent value="service" className="pt-4">
              <Card>
                <ServiceTab vehicle={v.id} />
              </Card>
            </TabsContent>
            <TabsContent value="work_orders" className="pt-4">
              <Card>
                <WorkOrdersTab vehicle={v.id} />
              </Card>
            </TabsContent>
          </>
        )}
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
            {canSeeExpenses(user) && (
              <Card>
                <CardHeader>
                  <CardTitle>Cost, last 12 months</CardTitle>
                </CardHeader>
                <CostSummary vehicle={v.id} />
              </Card>
            )}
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
        <TabsContent value="issues" className="pt-4">
          <Card>
            <IssuesTab v={v} />
          </Card>
        </TabsContent>
        <TabsContent value="fuel" className="pt-4">
          <Card>
            <FuelTab v={v} />
          </Card>
        </TabsContent>
        {canSeeExpenses(user) && (
          <TabsContent value="expenses" className="pt-4">
            <Card>
              <ExpensesTab v={v} />
            </Card>
          </TabsContent>
        )}
      </Tabs>
      {unassign && <UnassignFlow row={unassign} currentMeter={r.meter} onClose={() => setUnassign(null)} />}
    </div>
  );
});
