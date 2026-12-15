// Vehicle List: quick filters, search and the All / Archived tabs are all server-side
// conditions; ↑ ↓ move, Enter opens, `/` focuses the search.
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { observer, useCollection, useWindow } from "@vantage-ui/client/react";
import { Search } from "lucide-react";
import { useDb, vehicleRow } from "@/data";
import { PageHeader, QuickFilter } from "@/components/fleet";
import { VehicleTable } from "@/components/VehicleTable";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const PAGE = 200;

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
  const [selected, setSelected] = useState(0);
  const searchBox = useRef<HTMLInputElement>(null);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
    setSelected(0);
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
  const page = useWindow(db.vehicles.where(where).sort("name", "asc"), 0, PAGE);
  const rows = page.items.flatMap((v) => (v ? [vehicleRow(v)] : []));

  const statuses = useCollection(db.vehicle_statuses.all).items;
  const types = useCollection(db.vehicle_types.all).items;
  const groups = useCollection(db.vehicle_groups.all).items;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      const typing = t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA";
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchBox.current?.focus();
        return;
      }
      if (typing && e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Enter") return;
      if (typing && t !== searchBox.current) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelected((s) => Math.min(s + 1, rows.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelected((s) => Math.max(s - 1, 0));
      } else if (e.key === "Enter" && rows[selected]) {
        e.preventDefault();
        navigate(`/vehicles/${encodeURIComponent(rows[selected]!.id)}`);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div>
      <PageHeader title="Vehicles">
        <span className="text-xs text-muted-foreground">
          {page.lengthExact ? `${page.length} vehicles` : page.settled ? `${rows.length}+ vehicles` : ""}
        </span>
      </PageHeader>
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
                setSelected(0);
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
        <VehicleTable
          rows={rows}
          loading={!page.settled}
          error={page.error}
          selected={selected}
          onSelect={setSelected}
          onOpen={(r) => navigate(`/vehicles/${encodeURIComponent(r.id)}`)}
          emptyText={
            tab === "archived" ? "No archived vehicles." : tab === "assigned" ? "No vehicle has an operator right now." : "No vehicles match these filters."
          }
        />
      </div>
      <p className="hidden px-6 py-3 text-xs text-muted-foreground md:block">↑ ↓ to move, Enter to open, / to search</p>
    </div>
  );
});
