// Chunks 04/05: the client previews match the server's rules (lib/fuel.rhai); tables render states.
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { completeAmounts, economy, fullId, offAverage, seriesDates } from "@/lib/fuel";
import { FuelTable, fuelTotals, type FuelRow } from "@/components/FuelTable";
import { IssueTable } from "@/components/Issues";
import { Timeline } from "@/components/Timeline";

const row = (over: Partial<FuelRow> = {}): FuelRow => ({
  id: "f1", vehicleId: "vehicle:v", vehicleName: "VAN-01", unit: "km", date: "2026-11-08T08:00:00Z", vendorName: null,
  meter: 10500, usage: 500, volume: 40, total: 64, price: 1.6, economy: 8, costPer: 0.128, econDistance: 500,
  note: null, partial: false, reset: false, personal: false, ...over,
});

describe("chunk 04", () => {
  it("any two of litres, price and total give the third", () => {
    expect(completeAmounts("40", "", "64").price).toBe(1.6);
    expect(completeAmounts("15", "1.6", "").total).toBe(24);
    expect(completeAmounts("40", "1.6", "70").error).toMatch("doesn't match the total");
  });

  it("recurring dates clamp to the month's end, like the server", () => {
    expect(seriesDates("2027-01-31", "2027-04-30", "monthly")).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
    expect(seriesDates("2026-12-01", "2026-10-01", "monthly")).toBe("The end date must be after the start date");
    expect(seriesDates("2026-01-01", "2045-12-31", "monthly")).toMatch("at most 120");
  });

  it("totals average economy as litres over distance, and flag outliers", () => {
    const t = fuelTotals([row(), row({ id: "f2", economy: 12, econDistance: 100, volume: 12 })]);
    expect(t.litres).toBe(52);
    // (40 + 12) L over 600 km
    expect(t.economy).toBeCloseTo((40 + 12) / 600 * 100, 5);
    expect(offAverage(11, 8)).toBe(true);
    expect(offAverage(9, 8)).toBe(false);
    expect(economy(6, "hr")).toBe("6.0 L/h");
    expect(fullId("issue", "abc")).toBe("issue:abc");
  });

  it("a fuel entry without economy says why", () => {
    render(<MemoryRouter><FuelTable rows={[row({ economy: null, note: "Partial fill-up", partial: true })]} /></MemoryRouter>);
    expect(screen.getAllByText("Partial fill-up")[0]).toBeInTheDocument();
  });
});

describe("chunk 05", () => {
  it("issue table marks overdue and shows the number", () => {
    render(
      <MemoryRouter>
        <IssueTable
          rows={[{ id: "issue:1", number: 30, priorityName: "High", priorityColor: "orange", vehicleId: null, vehicleName: "VAN-01", unit: "km", summary: "Wipers smearing", status: "open", origin: "manual", reportedAt: null, reportedBy: null, assigned: null, dueDate: null, dueMeter: 20500, overdue: true, labels: null }]}
        />
      </MemoryRouter>,
    );
    expect(screen.getAllByText("Overdue")[0]).toBeInTheDocument();
    expect(screen.getByText("#30")).toBeInTheDocument();
  });

  it("timeline shows events and comments", () => {
    render(<Timeline items={[{ id: "c1", kind: "event", body: "reported this issue", author: "Jacob Silva", at: null, edited: false }]} />);
    expect(screen.getByText(/reported this issue/)).toBeInTheDocument();
  });
});
