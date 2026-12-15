// Chunk 02 components: contacts and vehicle assignments.
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { duration } from "@/lib/format";
import { ContactTable, classifications } from "@/components/ContactTable";
import { AssignmentTable } from "@/components/AssignmentTable";

describe("chunk 02", () => {
  it("formats assignment durations", () => {
    expect(duration("2026-12-15T00:00:00Z", "2026-12-15T13:03:00Z")).toBe("13h 3m");
    expect(duration("2026-12-10T00:00:00Z", "2026-12-14T02:00:00Z")).toBe("4d 2h");
    expect(duration(null, null)).toBe("—");
  });

  it("contact table shows classifications, role and no-access", () => {
    expect(classifications({ operator: true, technician: false, employee: true })).toEqual(["Employee", "Operator"]);
    render(
      <ContactTable
        rows={[
          { id: "c1", name: "Jacob Silva", email: "j@x", groupPath: null, operator: true, technician: false, employee: false, userRole: "driver", vehicles: "BSA101TRNS", archived: false },
          { id: "c2", name: "Alice Rolfson", email: null, groupPath: null, operator: false, technician: true, employee: false, userRole: null, vehicles: "", archived: true },
        ]}
      />,
    );
    expect(screen.getAllByText("Driver")[0]).toBeInTheDocument();
    expect(screen.getAllByText("No access")[0]).toBeInTheDocument();
    expect(screen.getAllByText("archived")[0]).toBeInTheDocument();
  });

  it("assignment table marks the current one and offers Unassign only on open rows", () => {
    render(
      <MemoryRouter>
        <AssignmentTable
          onUnassign={() => {}}
          rows={[
            { id: "a1", vehicleId: "v1", vehicleName: "BSA100TRNS", contactId: "c1", contactName: "Jacob Silva", start: null, end: null, startMeter: null, endMeter: null, unit: "km", current: true, comment: null },
            { id: "a2", vehicleId: "v1", vehicleName: "BSA100TRNS", contactId: "c2", contactName: "Carlos Garcia", start: "2026-12-01T08:00:00Z", end: "2026-12-02T08:00:00Z", startMeter: 100, endMeter: 250, unit: "km", current: false, comment: null },
          ]}
        />
      </MemoryRouter>,
    );
    expect(screen.getAllByText("Since always")[0]).toBeInTheDocument();
    expect(screen.getAllByText("Current")[0]).toBeInTheDocument();
    // Unassign lives in the row "…" menu, only on the open row
    const menus = screen.getAllByRole("button", { name: /^Actions for/ });
    expect(menus).toHaveLength(4); // two rows, table and phone cards
    fireEvent.keyDown(menus[0]!, { key: "Enter" });
    expect(screen.getByRole("menuitem", { name: /Unassign/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /View Operator/ })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    fireEvent.keyDown(menus[1]!, { key: "Enter" });
    expect(screen.queryByRole("menuitem", { name: /Unassign/ })).toBeNull();
  });
});
