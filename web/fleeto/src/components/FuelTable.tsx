// Fuel History rows (Fleetio's columns minus the fuel-card ones), newest first as the server
// sends them. Economy beyond ±25% of the vehicle's average shows amber; no economy shows why.
import { Link } from "react-router";
import { dateTime, meter } from "@/lib/format";
import { costPer, economy, eur2, eur3, litres, offAverage } from "@/lib/fuel";
import { cn } from "@/lib/utils";
import { Badge } from "./ui/card";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { Empty, ErrorNote, Loading } from "./fleet";
import { SortTH } from "./DataTable";
import { RowMenu, RowMenuCell, type MenuItems } from "./ui/menu";

export interface FuelRow {
  id: string;
  vehicleId: string | null;
  vehicleName: string | null;
  unit: string | null;
  date: string | null;
  vendorName: string | null;
  meter: number | null;
  usage: number | null;
  volume: number | null;
  total: number | null;
  price: number | null;
  economy: number | null;
  costPer: number | null;
  /** the full-tank chain distance economy was computed over */
  econDistance: number | null;
  note: string | null;
  partial: boolean;
  reset: boolean;
  personal: boolean;
  /** the vehicle's average economy, to flag outliers (profile tab only) */
  avg?: number | null;
}

export function FuelTable({
  rows,
  loading,
  error,
  showVehicle = true,
  selected,
  onOpen,
  menu,
  emptyText = "No fuel entries in this period.",
}: {
  rows: FuelRow[];
  loading?: boolean;
  error?: string | null;
  showVehicle?: boolean;
  selected?: number;
  onOpen?: (r: FuelRow) => void;
  /** Fleetio's row "…": View, Edit, Delete (as the role may). */
  menu?: (r: FuelRow) => MenuItems;
  emptyText?: string;
}) {
  const label = (r: FuelRow) => `Actions for the fuel entry of ${dateTime(r.date)}`;
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading fuel entries…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  return (
    <>
      {/* phone: cards */}
      <ul className="divide-y divide-border md:hidden">
        {rows.map((r) => (
          <li key={r.id} className="flex items-start">
            <button type="button" onClick={() => onOpen?.(r)} className="flex min-w-0 flex-1 items-start justify-between gap-3 p-3 text-left">
              <span className="min-w-0">
                <span className="block font-medium">{showVehicle ? (r.vehicleName ?? "—") : dateTime(r.date)}</span>
                <span className="block text-xs text-muted-foreground">
                  {showVehicle && `${dateTime(r.date)} · `}
                  {litres(r.volume)} · {meter(r.meter, r.unit)}
                </span>
                <Flags r={r} />
              </span>
              <span className="text-right">
                <span className="block font-medium tabular-nums">{eur2(r.total)}</span>
                <span className="block text-xs text-muted-foreground">{r.economy != null ? economy(r.economy, r.unit) : ""}</span>
              </span>
            </button>
            {menu && (
              <span className="py-1.5 pr-1">
                <RowMenu items={menu(r)} label={label(r)} />
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="hidden md:block">
        <Table>
          <THead>
            <TR>
              {showVehicle && <SortTH column="vehicle.name">Vehicle</SortTH>}
              <SortTH column="date">Date</SortTH>
              <SortTH column="vendor.name">Vendor</SortTH>
              <SortTH column="meter" className="text-right">Meter</SortTH>
              <TH className="text-right">Usage</TH>
              <SortTH column="volume" className="text-right">Volume</SortTH>
              <SortTH column="total" className="text-right">Total</SortTH>
              <SortTH column="economy">Fuel economy</SortTH>
              <SortTH column="cost_per_usage" className="text-right">Cost per km</SortTH>
              {menu && <TH />}
            </TR>
          </THead>
          <TBody>
            {rows.map((r, i) => (
              <TR
                key={r.id}
                aria-selected={selected === i}
                onClick={() => onOpen?.(r)}
                className={cn(onOpen && "cursor-pointer", selected === i && "bg-brand/5")}
              >
                {showVehicle && (
                  <TD>
                    {r.vehicleId ? (
                      <Link
                        className="font-medium text-brand hover:underline"
                        to={`/vehicles/${encodeURIComponent(r.vehicleId)}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {r.vehicleName ?? "—"}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TD>
                )}
                <TD className="whitespace-nowrap">
                  {dateTime(r.date)}
                  <Flags r={r} />
                </TD>
                <TD className="max-w-40 truncate">{r.vendorName ?? "—"}</TD>
                <TD className="text-right tabular-nums whitespace-nowrap">{meter(r.meter, r.unit)}</TD>
                <TD className="text-right tabular-nums whitespace-nowrap">{r.usage != null ? meter(r.usage, r.unit) : "—"}</TD>
                <TD className="text-right tabular-nums whitespace-nowrap">{litres(r.volume)}</TD>
                <TD className="text-right whitespace-nowrap">
                  <span className="block tabular-nums">{eur2(r.total)}</span>
                  <span className="block text-[11px] text-muted-foreground">{r.price != null ? `${eur3(r.price)} / L` : ""}</span>
                </TD>
                <TD className="whitespace-nowrap">
                  {r.economy != null ? (
                    <span className={cn("tabular-nums", offAverage(r.economy, r.avg) && "font-medium text-amber-700")}>
                      {economy(r.economy, r.unit)}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">{r.note ?? "—"}</span>
                  )}
                </TD>
                <TD className="text-right tabular-nums whitespace-nowrap">{costPer(r.costPer, r.unit)}</TD>
                {menu && <RowMenuCell items={menu(r)} label={label(r)} />}
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
    </>
  );
}

function Flags({ r }: { r: FuelRow }) {
  if (!r.partial && !r.reset && !r.personal) return null;
  return (
    <span className="mt-0.5 flex gap-1">
      {r.partial && <Badge tone="info">Partial</Badge>}
      {r.reset && <Badge tone="warning">Reset</Badge>}
      {r.personal && <Badge>Personal</Badge>}
    </span>
  );
}

/** Totals for the filtered rows: litres, money and the average economy as litres ÷ distance. */
export function fuelTotals(rows: FuelRow[]) {
  let l = 0;
  let t = 0;
  for (const r of rows) {
    l += r.volume ?? 0;
    t += r.total ?? 0;
  }
  // litres ÷ distance over the full-tank chains (economy_distance), not an average of averages
  let el = 0;
  let ed = 0;
  for (const r of rows) {
    if (r.economy != null && r.econDistance != null && r.econDistance > 0 && r.unit !== "hr") {
      el += (r.economy * r.econDistance) / 100;
      ed += r.econDistance;
    }
  }
  return { litres: l, total: t, economy: ed > 0 ? (el / ed) * 100 : null };
}
