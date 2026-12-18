// The import health report: one row per area (import_area_status).
import { Download, RotateCcw } from "lucide-react";
import { ago } from "@/lib/format";
import { Badge } from "./ui/card";
import { RowMenuCell } from "./ui/menu";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { Empty, ErrorNote, Loading } from "./fleet";

export interface AreaRow {
  area: string;
  label: string;
  here: number | null;
  fleetio: number | null;
  checkedAt: string | null;
  lastAt: string | null;
  status: string | null;
  fetched: number | null;
  created: number | null;
  updated: number | null;
  failed: number | null;
  message: string | null;
}

const TONE = { ok: "success", partial: "warning", failed: "danger", running: "info" } as const;
const LABEL: Record<string, string> = { ok: "OK", partial: "Partial", failed: "Failed", running: "Running" };

export function ImportAreaTable({
  rows,
  loading,
  error,
  busy,
  onImport,
}: {
  rows: AreaRow[];
  loading?: boolean;
  error?: string | null;
  busy?: boolean;
  onImport?: (area: string, full: boolean) => void;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading import health…" />;
  if (rows.length === 0) return <Empty>No import areas.</Empty>;
  return (
    <Table>
      <THead>
        <TR>
          <TH>Area</TH>
          {/* the same words and order as the cut-over check */}
          <TH className="text-right">In Fleetio</TH>
          <TH className="text-right">From Fleetio here</TH>
          <TH>Last run</TH>
          <TH>Status</TH>
          <TH className="text-right">New / updated / failed</TH>
          <TH>Message</TH>
          {onImport && (
            <TH className="w-10">
              <span className="sr-only">Actions</span>
            </TH>
          )}
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => {
          const mismatch = r.fleetio != null && r.here != null && r.fleetio !== r.here;
          return (
            <TR key={r.area}>
              <TD className="font-medium">{r.label}</TD>
              <TD className={mismatch ? "text-right text-amber-700 tabular-nums" : "text-right tabular-nums"}>
                <span title={r.checkedAt ? `Checked ${ago(r.checkedAt)}` : "Not checked yet"}>{r.fleetio ?? "—"}</span>
              </TD>
              <TD className="text-right tabular-nums">{r.here ?? "—"}</TD>
              <TD className="whitespace-nowrap">{ago(r.lastAt)}</TD>
              <TD>
                {r.status ? (
                  <Badge tone={TONE[r.status as keyof typeof TONE] ?? "neutral"}>{LABEL[r.status] ?? r.status}</Badge>
                ) : (
                  <span className="text-muted-foreground">Never run</span>
                )}
              </TD>
              <TD className="text-right whitespace-nowrap tabular-nums">
                {r.created ?? 0} / {r.updated ?? 0} /{" "}
                <span className={r.failed ? "font-semibold text-danger" : undefined}>{r.failed ?? 0}</span>
              </TD>
              <TD className="max-w-72 truncate text-xs text-muted-foreground" title={r.message ?? undefined}>
                {r.message ?? ""}
              </TD>
              {onImport && (
                <RowMenuCell
                  label={`Actions for ${r.label}`}
                  items={[
                    { label: "Import", icon: Download, disabled: busy, hint: "New and changed records", onSelect: () => onImport(r.area, false) },
                    { label: "Full re-import", icon: RotateCcw, disabled: busy, hint: "Re-read every record", onSelect: () => onImport(r.area, true) },
                  ]}
                />
              )}
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}
