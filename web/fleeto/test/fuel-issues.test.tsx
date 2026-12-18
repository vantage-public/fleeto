// Chunks 04/05: the client previews match the server's rules (lib/fuel.rhai); tables render states.
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { completeAmounts, economy, fullId, offAverage, seriesDates } from "@/lib/fuel";
import { FuelTable, fuelTotals, type FuelRow } from "@/components/FuelTable";
import { IssueTable } from "@/components/Issues";
import { Timeline } from "@/components/Timeline";
import { issueMenus } from "@/pages/Issues";
import type { User } from "@/auth";

const as = (role: User["role"]) => ({ role, name: role, email: `${role}@x`, contact: "" }) as unknown as User;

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

  it("issue menus follow Fleetio's order and the role", () => {
    const all = ["resolve_issue", "close_issue", "delete_issue"];
    const issue = { id: "issue:1", number: 30, vehicleId: "vehicle:v", open: true, mayEdit: true };
    const labels = (items: ReturnType<typeof issueMenus>["row"]) => items.filter((i): i is Exclude<typeof i, false | null | undefined> => !!i).map((i) => i.label);
    const admin = issueMenus(issue, as("admin"), all, () => undefined);
    expect(labels(admin.row)).toEqual(["View", "Edit", "Add to Service Entry", "Draft Work Order", "Resolve with Note", "Check Service History", "Close", "Delete"]);
    expect(labels(admin.resolve)).toEqual(["Add to Service Entry", "Draft Work Order", "Resolve with Note"]);
    expect(labels(admin.more)).toEqual(["Close", "Delete"]);
    // technicians resolve and close but don't delete
    expect(labels(issueMenus(issue, as("technician"), all, () => undefined).more)).toEqual(["Close"]);
    // a driver who didn't report it only views it
    expect(labels(issueMenus({ ...issue, mayEdit: false }, as("driver"), all, () => undefined).row)).toEqual(["View"]);
    // a resolved issue reopens; the server no longer offers resolve
    const done = issueMenus({ ...issue, open: false, mayEdit: false }, as("manager"), ["reopen_issue", "close_issue"], () => undefined);
    expect(labels(done.resolve)).toEqual([]);
    expect(labels(done.more)).toEqual(["Close", "Reopen"]);
  });

  it("issue rows carry one … menu each", () => {
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    render(
      <MemoryRouter>
        <IssueTable
          rows={[{ id: "issue:1", number: 30, priorityName: null, priorityColor: null, vehicleId: null, vehicleName: "VAN-01", unit: "km", summary: "Wipers", status: "open", origin: "manual", reportedAt: null, reportedBy: null, assigned: null, dueDate: null, dueMeter: null, overdue: false, labels: null }]}
          menu={() => [{ label: "View", to: "/issues/issue:1" }]}
        />
      </MemoryRouter>,
    );
    // phone card and table row each have one; the table's is the row-menu trigger the keys open
    expect(screen.getAllByRole("button", { name: "Actions for issue #30" }).length).toBe(2);
  });

  it("timeline shows events and comments", () => {
    render(<Timeline items={[{ id: "c1", kind: "event", body: "reported this issue", author: "Jacob Silva", at: null, edited: false }]} />);
    expect(screen.getByText(/reported this issue/)).toBeInTheDocument();
  });
});
