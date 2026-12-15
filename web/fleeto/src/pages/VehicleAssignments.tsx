// Vehicle Assignments (chunk 02): Fleetio's scheduler as a week or month timeline, plus a
// List view (our addition). Filters and the window are server-side conditions; "Add
// Assignment" for admins and managers.
import { useState } from "react";
import { useSearchParams } from "react-router";
import { observer, useCollection, useWindow } from "@vantage-ui/client/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { canManage, useUser } from "@/auth";
import { assignmentRow, useDb } from "@/data";
import { PageHeader, QuickFilter } from "@/components/fleet";
import { AssignmentTable, type AssignmentRow } from "@/components/AssignmentTable";
import { AssignmentTimeline, windowOf } from "@/components/AssignmentTimeline";
import { AssignVehicleButton, UnassignFlow } from "@/components/AssignmentFlows";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const VehicleAssignments = observer(() => {
  const db = useDb();
  const user = useUser();
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "list" ? "list" : "timeline";
  const span = params.get("span") === "month" ? "month" : "week";
  const vehicle = params.get("vehicle") ?? "";
  const current = params.get("current") === "1";
  const [anchor, setAnchor] = useState(new Date());
  const [unassign, setUnassign] = useState<AssignmentRow | null>(null);
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const where: Record<string, unknown> = {};
  if (vehicle) where.vehicle = vehicle;
  if (current) where.is_current = true;
  // The scheduler lists vehicles A–Z; the list shows the newest first. Both orders are the server's.
  const ordered =
    view === "timeline"
      ? db.vehicle_assignments.where(where).sort("vehicle.name", "asc")
      : db.vehicle_assignments.where(where).sort("started_at", "desc");
  const page = useWindow(ordered, 0, 500);
  const rows = page.items.flatMap((a) => (a ? [assignmentRow(a)] : []));
  const vehicles = useCollection(db.vehicles.where({ is_archived: false }).sort("name", "asc").limit(500)).items;
  const w = windowOf(anchor, span);
  const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const step = (dir: number) => {
    const d = new Date(anchor);
    if (span === "week") d.setDate(d.getDate() + dir * 7);
    else d.setMonth(d.getMonth() + dir);
    setAnchor(d);
  };

  return (
    <div>
      <PageHeader title="Vehicle Assignments">{canManage(user) && <AssignVehicleButton />}</PageHeader>
      <div className="px-4 md:px-6">
        <Tabs value={view} onValueChange={(v) => set("view", v === "list" ? "list" : "")}>
          <TabsList>
            <TabsTrigger value="timeline">Scheduler</TabsTrigger>
            <TabsTrigger value="list">List</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2 py-3">
          {view === "timeline" && (
            <>
              <Button size="sm" variant="outline" onClick={() => setAnchor(new Date())}>
                Today
              </Button>
              <Button size="icon" variant="ghost" aria-label="Earlier" onClick={() => step(-1)}>
                <ChevronLeft />
              </Button>
              <Button size="icon" variant="ghost" aria-label="Later" onClick={() => step(1)}>
                <ChevronRight />
              </Button>
              <span className="text-[13px] font-medium">
                {fmt.format(w.from)} – {fmt.format(new Date(w.to.getTime() - 1))}
              </span>
              <select
                aria-label="Period"
                className="h-8 rounded-md border border-border bg-card px-2 text-[13px]"
                value={span}
                onChange={(e) => set("span", e.target.value === "month" ? "month" : "")}
              >
                <option value="week">Week</option>
                <option value="month">Month</option>
              </select>
            </>
          )}
          <QuickFilter
            label="Vehicle"
            value={vehicle}
            onChange={(v) => set("vehicle", v)}
            options={vehicles.map((v) => ({ value: v.id, label: v.name ?? v.id }))}
          />
          <label className="flex items-center gap-1.5 text-[13px]">
            <input type="checkbox" checked={current} onChange={(e) => set("current", e.target.checked ? "1" : "")} />
            Current only
          </label>
        </div>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        {view === "timeline" ? (
          <AssignmentTimeline rows={rows} from={w.from} to={w.to} days={w.days} loading={!page.settled} error={page.error} />
        ) : (
          <AssignmentTable
            rows={rows}
            loading={!page.settled}
            error={page.error}
            onUnassign={canManage(user) ? setUnassign : undefined}
          />
        )}
      </div>
      {unassign && <UnassignFlow row={unassign} onClose={() => setUnassign(null)} />}
    </div>
  );
});
