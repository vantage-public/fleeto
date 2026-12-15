import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { initials, meter, money, statusColor, vehicleLine } from "@/lib/format";
import { VehicleTable } from "@/components/VehicleTable";
import { MeterTable } from "@/components/MeterTable";

describe("format", () => {
  it("shows meters in km or hours", () => {
    expect(meter(6569.34, "km")).toBe("6,569.3 km");
    expect(meter(12, "hr")).toBe("12 hr");
    expect(meter(null, "km")).toBe("—");
  });
  it("formats money in EUR and other helpers", () => {
    expect(money(12500)).toBe("€12,500.00");
    expect(vehicleLine({ year: 2026, make: "International", model: "MV607" })).toBe("2026 International MV607");
    expect(statusColor("Green")).toBe("#16a34a");
    expect(statusColor(null)).toBe("#64748b");
    expect(initials("BSA100TRNS")).toBe("BS");
    expect(initials("Ford Transit")).toBe("FT");
  });
});

describe("components", () => {
  it("vehicle table shows its states", () => {
    const { rerender } = render(<VehicleTable rows={[]} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading vehicles");
    rerender(<VehicleTable rows={[]} error="refused" />);
    expect(screen.getByRole("alert")).toHaveTextContent("refused");
    rerender(<VehicleTable rows={[]} emptyText="Nothing" />);
    expect(screen.getByText("Nothing")).toBeInTheDocument();
  });

  it("meter table strikes a void reading", () => {
    render(
      <MemoryRouter>
        <MeterTable
          rows={[
            { id: "a", vehicleId: "vehicle:1", vehicleName: "V1", date: "2026-12-01", value: 10, unit: "km", secondary: false, void: true, source: "fleeto", note: null },
          ]}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText("Void")).toBeInTheDocument();
    expect(screen.getAllByText("10 km")[0]).toHaveClass("line-through");
  });
});
