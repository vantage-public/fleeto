// Vehicle List: quick filters, search and the All / Archived tabs are all server-side
// conditions; ↑ ↓ move, Enter opens, `/` focuses the search.
import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import { Eye, Search } from "lucide-react";
import { useDb, vehicleRow } from "@/data";
import { canManage, useUser } from "@/auth";
import { PageHeader, QuickFilter } from "@/components/fleet";
import { VehicleTable, type VehicleRow } from "@/components/VehicleTable";
import { AssignVehicleButton } from "@/components/AssignmentFlows";
import type { MenuItems } from "@/components/ui/menu";
import { DataTable, useServerList } from "@/components/DataTable";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const VehicleList = observer(() => {
  const db = useDb();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const t = params.get("tab");
  const tab = t === "archived" || t === "assigned" || t === "unassigned" ? t : "all";
  const status = params.get("status") ?? "";
  const type = params.get("type") ?? "";
  const group = params.get("group") ?? "";
  const [q, setQ] = useState(params.get("q") ?? "");
  const searchBox = useRef<HTMLInputElement>(null);
  const user = useUser();
  const [assignFor, setAssignFor] = useState<string | null>(null);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const where: Record<string, unknown> = { is_archived: tab === "archived" };
  // chunk 02: Fleetio's Assigned / Unassigned tabs (the current operator, computed on the server)
  if (tab === "assigned") where.is_assigned = true;
  if (tab === "unassigned") where.is_assigned = false;
  if (status) where.status = status;
  if (type) where.vehicle_type = type;
  if (group) where.group = group;
  const term = q.trim().toLowerCase();
  if (term) where.search_text = { like: term };
  const list = useServerList(db.vehicles.where(where), { column: "name", direction: "asc" });
  const rows = list.rows.map(vehicleRow);

  const statuses = useCollection(db.vehicle_statuses.all).items;
  const types = useCollection(db.vehicle_types.all).items;
  const groups = useCollection(db.vehicle_groups.all).items;

  return (
    <div>
      <PageHeader title="Vehicles" />
      <div className="px-4 md:px-6">
        <Tabs value={tab} onValueChange={(v) => set("tab", v === "all" ? "" : v)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="assigned">Assigned</TabsTrigger>
            <TabsTrigger value="unassigned">Unassigned</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2 py-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={searchBox}
              type="search"
              aria-label="Search name, VIN or plate"
              placeholder="Search name, VIN or plate  ( / )"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
              }}
              className="h-8 w-full rounded-md border border-border bg-card pr-2 pl-8 text-[13px]"
            />
          </div>
          <QuickFilter
            label="Status"
            value={status}
            onChange={(v) => set("status", v)}
            options={statuses.map((s) => ({ value: s.id, label: s.name ?? s.id }))}
          />
          <QuickFilter
            label="Type"
            value={type}
            onChange={(v) => set("type", v)}
            options={types.map((s) => ({ value: s.id, label: s.name ?? s.id }))}
          />
          <QuickFilter
            label="Group"
            value={group}
            onChange={(v) => set("group", v)}
            options={groups.map((s) => ({ value: s.id, label: s.path ?? s.name ?? s.id }))}
          />
        </div>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="vehicles" search={searchBox} onOpen={(v) => navigate(`/vehicles/${encodeURIComponent(v.id)}`)}>
        <VehicleTable
          rows={rows}
          loading={!list.settled}
          error={list.error}
          onOpen={(r) => navigate(`/vehicles/${encodeURIComponent(r.id)}`)}
          menu={vehicleMenu}
          onAssign={canManage(user) ? (r) => setAssignFor(r.id) : undefined}
          emptyText={
            tab === "archived" ? "No archived vehicles." : tab === "assigned" ? "No vehicle has an operator right now." : "No vehicles match these filters."
          }
        />
        </DataTable>
      </div>
      {assignFor && <AssignVehicleButton key={assignFor} vehicle={assignFor} open onOpenChange={(o) => !o && setAssignFor(null)} />}
    </div>
  );
});

// Fleetio's Vehicle List row "…": View, Edit, Archive. Fleeto has no vehicle edit or archive on
// the web yet (UI parity part 2), so View is the one item for now.
export function vehicleMenu(r: VehicleRow): MenuItems {
  return [{ label: "View", icon: Eye, to: `/vehicles/${encodeURIComponent(r.id)}` }];
}
