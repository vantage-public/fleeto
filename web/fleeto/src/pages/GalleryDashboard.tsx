// Chunks 12/13 in the gallery: home tiles, the status list, the monthly cost bar, report tables
// with totals and group subtotals, and the cut-over area list, each in every state.
import type { ReactNode } from "react";
import {
  AreaVerdictList,
  AssignmentSplit,
  CostBars,
  CountCard,
  CutoverBanner,
  HBars,
  ReportCards,
  ReportTable,
  StatTile,
  StatusBreakdown,
  type AreaVerdict,
  type CostMonthBar,
  type StatusLine,
} from "@/components/Dashboard";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { pivotTrend, reportByKey, type Row } from "@/lib/report";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h2>
      <div className="grid gap-3">{children}</div>
    </section>
  );
}
function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xs text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      {children}
    </Card>
  );
}

const statuses: StatusLine[] = [
  { id: "s1", name: "Active", color: "green", count: 18, to: "/vehicles" },
  { id: "s2", name: "In Shop", color: "orange", count: 2, to: "/vehicles" },
  { id: "s3", name: "Inactive", color: "blue", count: 0, to: "/vehicles" },
  { id: "s4", name: "Out of Service", color: "red", count: 0, to: "/vehicles" },
  { id: "s5", name: "Sold", color: "gray", count: 0, to: "/vehicles" },
];

export const sampleMonths: CostMonthBar[] = [
  { month: "2026-07", label: "Jul 26", fuel: 30364, service: 0, other: 0 },
  { month: "2026-08", label: "Aug 26", fuel: 27255, service: 1374, other: 0 },
  { month: "2026-09", label: "Sep 26", fuel: 27919, service: 0, other: 0 },
  { month: "2026-10", label: "Oct 26", fuel: 28986, service: 1870, other: 0 },
  { month: "2026-11", label: "Nov 26", fuel: 27249, service: 4931, other: 0 },
  { month: "2026-12", label: "Dec 26", fuel: 20682, service: 7720, other: 5844 },
];

const opRows: Row[] = Array.from({ length: 8 }, (_, i) => ({
  vehicle: `vehicle:s${i}`,
  vehicle_name: `TRK-${100 + i}`,
  group_name: i % 3 === 0 ? "Tennessee / Nashville" : i % 3 === 1 ? "Florida" : null,
  meter_unit: i === 7 ? "hr" : "km",
  fuel_cost: 1100 + i * 97.5,
  service_cost: i % 2 ? 244.57 : 0,
  other_cost: i === 2 ? -35 : 12.5 * i,
  total_cost: 1100 + i * 97.5 + (i % 2 ? 244.57 : 0) + (i === 2 ? -35 : 12.5 * i),
  distance: i === 4 ? 0 : 40 + i * 9.3,
  cost_per_km: i === 4 ? null : (1100 + i * 97.5) / (40 + i * 9.3),
}));

const trendLong: Row[] = ["2026-10-01", "2026-11-01", "2026-12-01"].flatMap((m, mi) =>
  [0, 1, 2].map((v) => ({ vehicle: `vehicle:s${v}`, vehicle_name: `TRK-${100 + v}`, month: m, fuel_cost: 900 + v * 50 + mi * 20, charging_cost: 0, service_cost: v === 1 ? 120 : 0, expense_cost: 10, total_cost: 910 + v * 50 + mi * 20 + (v === 1 ? 120 : 0), distance: v === 2 && mi === 0 ? 0.4 : 50 + v * 10 })),
);

const failures: Row[] = [
  { submitted_at: "2026-12-15T16:59:20Z", inspection: "inspection:a", vehicle: "vehicle:s1", vehicle_name: "BSA100TRNS", group_name: "Tennessee / Nashville", form_title: "Trailer coupling check", item: "Kingpin and coupling locked", value_text: "Not locked", remark: null, failure_status: "needs_action", issue: null, issue_number: null },
  { submitted_at: "2026-12-15T14:05:19Z", inspection: "inspection:b", vehicle: "vehicle:s2", vehicle_name: "BSA104TRNS", group_name: "Georgia / Atlanta", form_title: "Fleeto Test Daily Check", item: "Tyre tread depth", value_text: "2", remark: "A very long remark the driver typed on the phone, about the front left tyre being close to the limit and the rear ones fine", failure_status: "open_issue", issue: "issue:f1", issue_number: 32 },
  { submitted_at: "2026-12-14T09:00:00Z", inspection: "inspection:c", vehicle: "vehicle:s2", vehicle_name: "BSA104TRNS", group_name: "Georgia / Atlanta", form_title: "Fleeto Test Daily Check", item: "Tyres", value_text: "Fail", remark: null, failure_status: "acknowledged", issue: null, issue_number: null },
  { submitted_at: "2026-12-13T09:00:00Z", inspection: "inspection:d", vehicle: "vehicle:s2", vehicle_name: "BSA104TRNS", group_name: "Georgia / Atlanta", form_title: "Fleeto Test Daily Check", item: "Lights", value_text: "Fail", remark: null, failure_status: "resolved", issue: "issue:f2", issue_number: 31 },
];

const areas: AreaVerdict[] = [
  { area: "vehicles", label: "Vehicles", ready: true, fleetio: 20, here: 20, open_failures: 0, last_full_at: "2026-12-15T08:01:00Z", reasons: [], notes: [] },
  { area: "meter_entries", label: "Meter entries", ready: false, fleetio: 568, here: 567, open_failures: 1, last_full_at: "2026-12-15T08:10:00Z", reasons: ["The last full re-import ended partial", "1 record failed to import", "1 record from Fleetio is missing here"], notes: [] },
  { area: "contacts", label: "Contacts", ready: true, fleetio: 48, here: 49, open_failures: 0, last_full_at: "2026-12-15T08:02:00Z", reasons: [], notes: ["1 record here was deleted in Fleetio"] },
  { area: "vendors", label: "Vendors", ready: false, fleetio: null, here: 16, open_failures: 0, last_full_at: null, reasons: ["No full re-import yet"], notes: [] },
];
const manual = [{ label: "Recalls", note: "Not in Fleetio's API: export from Fleetio and add by hand if needed" }];

export function GalleryDashboard() {
  const op = reportByKey("operating-costs")!;
  const fl = reportByKey("inspection-failures")!;
  const trend = pivotTrend(trendLong, "cost_per_km");
  return (
    <>
      <Section title="Home tiles (chunk 12)">
        <Frame label="Needs attention: counts above 0, zeros, loading, error">
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
            <CountCard title="Open issues" items={[{ label: "Open", value: 29, to: "/issues" }, { label: "Overdue", value: 0, to: "/issues" }]} />
            <CountCard title="Renewals" items={[{ label: "Overdue", value: 4, to: "/" }, { label: "Due soon", value: 3, to: "/" }]} sub="vehicle 1 · contact 6" />
            <CountCard title="Service reminders" items={[{ label: "Overdue", value: null, to: "/" }, { label: "Due soon", value: null, to: "/" }]} />
            <CountCard title="Inspection failures" items={[]} error="Your role (driver) can't see work orders or service history" />
          </div>
        </Frame>
        <Frame label="Vehicle status (a list with bars, zeros kept) / loading / empty / error">
          <StatusBreakdown rows={statuses} />
          <StatusBreakdown rows={[]} loading />
          <StatusBreakdown rows={[]} />
          <StatusBreakdown rows={[]} error="table fleet_status_count isn't in the role rules yet" />
        </Frame>
        <Frame label="Assignments, and still counting">
          <AssignmentSplit assigned={6} unassigned={14} />
          <AssignmentSplit assigned={null} unassigned={null} />
        </Frame>
      </Section>
      <Section title="Monthly cost (one stacked bar per month, one scale)">
        <Frame label="Six months; hover a bar for its parts">
          <CostBars months={sampleMonths} />
        </Frame>
        <Frame label="One month with a refund-sized value / loading / no costs / error">
          <CostBars months={[{ month: "2026-12", label: "Dec 26", fuel: 12.4, service: 0, other: 0.6 }]} height={100} />
          <CostBars months={[]} loading />
          <CostBars months={sampleMonths.map((m) => ({ ...m, fuel: 0, service: 0, other: 0 }))} />
          <CostBars months={[]} error="Your role (technician) can't open reports" />
        </Frame>
        <Frame label="Stats beside the chart">
          <div className="grid gap-3 p-4 sm:grid-cols-3">
            <StatTile label="Last month (Nov 26)" value="€32,181" />
            <StatTile label="Cost per km, last month" value="€31.35" sub="1,027 km driven" />
            <StatTile label="Cost per km, last month" value="—" sub="0 km driven" />
          </div>
        </Frame>
      </Section>
      <Section title="Report tables (chunk 13)">
        <Frame label="Operating costs: cards, sort arrow, totals row (cost per km over vehicles with km)">
          <div className="p-4">
            <ReportCards cards={op.cards!(opRows)} />
          </div>
          <ReportTable columns={op.columns} rows={opRows} sort={{ key: "total_cost", dir: "desc" }} onSort={() => {}} />
        </Frame>
        <Frame label="Grouped by group: header rows with subtotals, then the total">
          <ReportTable columns={op.columns} rows={opRows} sort={{ key: "vehicle_name", dir: "asc" }} groupBy="group_name" />
        </Frame>
        <Frame label="Cost trend pivoted (cost per km; '—' under 1 km)">
          <ReportTable columns={trend.columns} rows={trend.rows} sort={{ key: "vehicle_name", dir: "asc" }} />
        </Frame>
        <Frame label="Inspection failures: status colours, issue links, long remark">
          <ReportTable columns={fl.columns} rows={failures} sort={{ key: "submitted_at", dir: "desc" }} />
        </Frame>
        <Frame label="Top-N bars">
          <HBars rows={opRows} value="distance" label="vehicle_name" title="Distance per vehicle (top 5)" top={5} />
        </Frame>
        <Frame label="Truncated / loading / empty / error">
          <ReportTable columns={op.columns} rows={opRows.slice(0, 1)} sort={{ key: "vehicle_name", dir: "asc" }} truncated />
          <ReportTable columns={op.columns} rows={[]} sort={{ key: "vehicle_name", dir: "asc" }} loading />
          <ReportTable columns={op.columns} rows={[]} sort={{ key: "vehicle_name", dir: "asc" }} emptyText="No costs in this period." />
          <ReportTable columns={op.columns} rows={[]} sort={{ key: "vehicle_name", dir: "asc" }} error="Your role (technician) can't open reports" />
        </Frame>
      </Section>
      <Section title="Cut-over check (chunk 12)">
        <Frame label="Not ready: banner and the areas, not-ready first, reasons in words, a non-blocking note">
          <div className="p-4">
            <CutoverBanner verdict={{ ready: false, summary: "Not ready: 2 areas need attention", areas, manual }} />
          </div>
          <AreaVerdictList areas={areas} />
        </Frame>
        <Frame label="Ready: the switch-off steps">
          <div className="p-4">
            <CutoverBanner verdict={{ ready: true, summary: "Ready to switch off Fleetio", areas: areas.filter((a) => a.ready), manual }} lastFull="15 Dec, 14:20" />
          </div>
        </Frame>
        <Frame label="Checking / not checked / error">
          <AreaVerdictList areas={[]} loading />
          <AreaVerdictList areas={[]} />
          <AreaVerdictList areas={[]} error="Only an admin can check the cut-over" />
        </Frame>
      </Section>
    </>
  );
}
