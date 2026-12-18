// Chunks 06/07: the client previews match the server's rules (lib/service.rhai totals(),
// lib/reminder.rhai schedule()); tables and the bell render their states.
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { schedule, totals } from "@/lib/service";
import { CostSummary, WorkOrderTable, lineAmounts } from "@/components/Service";
import { BellButton, NotificationList, ReminderTable, type ReminderRow } from "@/components/Reminders";
import { RenewalTable } from "@/components/Renewals";

// jsdom lacks it; Radix's popper asks for it.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

describe("chunk 06", () => {
  it("totals: Fleetio's #103, 59 + 20, −10 %, +21 % VAT = 86.03", () => {
    expect(totals(59, 20, { discount_type: "percent", discount_value: 10, tax_type: "percent", tax_value: 21 })).toEqual({ subtotal: 79, discount: 7.9, tax: 14.93, total: 86.03 });
    expect(totals(100, 0, { discount_type: "fixed", discount_value: 5, tax_type: "fixed", tax_value: 2 }).total).toBe(97);
  });

  it("a labour line without a rate takes the technician's", () => {
    const line = { service_task: "t", description: "", service_reminder: "", items: [{ kind: "labor" as const, contact: "c", description: "", quantity: "1.5", unit_cost: "" }] };
    expect(lineAmounts(line, () => 59).labor).toBe(88.5);
  });

  it("the work order table shows its states", () => {
    const { rerender } = render(<MemoryRouter><WorkOrderTable rows={[]} emptyText="No open work orders." /></MemoryRouter>);
    expect(screen.getByText("No open work orders.")).toBeTruthy();
    rerender(<MemoryRouter><WorkOrderTable rows={[]} error="refused" /></MemoryRouter>);
    expect(screen.getByRole("alert").textContent).toContain("refused");
  });

  it("the cost summary signs discount and tax", () => {
    render(<CostSummary c={{ labor: 59, parts: 20, subtotal: 79, discount: 7.9, tax: 14.93, total: 86.03 }} />);
    expect(screen.getByText("−€7.90")).toBeTruthy();
    expect(screen.getByText("€86.03")).toBeTruthy();
  });
});

describe("chunk 07", () => {
  it("the schedule preview clamps months like the server", () => {
    const s = schedule({ time_interval: 1, time_unit: "months", base_date: "2027-01-31" });
    expect(s.next?.toISOString().slice(0, 10)).toBe("2027-02-28");
    const m = schedule({ meter_interval: 10000, meter_due_soon: 500, base_meter: 50000 });
    expect([m.nextMeter, m.soonMeter]).toEqual([60000, 59500]);
  });

  it("reminders, notifications and the bell render", () => {
    render(<MemoryRouter><ReminderTable rows={[]} emptyText="Nothing overdue." /></MemoryRouter>);
    expect(screen.getByText("Nothing overdue.")).toBeTruthy();
    render(<NotificationList rows={[{ id: "n", kind: "issue_resolved", title: "Issue #4 resolved", message: null, link: null, at: null, unread: true }]} onMarkAll={() => {}} />);
    expect(screen.getByText("1 unread")).toBeTruthy();
    render(<BellButton unread={3} />);
    expect(screen.getByLabelText("Notifications, 3 unread")).toBeTruthy();
  });
});

describe("UI parity part 1: row menus", () => {
  const wo = { id: "w1", number: 12, vehicleId: "v1", vehicleName: "TRUCK-01", statusName: "Open", statusColor: "blue", priority: null, tasks: "Oil", issuedAt: null, startedAt: null, completedAt: null, vendorName: null, assignedTo: null, total: 10 };

  it("a work order row has Fleetio's \"…\" menu and the row click still opens it", () => {
    const open = vi.fn();
    render(
      <MemoryRouter>
        <WorkOrderTable
          rows={[wo] as never}
          onOpen={open}
          menu={() => [{ label: "View", to: "/work-orders/w1" }, { label: "Edit", to: "/work-orders/w1/edit" }, { label: "Print", to: "/work-orders/w1?print=1" }, { label: "Delete", danger: true, onSelect: vi.fn() }]}
        />
      </MemoryRouter>,
    );
    const triggers = screen.getAllByRole("button", { name: "Actions for work order #12" });
    fireEvent.keyDown(triggers[triggers.length - 1]!, { key: "Enter" });
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["View", "Edit", "Print", "Delete"]);
    expect(open).not.toHaveBeenCalled();
  });

  it("a reminder row has a Resolve dropdown and a \"…\" menu", () => {
    const row = { id: "r1", vehicleId: "v1", vehicleName: "TRUCK-01", unit: "km", task: "Oil change", status: "overdue", nextDate: null, nextMeter: null, vehicleMeter: null, woId: null, woNumber: null, lastDate: null, lastMeter: null, compliance: null, program: null, snoozedUntil: null } as ReminderRow;
    render(
      <MemoryRouter>
        <ReminderTable rows={[row]} resolve={() => [{ label: "Draft Work Order", to: "/work-orders/new" }, { label: "Add to service history", to: "/service-history/new" }]} menu={() => [{ label: "View", to: "/service-reminders/r1" }]} />
      </MemoryRouter>,
    );
    fireEvent.keyDown(screen.getByRole("button", { name: /Resolve/ }), { key: "Enter" });
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Draft Work Order", "Add to service history"]);
    expect(screen.getByRole("button", { name: "Actions for Oil change on TRUCK-01" })).toBeTruthy();
  });

  it("a renewal row offers Renew in its menu (not as a button), only when active", () => {
    const renew = vi.fn();
    const row = { id: "n1", subject: "TRUCK-01", subjectId: "v1", type: "Insurance", status: "due_soon", due: "2026-12-29", daysLeft: 14, lastRenewed: null };
    render(
      <MemoryRouter>
        <RenewalTable rows={[row]} subjectLabel="Vehicle" onRenew={renew} menu={() => [{ label: "View", to: "/renewals/n1" }, { label: "Edit", to: "/vehicle-renewals/n1/edit" }]} />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("button", { name: /^Renew/ })).toBeNull();
    fireEvent.keyDown(screen.getByRole("button", { name: "Actions for Insurance of TRUCK-01" }), { key: "Enter" });
    const items = screen.getAllByRole("menuitem");
    expect(items.map((i) => i.textContent)).toEqual(["View", "Edit", "Renew"]);
    fireEvent.click(items[2]!);
    expect(renew).toHaveBeenCalled();
  });
});
