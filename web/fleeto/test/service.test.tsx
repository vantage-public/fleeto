// Chunks 06/07: the client previews match the server's rules (lib/service.rhai totals(),
// lib/reminder.rhai schedule()); tables and the bell render their states.
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { schedule, totals } from "@/lib/service";
import { CostSummary, WorkOrderTable, lineAmounts } from "@/components/Service";
import { BellButton, NotificationList, ReminderTable } from "@/components/Reminders";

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
