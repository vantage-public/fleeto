// The vehicle list: a dense table on wide screens, cards on a phone. Plain data in, so the
// gallery shows it with sample rows. Rows arrive in the server's order and are shown as they are.
import { cn } from "@/lib/utils";
import { meter, vehicleLine } from "@/lib/format";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { Empty, ErrorNote, Loading, StatusDot, VehicleMark } from "./fleet";
import { SortTH } from "./DataTable";
import { RowMenu, RowMenuCell, type MenuItems } from "./ui/menu";

export interface VehicleRow {
  id: string;
  name: string | null;
  year: number | null;
  make: string | null;
  model: string | null;
  vin: string | null;
  license_plate: string | null;
  statusName: string | null;
  statusColor: string | null;
  typeName: string | null;
  groupPath: string | null;
  meter: number | null;
  meterUnit: string | null;
  archived: boolean;
  /** chunk 02: the current operator's name and contact id */
  operator?: string | null;
  operatorId?: string | null;
  /** chunk 11: the main photo (an attachment id) */
  photo?: string | null;
}

export function VehicleTable({
  rows,
  loading,
  error,
  selected,
  onSelect,
  onOpen,
  menu,
  onAssign,
  emptyText = "No vehicles match.",
}: {
  rows: VehicleRow[];
  loading?: boolean;
  error?: string | null;
  selected?: number;
  onSelect?: (index: number) => void;
  onOpen?: (row: VehicleRow) => void;
  /** Fleetio's row "…" items for a vehicle (View, …). */
  menu?: (row: VehicleRow) => MenuItems;
  /** Fleetio's "Unassigned" operator cell is a button that opens Add Vehicle Assignment. */
  onAssign?: (row: VehicleRow) => void;
  emptyText?: string;
}) {
  const unassigned = (r: VehicleRow) =>
    onAssign && !r.archived ? (
      <button
        type="button"
        className="text-brand hover:underline"
        onClick={(e) => {
          e.stopPropagation();
          onAssign(r);
        }}
      >
        Unassigned
      </button>
    ) : (
      <span className="text-muted-foreground">Unassigned</span>
    );
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading vehicles…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;

  return (
    <>
      <div className="hidden md:block">
        <Table>
          <THead>
            <TR>
              <SortTH column="name" className="w-[30%]">Vehicle</SortTH>
              <TH>VIN / Plate</TH>
              <SortTH column="status.name">Status</SortTH>
              <SortTH column="vehicle_type.name">Type</SortTH>
              <SortTH column="group.path">Group</SortTH>
              <SortTH column="current_operator_name">Operator</SortTH>
              <SortTH column="current_meter" className="text-right">Current meter</SortTH>
              {menu && <TH />}
            </TR>
          </THead>
          <TBody>
            {rows.map((r, i) => (
              <TR
                key={r.id}
                aria-selected={selected === i}
                onClick={() => {
                  onSelect?.(i);
                  onOpen?.(r);
                }}
                className={cn("cursor-pointer hover:bg-muted/60", selected === i && "bg-brand/5 outline outline-brand/40")}
              >
                <TD>
                  <div className="flex items-center gap-2.5">
                    <VehicleMark name={r.name} photo={r.photo} />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-brand">
                        {r.name ?? "—"}
                        {r.archived && <span className="ml-2 text-xs font-normal text-muted-foreground">archived</span>}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">{vehicleLine(r)}</div>
                    </div>
                  </div>
                </TD>
                <TD>
                  <div className="font-mono text-xs">{r.vin ?? "—"}</div>
                  <div className="text-xs text-muted-foreground">{r.license_plate ?? ""}</div>
                </TD>
                <TD>
                  <StatusDot name={r.statusName} color={r.statusColor} />
                </TD>
                <TD className="whitespace-nowrap">{r.typeName ?? "—"}</TD>
                <TD className="max-w-48 truncate" title={r.groupPath ?? undefined}>
                  {r.groupPath ?? "—"}
                </TD>
                <TD className="max-w-40 truncate">{r.operator || unassigned(r)}</TD>
                <TD className="text-right whitespace-nowrap tabular-nums">{meter(r.meter, r.meterUnit)}</TD>
                {menu && <RowMenuCell items={menu(r)} label={`Actions for ${r.name ?? "vehicle"}`} />}
              </TR>
            ))}
          </TBody>
        </Table>
      </div>

      <ul className="divide-y divide-border md:hidden">
        {rows.map((r, i) => (
          <li key={r.id} className="flex items-start">
            <button
              type="button"
              onClick={() => {
                onSelect?.(i);
                onOpen?.(r);
              }}
              className={cn("flex min-w-0 flex-1 items-start gap-3 px-4 py-3 text-left", selected === i && "bg-brand/5")}
            >
              <VehicleMark name={r.name} photo={r.photo} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-brand">{r.name ?? "—"}</span>
                  <span className="text-xs whitespace-nowrap tabular-nums">{meter(r.meter, r.meterUnit)}</span>
                </div>
                <div className="truncate text-xs text-muted-foreground">{vehicleLine(r)}</div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <StatusDot name={r.statusName} color={r.statusColor} />
                  <span className="text-muted-foreground">{r.typeName}</span>
                  <span className="truncate text-muted-foreground">{r.groupPath}</span>
                  {r.operator && <span className="truncate">{r.operator}</span>}
                </div>
              </div>
            </button>
            {menu && (
              <span className="py-1.5 pr-1">
                <RowMenu items={menu(r)} label={`Actions for ${r.name ?? "vehicle"}`} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
