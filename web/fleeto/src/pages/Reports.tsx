// Chunk 13: the standard reports (agents/chunks/13-reports/notes/common.md). The index, and one
// generic report screen configured per report (lib/report.ts). Rows come from the run_report
// action (the API can't pass args to an entity), whole, so sort, totals and CSV cover them all.
// Filters live in the URL: a link reopens the same report.
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import { Download, Printer } from "lucide-react";
import { canSeeReports, useUser } from "@/auth";
import { useDb } from "@/data";
import { ErrorNote, PageHeader, QuickFilter } from "@/components/fleet";
import { CostBars, HBars, ReportCards, ReportTable } from "@/components/Dashboard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  MEASURES,
  PRESETS,
  REPORTS,
  downloadCsv,
  lastMonths,
  monthlyStack,
  money0,
  n,
  periodText,
  pivotTrend,
  presetRange,
  reportByKey,
  sortRows,
  toCsv,
  totalOf,
  type Col,
  type Preset,
  type ReportDef,
  type Row,
  type TrendMeasure,
} from "@/lib/report";

const SECTIONS = ["Costs", "Fuel and usage", "Service", "Issues and inspections"] as const;

export function ReportsIndex() {
  const user = useUser();
  if (!canSeeReports(user)) return <ErrorNote message={`Your role (${user?.role ?? "none"}) can't open reports.`} />;
  return (
    <div className="pb-8">
      <PageHeader title="Reports" />
      <div className="grid gap-4 px-4 md:grid-cols-2 md:px-6">
        {SECTIONS.map((s) => (
          <Card key={s} className="p-4">
            <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{s}</h2>
            <ul className="grid gap-2">
              {REPORTS.filter((r) => r.section === s && r.blurb).map((r) => (
                <li key={r.key}>
                  <Link to={`/reports/${r.key}`} className="font-medium text-brand hover:underline">
                    {r.title}
                  </Link>
                  <p className="text-[13px] text-muted-foreground">{r.blurb}</p>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}

interface Result {
  rows: Row[];
  truncated: boolean;
  error: string | null;
  loading: boolean;
}

/** Runs run_report again whenever its arguments change. */
function useReport(args: Record<string, string> | null): Result {
  const db = useDb();
  const key = JSON.stringify(args);
  const [res, setRes] = useState<Result & { key: string }>({ key: "", rows: [], truncated: false, error: null, loading: true });
  useEffect(() => {
    if (!args) return;
    let live = true;
    setRes((r) => ({ ...r, key, loading: true, error: null }));
    void db.run.run_report
      .start(args as Parameters<typeof db.run.run_report.start>[0])
      .done.then((out) => {
        if (!live) return;
        if (!out.ok) return setRes({ key, rows: [], truncated: false, error: out.error?.message ?? "The report failed", loading: false });
        const v = out.value as { rows?: Row[]; truncated?: boolean } | null;
        setRes({ key, rows: v?.rows ?? [], truncated: v?.truncated === true, error: null, loading: false });
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return res.key === key ? res : { rows: [], truncated: false, error: null, loading: true };
}

const FILTER_LABELS: Record<string, string> = { vehicle: "Vehicle", fuel_type: "Fuel type", vendor: "Vendor", expense_type: "Expense type", form: "Form" };

const FilterOptions = observer(({ name, value, onChange }: { name: string; value: string; onChange: (v: string) => void }) => {
  const db = useDb();
  const vehicles = useCollection(db.vehicles.sort("name", "asc")).items;
  const fuelTypes = useCollection(db.fuel_types.all).items;
  const vendors = useCollection(db.vendors.where({ is_archived: false }).sort("name", "asc")).items;
  const types = useCollection(db.expense_types.all).items;
  const forms = useCollection(db.inspection_forms.all).items;
  const options =
    name === "vehicle"
      ? vehicles.map((v) => ({ value: v.id, label: v.name ?? v.id }))
      : name === "fuel_type"
        ? fuelTypes.map((v) => ({ value: v.id, label: v.name ?? v.id }))
        : name === "vendor"
          ? vendors.map((v) => ({ value: v.id, label: v.name ?? v.id }))
          : name === "expense_type"
            ? types.map((v) => ({ value: v.id, label: v.name ?? v.id }))
            : forms.map((v) => ({ value: v.id, label: v.title ?? v.id }));
  return <QuickFilter label={FILTER_LABELS[name] ?? name} value={value} onChange={onChange} options={options} />;
});

/** R3 rows are type × group: summed per type unless grouped by group. R8 rows are vehicle ×
 *  month: summed per vehicle for the table. */
function shapeRows(def: ReportDef, rows: Row[], groupBy: string): Row[] {
  if (def.report === "expense_type" && groupBy !== "group") {
    const m = new Map<string, Row>();
    for (const r of rows) {
      const k = String(r.expense_type ?? "");
      const t = m.get(k) ?? { expense_type: r.expense_type, expense_type_name: r.expense_type_name, entries: 0, vehicles: 0, amount: 0 };
      t.entries = n(t.entries) + n(r.entries);
      t.vehicles = n(t.vehicles) + n(r.vehicles);
      t.amount = n(t.amount) + n(r.amount);
      m.set(k, t);
    }
    return [...m.values()];
  }
  if (def.report === "reminder_compliance") {
    const m = new Map<string, Row>();
    for (const r of rows) {
      const k = String(r.vehicle ?? "");
      const t = m.get(k) ?? { vehicle: r.vehicle, vehicle_name: r.vehicle_name, group_name: r.group_name, completed: 0, on_time: 0, late: 0 };
      t.completed = n(t.completed) + n(r.completed);
      t.on_time = n(t.on_time) + n(r.on_time);
      t.late = n(t.late) + n(r.late);
      t.compliance = n(t.completed) > 0 ? n(t.on_time) / n(t.completed) : null;
      m.set(k, t);
    }
    return [...m.values()];
  }
  return rows;
}

export function ReportScreen() {
  const { key = "" } = useParams();
  const def = reportByKey(key);
  const user = useUser();
  if (!canSeeReports(user)) return <ErrorNote message={`Your role (${user?.role ?? "none"}) can't open reports.`} />;
  if (!def) return <ErrorNote message={`There is no report called "${key}".`} />;
  return <ReportBody key={def.key} def={def} />;
}

const ReportBody = observer(({ def }: { def: ReportDef }) => {
  const user = useUser();
  const db = useDb();
  const [params, setParams] = useSearchParams();
  const groups = useCollection(db.vehicle_groups.all).items;

  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
    setParams(next, { replace: true });
  };
  const trend = def.report === "cost_trend";
  const preset = (params.get("period") as Preset | null) ?? (trend ? "custom" : "last_month");
  const range = preset === "custom" ? (trend && !params.get("from") ? lastMonths(6) : { from: params.get("from") ?? "", to: params.get("to") ?? "" }) : presetRange(preset)!;
  const group = params.get("group") ?? "";
  const groupBy = params.get("by") ?? (def.report === "service_history" ? "vehicle" : "");
  const sortKey = params.get("sort") ?? def.sort.key;
  const sortDir = (params.get("dir") as "asc" | "desc" | null) ?? def.sort.dir;
  const measure = (params.get("measure") as TrendMeasure | null) ?? "total_cost";
  const args: Record<string, string> = { report: def.report, from: range.from, to: range.to };
  if (group) args.group = group;
  for (const f of def.filters) {
    const v = params.get(f);
    if (v) args[f] = v;
  }
  const ok = /^\d{4}-\d\d-\d\d$/.test(range.from) && /^\d{4}-\d\d-\d\d$/.test(range.to);
  const res = useReport(ok ? args : null);

  // R2 pivots its long rows; every other report shows its rows (shaped) with its columns
  const pivot = trend ? pivotTrend(res.rows, measure) : null;
  const columns: Col[] = pivot ? pivot.columns : def.columns;
  const shaped = pivot ? pivot.rows : shapeRows(def, res.rows, groupBy);
  const rows = sortRows(shaped, sortKey === "vehicle_name" || columns.some((c) => c.key === sortKey) ? sortKey : columns[0]!.key, sortDir);
  const by = groupBy === "group" ? "group_name" : groupBy === "vehicle" ? "vehicle_name" : null;
  const totals: Row = {};
  for (const c of columns.slice(1)) totals[c.key] = totalOf(c, rows);

  const exportCsv = () => {
    const csvCols = by === "group_name" && !columns.some((c) => c.key === "group_name") ? [...columns, { key: "group_name", label: "Group", kind: "text" } as Col] : columns;
    downloadCsv(`fleeto-${def.key}${trend ? `-${measure}` : ""}-${range.from}_${range.to}.csv`, toCsv(csvCols, rows, totals));
  };
  const onSort = (k: string) => set({ sort: k, dir: k === sortKey && sortDir === "asc" ? "desc" : k === sortKey ? "asc" : "asc" });

  const groupName = groups.find((g) => g.id === group)?.path ?? "";
  const filterLine = [periodText(range.from, range.to), group ? `Group ${groupName}` : user?.limited ? "Your groups" : "All groups", ...def.filters.filter((f) => params.get(f)).map((f) => `${FILTER_LABELS[f] ?? f}: set`)].join(" · ");

  return (
    <div className="grid gap-4 px-4 pb-8 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2 pt-4">
        <div>
          <p className="text-xs text-muted-foreground print:hidden">
            <Link to="/reports" className="hover:underline">
              Reports
            </Link>{" "}
            / {def.section}
          </p>
          <h1 className="text-lg font-semibold">{def.title}</h1>
          <p className="hidden text-xs text-muted-foreground print:block">{filterLine}</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Button size="sm" variant="outline" disabled={res.loading || rows.length === 0} onClick={exportCsv}>
            <Download /> Export CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer /> Print
          </Button>
        </div>
      </div>

      {def.tabs && (
        <nav className="flex gap-1 border-b border-border print:hidden" aria-label="Report views">
          {def.tabs.map((t) => (
            <Link
              key={t.key}
              to={`/reports/${t.key}?${params.toString()}`}
              className={cn("-mb-px border-b-2 px-3 py-1.5 text-[13px]", t.key === def.key ? "border-brand font-medium text-brand" : "border-transparent text-muted-foreground hover:text-foreground")}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      )}

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <QuickFilter
          label="Period"
          value={preset}
          onChange={(v) => set({ period: v || "last_month", from: v === "custom" ? range.from : "", to: v === "custom" ? range.to : "" })}
          options={PRESETS.map((p) => ({ value: p.value, label: p.label }))}
        />
        {preset === "custom" && (
          <>
            <input type="date" aria-label="From" value={range.from} onChange={(e) => set({ period: "custom", from: e.target.value, to: range.to })} className="h-8 rounded-md border border-border bg-card px-2 text-[13px]" />
            <input type="date" aria-label="To" value={range.to} onChange={(e) => set({ period: "custom", from: range.from, to: e.target.value })} className="h-8 rounded-md border border-border bg-card px-2 text-[13px]" />
          </>
        )}
        {!user?.limited && <QuickFilter label="Group" value={group} onChange={(v) => set({ group: v })} options={groups.map((g) => ({ value: g.id, label: g.path ?? g.name ?? g.id }))} />}
        {def.filters
          .filter((f) => f !== "include_future")
          .map((f) => (
            <FilterOptions key={f} name={f} value={params.get(f) ?? ""} onChange={(v) => set({ [f]: v })} />
          ))}
        {def.filters.includes("include_future") && (
          <label className="flex items-center gap-1.5 text-[13px]">
            <input type="checkbox" checked={params.get("include_future") === "yes"} onChange={(e) => set({ include_future: e.target.checked ? "yes" : "" })} /> Include future expenses
          </label>
        )}
        {trend && <QuickFilter label="Show" value={measure} onChange={(v) => set({ measure: v === "total_cost" ? "" : v })} options={MEASURES.map((m) => ({ value: m.value, label: m.label }))} />}
        {def.groupBy && (
          <QuickFilter
            label="Group by"
            value={groupBy}
            onChange={(v) => set({ by: v })}
            options={def.groupBy.map((g) => ({ value: g, label: g === "group" ? "Group" : "Vehicle" }))}
          />
        )}
        <span className="text-xs text-muted-foreground">{res.loading ? "Running…" : `${rows.length} rows`}</span>
      </div>

      {!ok && <ErrorNote message="Pick the period's start and end dates." />}

      {def.cards && !res.loading && !res.error && rows.length > 0 && <ReportCards cards={def.cards(shaped)} />}

      {trend && !res.error && (
        <Card>
          <CostBars months={monthlyStack(res.rows)} loading={res.loading} />
          <p className="px-4 pb-3 text-xs text-muted-foreground">
            Period total {money0(res.rows.reduce((s, r) => s + n(r.total_cost), 0))}
          </p>
        </Card>
      )}
      {def.bars && !res.loading && !res.error && (
        <Card className="print:break-inside-avoid">
          <HBars rows={rows} value={def.bars.value} label={def.bars.label} title={def.bars.title} top={def.bars.top} format={def.bars.value === "amount" ? money0 : undefined} />
        </Card>
      )}
      {def.report === "reminder_compliance" && !res.loading && !res.error && (
        <Card>
          <HBars
            rows={monthlyCompliance(res.rows)}
            value="pct"
            label="label"
            title="Compliance per month (% on time)"
            format={(v) => `${Math.round(v)} %`}
          />
        </Card>
      )}

      <Card className="overflow-hidden">
        <ReportTable
          columns={columns}
          rows={rows}
          sort={{ key: sortKey, dir: sortDir }}
          onSort={onSort}
          groupBy={pivot ? null : by}
          loading={res.loading}
          error={res.error}
          truncated={res.truncated}
          emptyText={`No ${def.noun} in this period.`}
        />
      </Card>
    </div>
  );
});

function monthlyCompliance(rows: Row[]): Row[] {
  const m = new Map<string, { c: number; o: number }>();
  for (const r of rows) {
    const k = String(r.month ?? "").slice(0, 7);
    const t = m.get(k) ?? { c: 0, o: 0 };
    t.c += n(r.completed);
    t.o += n(r.on_time);
    m.set(k, t);
  }
  return [...m.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([k, t]) => ({ label: k, pct: t.c > 0 ? Math.max(0.5, (t.o / t.c) * 100) : 0 }));
}
