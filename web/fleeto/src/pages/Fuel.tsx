// Fuel History (list, filters, totals), a fuel entry's page (figures vs. the vehicle's average,
// comments) and the add / edit form (phone first for drivers). Writes: save_fuel_entry,
// delete_fuel_entry, add_comment; the server checks every role.
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useAction, useCollection, useRecord } from "@vantage-ui/client/react";
import { DataTable, useListKeys, useServerList } from "@/components/DataTable";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { canLogFuel, canManage, useUser } from "@/auth";
import { fuelRow, timelineItem, useDb, vehicleOption } from "@/data";
import { dateTime, meter, toLocalInput } from "@/lib/format";
import { costPer, economy, eur2, eur3, fullId, litres, offAverage, vendorLabel } from "@/lib/fuel";
import { cn } from "@/lib/utils";
import type { FuelEntries } from "@/vantage.gen";
import { ErrorNote, Loading, PageHeader, QuickFilter } from "@/components/fleet";
import { FuelTable, fuelTotals } from "@/components/FuelTable";
import { FuelEntryForm, emptyFuel, fuelArgs, type FuelValues, type VehicleOption } from "@/components/FuelEntryForm";
import { Timeline } from "@/components/Timeline";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

/** Vehicles for pickers: not archived; the person's own (current assignment) first. */
export function useVehicleOptions(): VehicleOption[] {
  const db = useDb();
  const user = useUser();
  const all = useCollection(db.vehicles.where({ is_archived: false }).sort("name", "asc")).items;
  return useMemo(() => {
    const mine = (v: (typeof all)[number]) => !!user?.contact && v.current_operator === user.contact;
    return [...all.filter(mine), ...all.filter((v) => !mine(v))].map((v) => {
      const o = vehicleOption(v);
      return mine(v) ? { ...o, label: `${o.label} (mine)` } : o;
    });
  }, [all, user?.contact]);
}

export const FuelList = observer(() => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const from = params.get("from") ?? daysAgo(30);
  const to = params.get("to") ?? "";
  const vehicle = params.get("vehicle") ?? "";
  const group = params.get("group") ?? "";
  const vendor = params.get("vendor") ?? "";
  const fuelType = params.get("fuel_type") ?? "";
  const flag = params.get("flag") ?? "";
  const [selected, setSelected] = useState(0);
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
    setSelected(0);
  };

  const where: Record<string, unknown> = {};
  const range: Record<string, string> = {};
  if (from) range.gte = `${from}T00:00:00Z`;
  if (to) range.lte = `${to}T23:59:59Z`;
  if (from || to) where.date = range;
  if (vehicle) where.vehicle = vehicle;
  if (group) where["vehicle.group"] = group;
  if (vendor) where.vendor = vendor;
  if (fuelType) where.fuel_type = fuelType;
  if (flag) where[flag] = true;
  const list = useServerList(db.fuel_entries.where(where), { column: "date", direction: "desc" });
  const rows = list.rows.map((f) => fuelRow(f));
  // The API has no sums over a filter (FEEDBACK.md "No aggregates over the API"): the entry
  // count covers every match, the sums only the rows on screen, and say so when paged.
  const sum = fuelTotals(rows);
  const partial = list.hasPrev || list.hasNext;

  const vehicles = useVehicleOptions();
  const groups = useCollection(db.vehicle_groups.all).items;
  const vendors = useCollection(db.vendors.where({ is_fuel: true }).sort("name", "asc")).items;
  const types = useCollection(db.fuel_types.all).items;

  useListKeys({ list, count: rows.length, selected, setSelected, onOpen: (i) => navigate(`/fuel/${encodeURIComponent(rows[i]!.id)}`) });

  return (
    <div>
      <PageHeader title="Fuel History">
        {canLogFuel(user) && (
          <Button size="sm" onClick={() => navigate("/fuel/new")}>
            <Plus /> Add fuel entry
          </Button>
        )}
      </PageHeader>
      <div className="flex flex-wrap items-center gap-2 px-4 pb-3 md:px-6">
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          From
          <input type="date" aria-label="From" value={from} onChange={(e) => set("from", e.target.value)} className="h-8 rounded-md border border-border bg-card px-2 text-[13px] text-foreground" />
        </label>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          to
          <input type="date" aria-label="To" value={to} onChange={(e) => set("to", e.target.value)} className="h-8 rounded-md border border-border bg-card px-2 text-[13px] text-foreground" />
        </label>
        <QuickFilter label="Vehicle" value={vehicle} onChange={(v) => set("vehicle", v)} options={vehicles} />
        <QuickFilter label="Group" value={group} onChange={(v) => set("group", v)} options={groups.map((g) => ({ value: g.id, label: g.path ?? g.name ?? g.id }))} />
        <QuickFilter label="Vendor" value={vendor} onChange={(v) => set("vendor", v)} options={vendors.map((v) => ({ value: v.id, label: vendorLabel(v) }))} />
        <QuickFilter label="Fuel type" value={fuelType} onChange={(v) => set("fuel_type", v)} options={types.map((t) => ({ value: t.id, label: t.name ?? t.id }))} />
        <QuickFilter
          label="Flags"
          value={flag}
          onChange={(v) => set("flag", v)}
          options={[
            { value: "is_personal", label: "Personal" },
            { value: "is_partial", label: "Partial" },
            { value: "is_reset", label: "Reset" },
          ]}
        />
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1 px-4 pb-2 text-[13px] md:px-6" aria-label="Totals">
        <span>
          <span className="text-muted-foreground">Entries</span> <span className="font-medium tabular-nums">{list.exact ? list.total : `${list.total}+`}</span>
        </span>
        {partial && <span className="text-muted-foreground">Sums of entries {list.start + 1}–{list.start + rows.length}:</span>}
        <span>
          <span className="text-muted-foreground">Volume</span> <span className="font-medium tabular-nums">{litres(sum.litres)}</span>
        </span>
        <span>
          <span className="text-muted-foreground">Total</span> <span className="font-medium tabular-nums">{eur2(sum.total)}</span>
        </span>
        <span>
          <span className="text-muted-foreground">Avg. economy</span> <span className="font-medium tabular-nums">{economy(sum.economy, "km")}</span>
        </span>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="fuel entries">
          <FuelTable rows={rows} loading={!list.settled} error={list.error} selected={selected} onOpen={(r) => navigate(`/fuel/${encodeURIComponent(r.id)}`)} />
        </DataTable>
      </div>
      <p className="hidden px-6 py-3 text-xs text-muted-foreground md:block">↑ ↓ to move, Enter to open, PgUp / PgDn to turn the page</p>
    </div>
  );
});

function Figure({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className="rounded-md border border-border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("text-lg font-semibold tabular-nums", warn && "text-amber-700")}>{value}</div>
      {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

const DeleteFuel = observer(({ f, onDone }: { f: FuelEntries; onDone: () => void }) => {
  const del = useAction(() => f.delete_fuel_entry());
  const [confirm, setConfirm] = useState(false);
  if (!f.$actions.includes("delete_fuel_entry")) return null;
  return confirm ? (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">Delete the fuel entry of {dateTime(f.date)} on {f["vehicle.name"] ?? "this vehicle"}? Its meter reading goes too.</span>
      <Button size="sm" variant="danger" disabled={del.pending} onClick={() => void del.run().then((r) => r.ok && onDone())}>
        Delete entry
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>
        Cancel
      </Button>
      {del.error && <span className="text-xs text-red-700">{del.error.message}</span>}
    </span>
  ) : (
    <Button size="sm" variant="outline" onClick={() => setConfirm(true)}>
      <Trash2 /> Delete
    </Button>
  );
});

export const FuelEntryPage = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const rec = useRecord(useMemo(() => db.fuel_entries.ref(id), [db, id]));
  const f = rec.value;
  // the vehicle's averages, for "vs. vehicle average" (a missing id just reads nothing)
  const vehicle = useRecord(useMemo(() => db.vehicles.ref(f?.vehicle.id ?? "vehicle:none"), [db, f?.vehicle.id])).value;
  const comments = useCollection(db.comments.where({ fuel_entry: id }).sort("created_at", "desc"));
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This fuel entry can't be opened"} />;
  if (rec.status === "missing") return <ErrorNote message="This fuel entry doesn't exist (any more)." />;
  if (!f) return <Loading label="Loading fuel entry…" />;
  const unit = f["vehicle.meter_unit"];
  const avg = vehicle?.avg_economy ?? null;
  const mayEdit =
    canManage(user) ||
    (user?.role === "driver" && f.recorded_by.id === user.contact && f.created_at != null && Date.now() - new Date(f.created_at).getTime() < 86400000);
  return (
    <div className="p-4 md:p-6">
      <Link to="/fuel" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Fuel History
      </Link>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Fuel entry · {f["vehicle.name"]}</h1>
          <div className="text-muted-foreground">{dateTime(f.date)}</div>
          <div className="mt-1 flex gap-1">
            {f.is_partial && <Badge tone="info">Partial fill-up</Badge>}
            {f.is_reset && <Badge tone="warning">Usage reset</Badge>}
            {f.is_personal && <Badge>Personal</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {mayEdit && (
            <Button size="sm" variant="outline" onClick={() => navigate(`/fuel/${encodeURIComponent(id)}/edit`)}>
              <Pencil /> Edit
            </Button>
          )}
          {canManage(user) && <DeleteFuel f={f} onDone={() => navigate("/fuel")} />}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="grid content-start gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <Figure label="Volume" value={litres(f.volume)} />
            <Figure label="Fuel price" value={f.price_per_litre != null ? `${eur3(f.price_per_litre)} / L` : "—"} />
            <Figure label="Total" value={eur2(f.total)} />
            <Figure label="Usage" value={f.usage != null ? meter(f.usage, unit) : "—"} />
            <Figure
              label="Fuel economy"
              value={economy(f.economy, unit)}
              sub={f.economy == null ? (f.economy_note ?? undefined) : avg != null ? `vs. vehicle average ${economy(avg, unit)}` : undefined}
              warn={offAverage(f.economy, avg)}
            />
            <Figure
              label={unit === "hr" ? "Cost per hour" : "Cost per km"}
              value={costPer(f.cost_per_usage, unit)}
              sub={vehicle?.avg_cost_per_km != null && f.cost_per_usage != null ? `vs. vehicle average ${costPer(vehicle.avg_cost_per_km, unit)}` : undefined}
            />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-1 py-2 text-[13px]">
              <div>
                <span className="text-muted-foreground">Vehicle: </span>
                {f.vehicle.id ? (
                  <Link className="text-brand hover:underline" to={`/vehicles/${encodeURIComponent(f.vehicle.id)}`}>
                    {f["vehicle.name"]}
                  </Link>
                ) : (
                  "—"
                )}
              </div>
              <div>
                <span className="text-muted-foreground">Odometer: </span>
                {meter(f.meter, unit)}
                {f.meter_void && " (void)"}
              </div>
              <div>
                <span className="text-muted-foreground">Vendor: </span>
                {f["vendor.name"] ?? "—"}
              </div>
              <div>
                <span className="text-muted-foreground">Fuel type: </span>
                {f["fuel_type.name"] ?? "—"}
              </div>
              <div>
                <span className="text-muted-foreground">Reference: </span>
                {f.reference ?? "—"}
              </div>
              {f.source === "fleetio" && <div className="text-xs text-muted-foreground">Imported from Fleetio</div>}
            </CardContent>
          </Card>
          <AttachmentsPanel subject="fuel_entry" id={id} />
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Comments</CardTitle>
          </CardHeader>
          <Timeline
            items={comments.items.map(timelineItem)}
            loading={comments.loadState === "loading"}
            error={comments.error}
            onAdd={async (body) => {
              const out = await db.run.add_comment.start({ parent: "fuel_entry", record: id, body }).done;
              return out.ok ? null : (out.error?.message ?? "The comment could not be added");
            }}
          />
        </Card>
      </div>
    </div>
  );
});

function valuesOf(f: FuelEntries): FuelValues {
  const s = (x: number | null | undefined) => (x == null ? "" : String(x));
  return {
    vehicle: f.vehicle.id ?? "",
    date: toLocalInput(f.date),
    meter: s(f.meter),
    meter_void: f.meter_void === true,
    volume: s(f.volume),
    price_per_litre: "",
    total: s(f.total),
    fuel_type: f.fuel_type.id ?? "",
    vendor: f.vendor.id ?? "",
    reference: f.reference ?? "",
    is_partial: f.is_partial === true,
    is_reset: f.is_reset === true,
    is_personal: f.is_personal === true,
    comment: "",
  };
}

const FuelEditor = observer(({ id, initial }: { id?: string; initial: FuelValues }) => {
  const db = useDb();
  const navigate = useNavigate();
  const vehicles = useVehicleOptions();
  const types = useCollection(db.fuel_types.all).items.map((t) => ({ value: t.id, label: t.name ?? t.id }));
  const vendors = useCollection(db.vendors.where({ is_fuel: true, is_archived: false }).sort("name", "asc")).items.map((v) => ({ value: v.id, label: vendorLabel(v) }));
  const start = initial.vehicle || id ? initial : emptyFuel(vehicles.find((v) => v.label.endsWith("(mine)"))?.value ?? "");
  if (!id && !initial.vehicle && vehicles.length === 0) return <Loading label="Loading vehicles…" />;
  return (
    <FuelEntryForm
      key={start.vehicle}
      initial={start}
      editing={!!id}
      vehicles={vehicles}
      fuelTypes={types}
      vendors={vendors}
      onCancel={() => navigate(id ? `/fuel/${encodeURIComponent(id)}` : "/fuel")}
      onSubmit={async (v, again) => {
        const out = await db.run.save_fuel_entry.start({ ...fuelArgs(v), id }).done;
        if (!out.ok) return out.error?.message ?? "The fuel entry could not be saved";
        if (!again) {
          const saved = fullId("fuel_entry", (out.value as { fuel_entry?: string } | null)?.fuel_entry ?? id);
          navigate(saved ? `/fuel/${encodeURIComponent(saved)}` : "/fuel");
        }
        return null;
      }}
    />
  );
});

const EditFuel = observer(({ id }: { id: string }) => {
  const db = useDb();
  const rec = useRecord(useMemo(() => db.fuel_entries.ref(id), [db, id]));
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This fuel entry can't be opened"} />;
  if (!rec.value) return <Loading label="Loading fuel entry…" />;
  return (
    <div>
      <PageHeader title="Edit fuel entry" />
      <div className="px-4 pb-6 md:px-6">
        <FuelEditor id={id} initial={valuesOf(rec.value)} />
      </div>
    </div>
  );
});

export function FuelEntryEdit() {
  const { id } = useParams();
  const [params] = useSearchParams();
  if (id) return <EditFuel id={id} />;
  return (
    <div>
      <PageHeader title="New fuel entry" />
      <div className="px-4 pb-6 md:px-6">
        <FuelEditor initial={emptyFuel(params.get("vehicle") ?? "")} />
      </div>
    </div>
  );
}
