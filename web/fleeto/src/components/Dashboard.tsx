// Chunks 12/13: the home's tiles, the monthly cost bar, report tables and the cut-over list.
// Presentational only: rows come in as props (see /gallery for every state).
import { Fragment, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowDown, ArrowUp, CircleCheck, CircleAlert, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { statusColor } from "@/lib/format";
import { FAILURE_LABELS, groupRows, money0, show, totalOf, type Card as ReportCard, type Col, type Row } from "@/lib/report";
import { Empty, ErrorNote, Loading } from "./fleet";
import { Card } from "./ui/card";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";

// The cost categories keep these slots everywhere (dashboard, vehicle Cost card, reports);
// validated for colour vision against the card surface.
export const COST_KINDS = [
  { key: "fuel", label: "Fuel and energy", color: "#0d9488" },
  { key: "service", label: "Service", color: "#d97706" },
  { key: "other", label: "Other", color: "#6366f1" },
] as const;

// ---------- count tiles ----------
export interface CountItem {
  label: string;
  value: number | null;
  to: string;
}

/** A "needs attention" card: big red numbers when above 0, grey 0 otherwise; each opens its list. */
export function CountCard({ title, items, sub, error }: { title: string; items: CountItem[]; sub?: string; error?: string | null }) {
  return (
    <Card className="flex flex-col gap-2 p-4">
      <h3 className="text-[13px] font-medium text-muted-foreground">{title}</h3>
      {error ? (
        <p className="text-xs text-red-700">{error}</p>
      ) : (
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          {items.map((i) => (
            <Link key={i.label} to={i.to} className="group flex items-baseline gap-1.5 rounded hover:underline" aria-label={`${i.label}: ${i.value ?? "loading"}`}>
              <span className={cn("text-2xl font-semibold tabular-nums", i.value == null ? "text-muted-foreground" : i.value > 0 ? "text-red-700" : "text-slate-400")}>
                {i.value == null ? "…" : i.value}
              </span>
              <span className="text-[13px] text-muted-foreground group-hover:text-foreground">{i.label}</span>
            </Link>
          ))}
        </div>
      )}
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </Card>
  );
}

// ---------- vehicle status ----------
export interface StatusLine {
  id: string;
  name: string;
  color: string | null;
  count: number;
  to: string;
}

/** One line per status: dot, name, count and a bar of its share (no pie). */
export function StatusBreakdown({ rows, loading, error }: { rows: StatusLine[]; loading?: boolean; error?: string | null }) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Counting vehicles…" />;
  if (rows.length === 0) return <Empty>No vehicle statuses yet.</Empty>;
  const total = rows.reduce((s, r) => s + r.count, 0);
  return (
    <ul className="grid gap-1.5 p-4" aria-label="Vehicles per status">
      {rows.map((r) => (
        <li key={r.id}>
          <Link to={r.to} className="grid grid-cols-[1fr_auto] items-center gap-x-3 rounded px-1 py-0.5 hover:bg-muted">
            <span className="flex items-center gap-2 text-[13px]">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: statusColor(r.color) }} aria-hidden />
              {r.name}
            </span>
            <span className="text-[13px] font-medium tabular-nums">{r.count}</span>
            <span className="col-span-2 mt-0.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
              <span className="block h-full rounded-full" style={{ width: `${total ? (r.count / total) * 100 : 0}%`, background: statusColor(r.color) }} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function AssignmentSplit({ assigned, unassigned }: { assigned: number | null; unassigned: number | null }) {
  const total = (assigned ?? 0) + (unassigned ?? 0);
  return (
    <div className="grid gap-2 p-4">
      <div className="flex gap-6">
        <Link to="/vehicles?tab=assigned" className="hover:underline">
          <span className="text-2xl font-semibold tabular-nums">{assigned ?? "…"}</span> <span className="text-[13px] text-muted-foreground">Assigned</span>
        </Link>
        <Link to="/vehicles?tab=unassigned" className="hover:underline">
          <span className="text-2xl font-semibold tabular-nums">{unassigned ?? "…"}</span> <span className="text-[13px] text-muted-foreground">Unassigned</span>
        </Link>
      </div>
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        {total > 0 && <span className="h-full rounded-l-full bg-brand" style={{ width: `${((assigned ?? 0) / total) * 100}%` }} />}
      </div>
    </div>
  );
}

// ---------- the monthly cost bar ----------
export interface CostMonthBar {
  month: string;
  label: string;
  fuel: number;
  service: number;
  other: number;
}

/** One stacked bar per month on one scale (fuel and energy, service, other); hover shows the parts. */
export function CostBars({ months, loading, error, height = 160 }: { months: CostMonthBar[]; loading?: boolean; error?: string | null; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  if (error) return <ErrorNote message={error} />;
  if (loading && months.length === 0) return <Loading label="Loading costs…" />;
  if (months.length === 0 || months.every((m) => m.fuel + m.service + m.other === 0)) return <Empty>No costs in these months.</Empty>;
  const totals = months.map((m) => m.fuel + m.service + m.other);
  const max = Math.max(1, ...totals);
  const step = niceStep(max);
  const ticks = Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
  const top = ticks[ticks.length - 1]! < max ? ticks[ticks.length - 1]! + step : ticks[ticks.length - 1]!;
  if (ticks[ticks.length - 1] !== top) ticks.push(top);
  const h = hover == null ? null : months[hover]!;
  return (
    <div className="grid gap-2 p-4">
      <div className="flex flex-wrap gap-4 text-xs" aria-label="Legend">
        {COST_KINDS.map((k) => (
          <span key={k.key} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: k.color }} aria-hidden />
            {k.label}
          </span>
        ))}
      </div>
      <div className="relative flex gap-2" style={{ height }}>
        <div className="flex w-12 flex-col-reverse justify-between text-right text-[10px] text-muted-foreground tabular-nums" aria-hidden>
          {ticks.map((t) => (
            <span key={t}>{compactEur(t)}</span>
          ))}
        </div>
        <div className="relative flex flex-1 items-end gap-2 border-b border-border" role="img" aria-label={`Cost per month: ${months.map((m, i) => `${m.label} ${money0(totals[i])}`).join(", ")}`}>
          {ticks.slice(1).map((t) => (
            <span key={t} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border" style={{ bottom: `${(t / top) * 100}%` }} aria-hidden />
          ))}
          {months.map((m, i) => (
            <div
              key={m.month}
              className="relative flex h-full flex-1 cursor-default flex-col justify-end"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <span className="mb-0.5 text-center text-[10px] text-muted-foreground tabular-nums">{compactEur(totals[i]!)}</span>
              <div className={cn("mx-auto flex w-full max-w-12 flex-col-reverse gap-[2px]", hover != null && hover !== i && "opacity-60")} style={{ height: `${(totals[i]! / top) * 100}%` }}>
                {COST_KINDS.map((k, ki) => {
                  const v = m[k.key];
                  if (v <= 0) return null;
                  return <div key={k.key} className={cn(ki === COST_KINDS.length - 1 || COST_KINDS.slice(ki + 1).every((x) => m[x.key] <= 0) ? "rounded-t" : "")} style={{ flex: `${v} 0 0`, background: k.color }} />;
                })}
              </div>
            </div>
          ))}
        </div>
        {h && (
          <div role="tooltip" className="pointer-events-none absolute top-0 right-0 z-10 rounded-md border border-border bg-card p-2 text-xs shadow">
            <p className="mb-1 font-medium">{h.label}</p>
            {COST_KINDS.map((k) => (
              <p key={k.key} className="flex items-center gap-1.5">
                <span className="size-2 rounded-sm" style={{ background: k.color }} /> {k.label} <span className="ml-auto pl-3 tabular-nums">{money0(h[k.key])}</span>
              </p>
            ))}
            <p className="mt-1 border-t border-border pt-1 font-medium tabular-nums">Total {money0(h.fuel + h.service + h.other)}</p>
          </div>
        )}
      </div>
      <div className="flex gap-2 pl-14 text-[11px] text-muted-foreground">
        {months.map((m) => (
          <span key={m.month} className="flex-1 text-center">
            {m.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function niceStep(max: number) {
  const raw = max / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}
function compactEur(v: number) {
  return v >= 1000 ? `€${Math.round(v / 100) / 10}k`.replace(".0k", "k") : `€${Math.round(v)}`;
}

export function StatTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="p-4">
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </Card>
  );
}

export function ReportCards({ cards }: { cards: ReportCard[] }) {
  if (cards.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 print:grid-cols-5">
      {cards.map((c) => (
        <StatTile key={c.label} label={c.label} value={c.value} sub={c.sub} />
      ))}
    </div>
  );
}

// ---------- horizontal bars (top N) ----------
export function HBars({ rows, value, label, title, top, format = (v) => String(Math.round(v)) }: { rows: Row[]; value: string; label: string; title: string; top?: number; format?: (v: number) => string }) {
  const shown = [...rows].filter((r) => Number(r[value] ?? 0) > 0).sort((a, b) => Number(b[value]) - Number(a[value])).slice(0, top ?? 50);
  if (shown.length === 0) return null;
  const max = Math.max(...shown.map((r) => Number(r[value])));
  return (
    <figure className="grid gap-1 p-4" aria-label={title}>
      <figcaption className="mb-1 text-[13px] font-medium">{title}</figcaption>
      {shown.map((r, i) => (
        <div key={i} className="grid grid-cols-[9rem_1fr_auto] items-center gap-2 text-xs">
          <span className="truncate">{String(r[label] ?? "—")}</span>
          <span className="h-2.5 rounded-r bg-brand/80" style={{ width: `${(Number(r[value]) / max) * 100}%` }} aria-hidden />
          <span className="tabular-nums text-muted-foreground">{format(Number(r[value]))}</span>
        </div>
      ))}
    </figure>
  );
}

// ---------- the report table ----------
function Cell({ col, row }: { col: Col; row: Row }) {
  const v = row[col.key];
  if (col.kind === "status") {
    const [text, color] = FAILURE_LABELS[String(v)] ?? [String(v ?? "—"), "#64748b"];
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span className="size-2 rounded-full" style={{ background: color }} aria-hidden /> {text}
      </span>
    );
  }
  const text = col.key === "issue_number" && v != null ? `#${v}` : show(col, v);
  const to = col.link?.(row);
  return to && v != null ? (
    <Link to={to} className="text-brand hover:underline">
      {text}
    </Link>
  ) : (
    <>{text}</>
  );
}

const numeric = (c: Col) => c.kind !== "text" && c.kind !== "date" && c.kind !== "datetime" && c.kind !== "status";

export interface ReportTableProps {
  columns: Col[];
  rows: Row[];
  sort: { key: string; dir: "asc" | "desc" };
  onSort?: (key: string) => void;
  /** "group_name" or "vehicle_name": header rows with subtotals */
  groupBy?: string | null;
  loading?: boolean;
  error?: string | null;
  emptyText?: string;
  truncated?: boolean;
}

export function ReportTable({ columns, rows, sort, onSort, groupBy, loading, error, emptyText = "No rows in this period.", truncated }: ReportTableProps) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Running the report…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  const totalRow = (rs: Row[], label: string, strong = true) => (
    <TR className={cn(strong ? "bg-muted font-semibold" : "bg-muted/50 font-medium")}>
      {columns.map((c, i) => {
        const t = i === 0 ? null : totalOf(c, rs);
        return (
          <TD key={c.key} className={cn(numeric(c) && "text-right tabular-nums", "whitespace-nowrap")}>
            {i === 0 ? label : t == null ? "" : show(c, t)}
          </TD>
        );
      })}
    </TR>
  );
  const groups = groupBy ? groupRows(rows, groupBy) : null;
  return (
    <div className="overflow-x-auto">
      {truncated && <p className="m-3 rounded-md bg-amber-50 p-2 text-xs text-amber-900">Showing the first 5,000 rows; narrow the period or group.</p>}
      <Table>
        <THead>
          <TR>
            {columns.map((c) => (
              <TH key={c.key} className={cn(numeric(c) && "text-right", "whitespace-nowrap")} aria-sort={sort.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}>
                {onSort ? (
                  <button type="button" className="inline-flex items-center gap-1 hover:text-foreground print:pointer-events-none" onClick={() => onSort(c.key)}>
                    {c.label}
                    {sort.key === c.key && (sort.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                  </button>
                ) : (
                  c.label
                )}
              </TH>
            ))}
          </TR>
        </THead>
        <TBody>
          {groups
            ? groups.map((g) => (
                <Fragment key={g.name}>
                  <TR className="bg-slate-50">
                    <TD colSpan={columns.length} className="pt-3 text-[13px] font-semibold">
                      {g.name}
                    </TD>
                  </TR>
                  {g.rows.map((r, i) => (
                    <ReportRow key={`${g.name}-${i}`} columns={columns} row={r} />
                  ))}
                  {totalRow(g.rows, `Subtotal ${g.name}`, false)}
                </Fragment>
              ))
            : rows.map((r, i) => <ReportRow key={i} columns={columns} row={r} />)}
          {totalRow(rows, "Total")}
        </TBody>
      </Table>
    </div>
  );
}

function ReportRow({ columns, row }: { columns: Col[]; row: Row }) {
  return (
    <TR className={cn(row.readings === 0 && "text-muted-foreground")}>
      {columns.map((c) => (
        <TD key={c.key} className={cn(numeric(c) && "text-right tabular-nums", c.key === "task_names" || c.key === "remark" ? "min-w-48" : "whitespace-nowrap")}>
          <Cell col={c} row={row} />
        </TD>
      ))}
    </TR>
  );
}

// ---------- the cut-over check ----------
export interface AreaVerdict {
  area: string;
  label: string;
  ready: boolean;
  fleetio: number | null;
  here: number;
  open_failures: number;
  last_full_at: string | null;
  reasons: string[];
  notes: string[];
}
export interface Verdict {
  ready: boolean;
  summary: string;
  areas: AreaVerdict[];
  manual: { label: string; note: string }[];
}

export function CutoverBanner({ verdict, lastFull, children }: { verdict: Verdict; lastFull?: string; children?: ReactNode }) {
  const bad = verdict.areas.filter((a) => !a.ready);
  return (
    <div role="status" className={cn("grid gap-2 rounded-lg border p-4", verdict.ready ? "border-green-200 bg-green-50 text-green-900" : "border-amber-200 bg-amber-50 text-amber-950")}>
      <p className="flex items-center gap-2 font-semibold">
        {verdict.ready ? <CircleCheck className="size-5" /> : <CircleAlert className="size-5" />}
        {verdict.summary}
        {verdict.ready && lastFull && <span className="font-normal"> · last full re-sync {lastFull}</span>}
      </p>
      {verdict.ready ? (
        <ol className="ml-6 list-decimal text-[13px]">
          <li>Download your Fleetio data export for your records.</li>
          <li>Cancel the Fleetio subscription.</li>
          <li>Remove the Fleetio API key from Fleeto's settings; Fleeto keeps working.</li>
        </ol>
      ) : (
        bad.length > 0 && <p className="text-[13px]">{bad.length === verdict.areas.length ? "No area has had a full re-import yet. Run the final full re-sync once everyone has stopped entering data in Fleetio." : `Needs attention: ${bad.map((a) => a.label).join(", ")}.`}</p>
      )}
      {children}
    </div>
  );
}

export function AreaVerdictList({ areas, loading, error }: { areas: AreaVerdict[]; loading?: boolean; error?: string | null }) {
  if (error) return <ErrorNote message={error} />;
  if (loading && areas.length === 0) return <Loading label="Checking every area…" />;
  if (areas.length === 0) return <Empty>Press Check again to judge each area.</Empty>;
  const sorted = [...areas].sort((a, b) => Number(a.ready) - Number(b.ready));
  return (
    <Table>
      <THead>
        <TR>
          <TH>Area</TH>
          <TH className="text-right">In Fleetio (full)</TH>
          <TH className="text-right">From Fleetio here</TH>
          <TH className="text-right">Open failures</TH>
          <TH>Ready</TH>
        </TR>
      </THead>
      <TBody>
        {sorted.map((a) => (
          <TR key={a.area}>
            <TD className="font-medium whitespace-nowrap">{a.label}</TD>
            <TD className="text-right tabular-nums">{a.fleetio ?? "—"}</TD>
            <TD className="text-right tabular-nums">{a.here}</TD>
            <TD className="text-right tabular-nums">
              {a.open_failures > 0 ? (
                <Link className="text-red-700 hover:underline" to={`/migration?area=${a.area}`}>
                  {a.open_failures}
                </Link>
              ) : (
                0
              )}
            </TD>
            <TD>
              {a.ready ? (
                <span className="inline-flex items-center gap-1 text-green-800">
                  <CircleCheck className="size-4" /> Ready
                </span>
              ) : (
                <ul className="text-[13px] text-amber-900">
                  {a.reasons.map((r) => (
                    <li key={r} className="flex items-start gap-1">
                      <CircleAlert className="mt-0.5 size-3.5 shrink-0" /> {r}
                    </li>
                  ))}
                </ul>
              )}
              {a.notes.map((n) => (
                <p key={n} className="flex items-start gap-1 text-xs text-muted-foreground">
                  <Info className="mt-0.5 size-3 shrink-0" /> {n} (not blocking)
                </p>
              ))}
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
