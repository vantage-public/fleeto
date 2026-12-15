// Chunk 12: the home at `/`, by role (agents/chunks/12-dashboard/notes/dashboard.md).
// Admin and manager: the fleet overview. Technician: My work. Driver: My vehicles with the
// phone buttons. Every count is the count of the list it opens, with the same filter; the role
// rule narrows each one for a group-limited manager, with no extra code here.
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { observer, useCollection, useCount, useWindow } from "@vantage-ui/client/react";
import { ClipboardCheck, CircleAlert, Fuel } from "lucide-react";
import { useUser } from "@/auth";
import { useDb, workOrderRow } from "@/data";
import { PageHeader, QuickFilter } from "@/components/fleet";
import { AssignmentSplit, CostBars, CountCard, StatTile, StatusBreakdown, type StatusLine } from "@/components/Dashboard";
import { WorkOrderTable } from "@/components/Service";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { money0, money2, monthlyStack } from "@/lib/report";
import { MyVehicles } from "./MyVehicles";

export const Home = observer(() => {
  const role = useUser()?.role;
  if (role === "driver") return <DriverHome />;
  if (role === "technician") return <MyWork />;
  return <FleetOverview />;
});

/** The groups a picked group stands for: itself and its subgroups (by path). */
function useGroupIds(group: string): string[] | null {
  const db = useDb();
  const groups = useCollection(db.vehicle_groups.all).items;
  if (!group) return null;
  const top = groups.find((g) => g.id === group);
  if (!top) return [group];
  const path = top.path ?? top.name ?? "";
  return groups.filter((g) => g.id === group || (g.path ?? "").startsWith(`${path} / `)).map((g) => g.id);
}

const FleetOverview = observer(() => {
  const db = useDb();
  const user = useUser();
  const [group, setGroup] = useState("");
  const groups = useCollection(db.vehicle_groups.all).items;
  const ids = useGroupIds(group);
  const vg = ids ? { "vehicle.group": { in: ids } } : {};
  const qs = group ? `&group=${encodeURIComponent(group)}` : "";

  const open = useCount(db.issues.where({ status: "open", ...vg }));
  const overdue = useCount(db.issues.where({ status: "open", is_overdue: true, ...vg }));
  const srOverdue = useCount(db.service_reminders.where({ status: "overdue", ...vg }));
  const srSoon = useCount(db.service_reminders.where({ status: "due_soon", ...vg }));
  // renewals and inspection failures have no group filter in the API: fleet-wide (the role
  // rule still narrows them for a limited manager)
  const rnOverdue = useCount(db.renewals.where({ status: "overdue" }));
  const rnSoon = useCount(db.renewals.where({ status: "due_soon" }));
  const rnVehicle = useCount(db.renewals.where({ status: { in: ["overdue", "due_soon"] }, applies_to: "vehicle" }));
  const rnContact = useCount(db.renewals.where({ status: { in: ["overdue", "due_soon"] }, applies_to: "contact" }));
  const failures = useCount(db.inspection_answers.where({ failure_status: "needs_action" }));
  const vgVehicle = ids ? { group: { in: ids } } : {};
  const assigned = useCount(db.vehicles.where({ is_archived: false, is_assigned: true, ...vgVehicle }));
  const unassigned = useCount(db.vehicles.where({ is_archived: false, is_assigned: false, ...vgVehicle }));

  const statusRows = useCollection(db.fleet_status_counts.where(ids ? { group: { in: ids } } : {}).sort("status", "asc"));
  const lines = new Map<string, StatusLine>();
  for (const r of statusRows.items) {
    const id = r.status.id ?? "";
    const l = lines.get(id) ?? { id, name: r.status_name ?? id, color: r.status_color, count: 0, to: `/vehicles?status=${encodeURIComponent(id)}${qs}` };
    l.count += r.vehicles ?? 0;
    lines.set(id, l);
  }

  const cost = useCollection(db.group_cost_months.where(ids ? { group: { in: ids } } : {}).sort("month", "asc"));
  const months = monthlyStack(cost.items.map((c) => ({ month: c.month, fuel_cost: c.fuel_cost, service_cost: c.service_cost, other_cost: c.other_cost, distance: c.distance })));
  // the last complete month: the one before the current (partial) month
  const last = months.length >= 2 ? months[months.length - 2]! : null;
  const lastTotal = last ? last.fuel + last.service + last.other : null;
  const perKm = last && last.distance >= 1 && lastTotal != null ? lastTotal / last.distance : null;

  return (
    <div className="grid gap-4 px-4 pb-8 md:px-6">
      <PageHeader title="Fleet overview">
        {!user?.limited && (
          <QuickFilter label="Group" value={group} onChange={setGroup} options={groups.map((g) => ({ value: g.id, label: g.path ?? g.name ?? g.id }))} />
        )}
      </PageHeader>
      <section aria-labelledby="attention" className="grid gap-3">
        <h2 id="attention" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Needs attention
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <CountCard
            title="Open issues"
            error={open.error}
            items={[
              { label: "Open", value: open.count, to: `/issues?tab=open${qs}` },
              { label: "Overdue", value: overdue.count, to: `/issues?tab=overdue${qs}` },
            ]}
          />
          <CountCard
            title="Service reminders"
            error={srOverdue.error}
            items={[
              { label: "Overdue", value: srOverdue.count, to: `/service-reminders?tab=overdue${qs}` },
              { label: "Due soon", value: srSoon.count, to: `/service-reminders?tab=due_soon${qs}` },
            ]}
          />
          <CountCard
            title="Renewals"
            error={rnOverdue.error}
            items={[
              { label: "Overdue", value: rnOverdue.count, to: "/vehicle-renewals?tab=overdue" },
              { label: "Due soon", value: rnSoon.count, to: "/vehicle-renewals?tab=due_soon" },
            ]}
            sub={`${rnVehicle.count ?? "…"} for vehicles · ${rnContact.count ?? "…"} for contacts${group ? " · all groups" : ""}`}
          />
          <CountCard
            title="Inspection failures"
            error={failures.error}
            items={[{ label: "To review", value: failures.count, to: "/inspections/failures?tab=needs_action" }]}
            sub={group ? "all groups" : undefined}
          />
        </div>
      </section>
      <section aria-labelledby="fleet" className="grid gap-3">
        <h2 id="fleet" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Fleet
        </h2>
        <div className="grid gap-3 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Vehicle status</CardTitle>
            </CardHeader>
            <StatusBreakdown rows={[...lines.values()]} loading={statusRows.loadState === "loading"} error={statusRows.error} />
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Vehicle assignments</CardTitle>
            </CardHeader>
            <AssignmentSplit assigned={assigned.count} unassigned={unassigned.count} />
          </Card>
        </div>
      </section>
      <section aria-labelledby="cost" className="grid gap-3">
        <h2 id="cost" className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Cost
        </h2>
        <div className="grid gap-3 lg:grid-cols-[1fr_16rem]">
          <Card>
            <CardHeader>
              <CardTitle>Cost per month, last 6 months</CardTitle>
            </CardHeader>
            <CostBars months={months} loading={cost.loadState === "loading"} error={cost.error} />
          </Card>
          <div className="grid content-start gap-3">
            <StatTile label={`Last month${last ? ` (${last.label})` : ""}`} value={money0(lastTotal)} />
            <StatTile label="Cost per km, last month" value={perKm == null ? "—" : money2(perKm)} sub={last ? `${Math.round(last.distance).toLocaleString("en-GB")} km driven` : undefined} />
            <Link to="/reports" className="text-[13px] text-brand hover:underline">
              Open the reports →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
});

const MyWork = observer(() => {
  const db = useDb();
  const navigate = useNavigate();
  const me = useUser()?.contact ?? "";
  const who = me || "-";
  const wos = useCount(db.work_orders.where({ assigned_to: who, is_completed: false }));
  const issues = useCount(db.issues.where({ status: "open", assignee_ids: { like: who.replace(/^contact:/, "") } }));
  const overdue = useCount(db.service_reminders.where({ status: "overdue" }));
  const list = useWindow(db.work_orders.where({ assigned_to: who, is_completed: false }).sort("issued_at", "desc"), 0, 10);
  const rows = list.items.flatMap((w) => (w ? [workOrderRow(w)] : []));
  return (
    <div className="grid gap-4 px-4 pb-8 md:px-6">
      <PageHeader title="My work" />
      <div className="grid gap-3 sm:grid-cols-3">
        <CountCard title="Work orders assigned to me" error={wos.error} items={[{ label: "Open", value: wos.count, to: "/my-work-orders" }]} />
        <CountCard title="Issues assigned to me" error={issues.error} items={[{ label: "Open", value: issues.count, to: `/issues?tab=open&assignee=${encodeURIComponent(who)}` }]} />
        <CountCard title="Service reminders" error={overdue.error} items={[{ label: "Overdue", value: overdue.count, to: "/service-reminders?tab=overdue" }]} sub="whole fleet" />
      </div>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>My open work orders</CardTitle>
          <Link to="/my-work-orders" className="text-[13px] text-brand hover:underline">
            View all
          </Link>
        </CardHeader>
        <WorkOrderTable
          rows={rows}
          loading={!list.settled}
          error={list.error}
          onOpen={(r) => navigate(`/work-orders/${encodeURIComponent(r.id)}`)}
          emptyText={me ? "Nothing assigned to you right now." : "Your sign-in isn't linked to a contact yet. Ask an admin."}
        />
      </Card>
    </div>
  );
});

const DriverHome = observer(() => {
  const db = useDb();
  const me = useUser()?.contact ?? "";
  const mine = useWindow(db.vehicles.where({ current_operator: me || "-" }).sort("name", "asc"), 0, 2).items.filter(Boolean);
  // preselect the vehicle when the driver has exactly one
  const v = mine.length === 1 ? `?vehicle=${encodeURIComponent(mine[0]!.id)}` : "";
  return (
    <div>
      <div className="grid grid-cols-3 gap-2 px-4 pt-4 md:px-6">
        <Button asChild size="lg" className="h-16 flex-col gap-1">
          <Link to={`/fuel/new${v}`}>
            <Fuel /> Add fuel
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="h-16 flex-col gap-1">
          <Link to={`/issues/new${v}`}>
            <CircleAlert /> Report issue
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="h-16 flex-col gap-1">
          <Link to={`/inspections/start${v}`}>
            <ClipboardCheck /> Start inspection
          </Link>
        </Button>
      </div>
      <MyVehicles onHome />
    </div>
  );
});
