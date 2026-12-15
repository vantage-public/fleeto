// Fleetio's scheduler, simplified (chunk 02): one row per vehicle that has an assignment in the
// window, bars labelled with the operator, Week or Month around a day. Rows arrive from the
// server already sorted by vehicle; this only places them on the time axis.
import { Link } from "react-router";
import { cn } from "@/lib/utils";
import type { AssignmentRow } from "./AssignmentTable";
import { Empty, ErrorNote, Loading } from "./fleet";

const DAY = 86400000;

export function windowOf(anchor: Date, span: "week" | "month"): { from: Date; to: Date; days: number } {
  const a = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  if (span === "week") {
    const from = new Date(a.getTime() - ((a.getDay() + 6) % 7) * DAY);
    return { from, to: new Date(from.getTime() + 7 * DAY), days: 7 };
  }
  const from = new Date(a.getFullYear(), a.getMonth(), 1);
  const to = new Date(a.getFullYear(), a.getMonth() + 1, 1);
  return { from, to, days: Math.round((to.getTime() - from.getTime()) / DAY) };
}

export function AssignmentTimeline({
  rows,
  from,
  to,
  days,
  loading,
  error,
  now = new Date(),
}: {
  rows: AssignmentRow[];
  from: Date;
  to: Date;
  days: number;
  loading?: boolean;
  error?: string | null;
  now?: Date;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading assignments…" />;
  const span = to.getTime() - from.getTime();
  const lanes = new Map<string, { name: string | null; id: string | null; bars: AssignmentRow[] }>();
  for (const r of rows) {
    const s = r.start ? new Date(r.start).getTime() : -Infinity;
    const e = r.end ? new Date(r.end).getTime() : Infinity;
    if (e <= from.getTime() || s >= to.getTime()) continue;
    const key = r.vehicleId ?? r.id;
    if (!lanes.has(key)) lanes.set(key, { name: r.vehicleName, id: r.vehicleId, bars: [] });
    lanes.get(key)!.bars.push(r);
  }
  if (lanes.size === 0) return <Empty>No assignments in this period.</Empty>;
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - from.getTime()) / span) * 100));
  const nowPct = now >= from && now < to ? pct(now.getTime()) : null;
  const ticks = Array.from({ length: days }, (_, i) => new Date(from.getTime() + i * DAY));
  const label = new Intl.DateTimeFormat("en-GB", days > 7 ? { day: "numeric" } : { weekday: "short", day: "numeric" });

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[640px]">
        <div className="flex border-b border-border text-[11px] text-muted-foreground">
          <div className="w-36 shrink-0 px-3 py-1.5">Vehicle</div>
          <div className="relative flex flex-1">
            {ticks.map((d) => (
              <div key={d.toISOString()} className="flex-1 border-l border-border px-1 py-1.5">
                {label.format(d)}
              </div>
            ))}
          </div>
        </div>
        {[...lanes.values()].map((lane) => (
          <div key={lane.id ?? lane.name} className="flex border-b border-border last:border-0">
            <div className="w-36 shrink-0 truncate px-3 py-2 text-[13px]">
              {lane.id ? (
                <Link to={`/vehicles/${encodeURIComponent(lane.id)}`} className="font-medium text-brand hover:underline">
                  {lane.name}
                </Link>
              ) : (
                lane.name
              )}
            </div>
            <div className="relative h-9 flex-1">
              {nowPct != null && <div className="absolute inset-y-0 w-px bg-red-400" style={{ left: `${nowPct}%` }} />}
              {lane.bars.map((b) => {
                const l = pct(b.start ? new Date(b.start).getTime() : -Infinity);
                const r = pct(b.end ? new Date(b.end).getTime() : Infinity);
                return (
                  <Link
                    key={b.id}
                    to={b.contactId ? `/contacts/${encodeURIComponent(b.contactId)}` : "#"}
                    title={`${b.contactName ?? ""}`}
                    className={cn(
                      "absolute top-1.5 h-6 truncate rounded px-1.5 text-[11px] leading-6 font-medium text-white",
                      b.current ? "bg-brand" : "bg-slate-400",
                    )}
                    style={{ left: `${l}%`, width: `max(${r - l}%, 4px)` }}
                  >
                    {b.contactName}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
