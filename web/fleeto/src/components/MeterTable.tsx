// Meter readings, newest first as the server sends them.
import { Link } from "react-router";
import { date, meter } from "@/lib/format";
import { Badge } from "./ui/card";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { Empty, ErrorNote, Loading } from "./fleet";
import { SortTH } from "./DataTable";

export interface MeterRow {
  id: string;
  vehicleId: string | null;
  vehicleName: string | null;
  date: string | null;
  value: number | null;
  unit: string | null;
  secondary: boolean;
  void: boolean;
  source: string | null;
  note: string | null;
}

export function MeterTable({
  rows,
  loading,
  error,
  showVehicle = true,
}: {
  rows: MeterRow[];
  loading?: boolean;
  error?: string | null;
  showVehicle?: boolean;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading meter history…" />;
  if (rows.length === 0) return <Empty>No meter readings yet.</Empty>;
  return (
    <Table>
      <THead>
        <TR>
          {showVehicle && <SortTH column="vehicle.name">Vehicle</SortTH>}
          <SortTH column="date">Date</SortTH>
          <SortTH column="value" className="text-right">Reading</SortTH>
          <TH>Meter</TH>
          <SortTH column="source">Source</SortTH>
          <TH>Note</TH>
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id} className={r.void ? "text-muted-foreground" : undefined}>
            {showVehicle && (
              <TD>
                {r.vehicleId ? (
                  <Link className="font-medium text-brand hover:underline" to={`/vehicles/${encodeURIComponent(r.vehicleId)}`}>
                    {r.vehicleName ?? "—"}
                  </Link>
                ) : (
                  "—"
                )}
              </TD>
            )}
            <TD className="whitespace-nowrap">{date(r.date)}</TD>
            <TD className={r.void ? "text-right tabular-nums line-through" : "text-right tabular-nums"}>
              {meter(r.value, r.unit)}
            </TD>
            <TD>
              {r.secondary ? "Secondary" : "Primary"}
              {r.void && (
                <Badge tone="warning" className="ml-2">
                  Void
                </Badge>
              )}
            </TD>
            <TD>{r.source === "fleetio" ? "Imported" : "Fleeto"}</TD>
            <TD className="max-w-64 truncate" title={r.note ?? undefined}>
              {r.note ?? ""}
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
