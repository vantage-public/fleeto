// UI parity part 1: the vehicle's "+ Add ▾" items per role, and the row "…" menus on the vehicle,
// fuel and expense lists.
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { User } from "@/auth";
import { menuItems } from "@/components/ui/menu";
import { vehicleAddItems } from "@/pages/VehicleProfile";
import { VehicleTable, type VehicleRow } from "@/components/VehicleTable";
import { ExpenseTable, type ExpenseRow } from "@/components/Expenses";
import { FuelTable, type FuelRow } from "@/components/FuelTable";

const as = (role: User["role"]): User => ({ name: role, email: `${role}@x`, role, contact: "contact:c1" });
const labels = (role: User["role"], archived = false) => menuItems(vehicleAddItems(as(role), "vehicle:v1", archived, () => {})).map((i) => i.label);

describe("vehicle + Add menu", () => {
  it("lists Fleetio's items in Fleetio's order for an admin", () => {
    expect(labels("admin")).toEqual([
      "Add Vehicle Assignment",
      "Add Fuel Entry",
      "Add Expense Entry",
      "Add Service Entry",
      "Add Issue",
      "Add Inspection Submission",
      "Add Work Order",
      "Add Service Reminder",
      "Add Vehicle Renewal Reminder",
      "Add Meter Entry",
    ]);
  });

  it("keeps only what each role may do", () => {
    expect(labels("manager")).toEqual(labels("admin"));
    expect(labels("technician")).toEqual(["Add Service Entry", "Add Issue", "Add Inspection Submission", "Add Work Order", "Add Meter Entry"]);
    expect(labels("driver")).toEqual(["Add Fuel Entry", "Add Issue", "Add Inspection Submission", "Add Meter Entry"]);
    expect(labels("admin", true)).toEqual(["Add Meter Entry"]);
  });

  it("opens each screen with the vehicle filled in", () => {
    const fuel = menuItems(vehicleAddItems(as("admin"), "vehicle:v1", false, () => {})).find((i) => i.label === "Add Fuel Entry");
    expect(fuel?.to).toBe("/fuel/new?vehicle=vehicle%3Av1");
  });
});

const vehicle: VehicleRow = {
  id: "vehicle:v1",
  name: "BSA105TRNS",
  year: 2020,
  make: "Ford",
  model: "Transit",
  vin: null,
  license_plate: null,
  statusName: "Active",
  statusColor: "green",
  typeName: "Van",
  groupPath: null,
  meter: 100,
  meterUnit: "km",
  archived: false,
  operator: null,
};

describe("row menus", () => {
  it("vehicle list: a row menu, and 'Unassigned' opens the assignment", () => {
    const assign = vi.fn();
    const open = vi.fn();
    render(
      <MemoryRouter>
        <VehicleTable rows={[vehicle]} onOpen={open} onAssign={assign} menu={() => [{ label: "View", to: "/vehicles/vehicle%3Av1" }]} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Unassigned" }));
    expect(assign).toHaveBeenCalledWith(vehicle);
    expect(open).not.toHaveBeenCalled();
    const [trigger] = screen.getAllByRole("button", { name: "Actions for BSA105TRNS" });
    fireEvent.keyDown(trigger!, { key: "Enter" });
    expect(screen.getByRole("menuitem", { name: "View" })).toHaveAttribute("href", "/vehicles/vehicle%3Av1");
  });

  it("expense rows open on click, and Edit / Delete sit in the row menu (no red text buttons)", () => {
    const row: ExpenseRow = { id: "e1", vehicleId: null, vehicleName: null, date: "2026-12-01", typeName: "Insurance", vendorName: null, amount: 100, notes: null, recurring: "monthly", imported: false };
    const open = vi.fn();
    const del = vi.fn();
    render(<ExpenseTable rows={[row]} onOpen={open} onDelete={del} />);
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    fireEvent.click(screen.getByText("Insurance"));
    expect(open).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(screen.getByRole("button", { name: /^Actions for the Insurance/ }), { key: "Enter" });
    expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Edit", "Delete", "Delete this and later"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete this and later" }));
    expect(del).toHaveBeenCalledWith(row, true);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("fuel rows carry the menu they're given", () => {
    const row: FuelRow = {
      id: "f1", vehicleId: null, vehicleName: "BSA104TRNS", unit: "km", date: "2026-12-15T10:00:00Z", vendorName: null, meter: 1, usage: null,
      volume: 10, total: 15, price: 1.5, economy: null, costPer: null, econDistance: null, note: null, partial: false, reset: false, personal: false,
    };
    render(
      <MemoryRouter>
        <FuelTable rows={[row]} menu={() => [{ label: "View", to: "/fuel/f1" }, { label: "Delete", danger: true, onSelect: () => {} }]} />
      </MemoryRouter>,
    );
    const triggers = screen.getAllByRole("button", { name: /^Actions for the fuel entry/ });
    expect(triggers).toHaveLength(2); // table and phone card
    fireEvent.keyDown(triggers[0]!, { key: "Enter" });
    expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["View", "Delete"]);
  });
});
