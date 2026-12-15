// Chunks 12/13: report maths, periods, CSV, and the dashboard / report / cut-over components.
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { pivotTrend, presetRange, ratio, reportByKey, sortRows, toCsv, totalOf, weighted, monthlyStack } from "@/lib/report";
import { AreaVerdictList, CostBars, CountCard, ReportTable, StatusBreakdown } from "@/components/Dashboard";
import { resyncMinutes } from "@/pages/Cutover";

describe("chunk 13 report maths", () => {
  it("periods are whole UTC months and years", () => {
    const today = new Date("2026-12-15T10:00:00Z");
    expect(presetRange("last_month", today)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(presetRange("this_month", today)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(presetRange("last_3_months", today)).toEqual({ from: "2026-09-01", to: "2026-11-30" });
    expect(presetRange("last_year", today)).toEqual({ from: "2025-01-01", to: "2025-12-31" });
    expect(presetRange("last_month", new Date("2027-01-03T00:00:00Z"))).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });

  it("cost per km counts only vehicles with at least 1 km", () => {
    const rows = [
      { total_cost: 100, distance: 50 },
      { total_cost: 900, distance: 0.5 },
      { total_cost: 50, distance: 50 },
    ];
    expect(ratio(rows, "total_cost", "distance")).toBe(1.5);
    expect(ratio([{ total_cost: 10, distance: 0 }], "total_cost", "distance")).toBeNull();
  });

  it("economy is weighted by the full-tank distance, not averaged", () => {
    expect(weighted([{ e: 8, d: 500 }, { e: 12, d: 100 }, { e: null, d: 0 }], "e", "d")).toBeCloseTo((8 * 500 + 12 * 100) / 600);
  });

  it("totals: sums, custom ratios, none", () => {
    const def = reportByKey("operating-costs")!;
    const rows = [
      { total_cost: 100, distance: 50, meter_unit: "km" },
      { total_cost: 200, distance: 0, meter_unit: "km" },
    ];
    const col = (k: string) => def.columns.find((c) => c.key === k)!;
    expect(totalOf(col("total_cost"), rows)).toBe(300);
    expect(totalOf(col("cost_per_km"), rows)).toBe(2);
    expect(totalOf(col("vehicle_name"), rows)).toBeNull();
  });

  it("sorts with empty values last in both directions", () => {
    const rows = [{ v: 2 }, { v: null }, { v: 10 }];
    expect(sortRows(rows, "v", "asc").map((r) => r.v)).toEqual([2, 10, null]);
    expect(sortRows(rows, "v", "desc").map((r) => r.v)).toEqual([10, 2, null]);
  });

  it("CSV: BOM, units in the header, raw numbers, money with 2 decimals, quotes, totals last", () => {
    const def = reportByKey("expenses-by-type")!;
    const csv = toCsv(def.columns, [{ expense_type_name: 'Fines, "speed"', entries: 3, vehicles: 2, amount: 1234.5 }], { entries: 3, vehicles: 2, amount: 1234.5 });
    expect(csv.startsWith("﻿")).toBe(true);
    const lines = csv.slice(1).trim().split("\r\n");
    expect(lines[0]).toBe("Expense type,Entries,Vehicles,Amount (EUR)");
    expect(lines[1]).toBe('"Fines, ""speed""",3,2,1234.50');
    expect(lines[2]).toBe("Total,3,2,1234.50");
  });

  it("R2 pivots vehicle × month and keeps cost per km empty under 1 km", () => {
    const long = [
      { vehicle: "v1", vehicle_name: "A", month: "2026-10-01", total_cost: 100, distance: 0.5, fuel_cost: 100, charging_cost: 0, service_cost: 0, expense_cost: 0 },
      { vehicle: "v1", vehicle_name: "A", month: "2026-11-01", total_cost: 100, distance: 50, fuel_cost: 100, charging_cost: 0, service_cost: 0, expense_cost: 0 },
    ];
    const p = pivotTrend(long, "cost_per_km");
    expect(p.columns.map((c) => c.key)).toEqual(["vehicle_name", "2026-10", "2026-11", "__all"]);
    expect(p.rows[0]!["2026-10"]).toBeNull();
    expect(p.rows[0]!["2026-11"]).toBe(2);
    expect(p.rows[0]!.__all).toBe(2); // the month under 1 km is left out of the period figure
    expect(pivotTrend(long, "total_cost").rows[0]!.__all).toBe(200);
    expect(monthlyStack(long).map((m) => m.fuel)).toEqual([100, 100]);
  });
});

describe("chunk 12 components", () => {
  it("a count card links each number to its list and greys zeros", () => {
    render(
      <MemoryRouter>
        <CountCard title="Open issues" items={[{ label: "Open", value: 29, to: "/issues?tab=open" }, { label: "Overdue", value: 0, to: "/issues?tab=overdue" }]} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "Open: 29" })).toHaveAttribute("href", "/issues?tab=open");
    expect(screen.getByText("0").className).toContain("text-slate-400");
  });

  it("status breakdown keeps zero statuses", () => {
    render(
      <MemoryRouter>
        <StatusBreakdown rows={[{ id: "a", name: "Active", color: "green", count: 18, to: "/" }, { id: "s", name: "Sold", color: "gray", count: 0, to: "/" }]} />
      </MemoryRouter>,
    );
    expect(screen.getByText("Sold")).toBeInTheDocument();
  });

  it("the cost bar describes every month for screen readers, and says when there are no costs", () => {
    const { rerender } = render(<CostBars months={[{ month: "2026-11", label: "Nov 26", fuel: 1000, service: 500, other: 0 }]} />);
    expect(screen.getByRole("img", { name: /Nov 26 €1,500/ })).toBeInTheDocument();
    rerender(<CostBars months={[]} />);
    expect(screen.getByText("No costs in these months.")).toBeInTheDocument();
  });

  it("a report table shows group subtotals and a total row", () => {
    const def = reportByKey("operating-costs")!;
    render(
      <MemoryRouter>
        <ReportTable
          columns={def.columns}
          rows={[
            { vehicle_name: "A", group_name: "Florida", total_cost: 10, distance: 0 },
            { vehicle_name: "B", group_name: "Florida", total_cost: 5, distance: 0 },
            { vehicle_name: "C", group_name: "Tennessee", total_cost: 1, distance: 0 },
          ]}
          sort={{ key: "vehicle_name", dir: "asc" }}
          groupBy="group_name"
        />
      </MemoryRouter>,
    );
    expect(screen.getByText("Subtotal Florida")).toBeInTheDocument();
    expect(screen.getAllByText("Total")).toHaveLength(2); // the column and the totals row
    expect(screen.getAllByText("€15.00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("€16.00").length).toBeGreaterThan(0);
  });

  it("cut-over areas say why in words, not-ready first", () => {
    render(
      <MemoryRouter>
        <AreaVerdictList
          areas={[
            { area: "vehicles", label: "Vehicles", ready: true, fleetio: 3, here: 3, open_failures: 0, last_full_at: null, reasons: [], notes: [] },
            { area: "vendors", label: "Vendors", ready: false, fleetio: null, here: 0, open_failures: 0, last_full_at: null, reasons: ["No full re-import yet"], notes: [] },
          ]}
        />
      </MemoryRouter>,
    );
    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Vendors");
    expect(screen.getByText("No full re-import yet")).toBeInTheDocument();
    expect(resyncMinutes([])).toBe("a few minutes");
    expect(resyncMinutes([12000, 3000])).toBe("about 3 minutes");
  });
});
