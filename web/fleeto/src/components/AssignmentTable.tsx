// Vehicle assignments as a table (chunk 02): on the assignments page, a vehicle profile (no
// vehicle column) and a contact profile (no operator column). Cards on a phone.
import { Link } from "react-router";
import { UserMinus } from "lucide-react";
import { dateTime, duration, meter } from "@/lib/format";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { Badge } from "./ui/card";
import { Button } from "./ui/button";
import { Empty, ErrorNote, Loading } from "./fleet";
import { SortTH } from "./DataTable";

export interface AssignmentRow {
  id: string;
  vehicleId: string | null;
  vehicleName: string | null;
  contactId: string | null;
  contactName: string | null;
  start: string | null;
  end: string | null;
  startMeter: number | null;
  endMeter: number | null;
  unit: string | null;
  current: boolean;
  comment: string | null;
}

const link = (base: string, id: string | null, text: string | null) =>
  id ? (
    <Link to={`/${base}/${encodeURIComponent(id)}`} className="font-medium text-brand hover:underline" onClick={(e) => e.stopPropagation()}>
      {text ?? "—"}
    </Link>
  ) : (
    (text ?? "—")
  );

export function AssignmentTable({
  rows,
  loading,
  error,
  show = "both",
  onUnassign,
  emptyText = "No vehicle assignments.",
}: {
  rows: AssignmentRow[];
  loading?: boolean;
  error?: string | null;
  show?: "both" | "vehicle" | "contact";
  onUnassign?: (row: AssignmentRow) => void;
  emptyText?: string;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading assignments…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  const vehicleCol = show !== "contact";
  const contactCol = show !== "vehicle";
  const open = (r: AssignmentRow) => r.end == null || new Date(r.end) > new Date();
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <THead>
            <TR>
              {vehicleCol && <SortTH column="vehicle.name">Vehicle</SortTH>}
              {contactCol && <SortTH column="contact_name">Operator</SortTH>}
              <SortTH column="started_at">Start</SortTH>
              <SortTH column="ended_at">End</SortTH>
              <TH>Duration</TH>
              <SortTH column="start_meter" className="text-right">Start meter</SortTH>
              <SortTH column="end_meter" className="text-right">End meter</SortTH>
              {onUnassign && <TH />}
            </TR>
          </THead>
          <TBody>
            {rows.map((r) => (
              <TR key={r.id}>
                {vehicleCol && <TD>{link("vehicles", r.vehicleId, r.vehicleName)}</TD>}
                {contactCol && <TD>{link("contacts", r.contactId, r.contactName)}</TD>}
                <TD className="whitespace-nowrap">
                  {r.start ? dateTime(r.start) : <span className="text-muted-foreground">Since always</span>}
                  {r.current && (
                    <Badge tone="success" className="ml-2">
                      Current
                    </Badge>
                  )}
                </TD>
                <TD className="whitespace-nowrap">{r.end ? dateTime(r.end) : <span className="text-muted-foreground">—</span>}</TD>
                <TD className="whitespace-nowrap tabular-nums">{r.start ? duration(r.start, r.end) : "—"}</TD>
                <TD className="text-right tabular-nums">{r.startMeter != null ? meter(r.startMeter, r.unit) : "—"}</TD>
                <TD className="text-right tabular-nums">{r.endMeter != null ? meter(r.endMeter, r.unit) : "—"}</TD>
                {onUnassign && (
                  <TD className="text-right">
                    {open(r) && (
                      <Button size="sm" variant="outline" onClick={() => onUnassign(r)}>
                        <UserMinus /> Unassign
                      </Button>
                    )}
                  </TD>
                )}
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      <ul className="divide-y divide-border md:hidden">
        {rows.map((r) => (
          <li key={r.id} className="px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">
                {vehicleCol && link("vehicles", r.vehicleId, r.vehicleName)}
                {vehicleCol && contactCol && " · "}
                {contactCol && link("contacts", r.contactId, r.contactName)}
              </span>
              {r.current && <Badge tone="success">Current</Badge>}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {r.start ? dateTime(r.start) : "Since always"} → {r.end ? dateTime(r.end) : "open"}
              {r.start ? ` · ${duration(r.start, r.end)}` : ""}
            </div>
            {onUnassign && open(r) && (
              <Button size="sm" variant="outline" className="mt-2" onClick={() => onUnassign(r)}>
                <UserMinus /> Unassign
              </Button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
