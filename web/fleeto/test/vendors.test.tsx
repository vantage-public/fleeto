// Chunk 03 components: vendors and the map's polygon reading.
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { VendorTable } from "@/components/VendorTable";
import { PartTable } from "@/components/Parts";
import { ImportAreaTable } from "@/components/ImportAreaTable";
import { polygonPoints } from "@/components/MapView";

describe("chunk 03", () => {
  it("vendor table shows kinds and a missing address", () => {
    render(
      <VendorTable
        rows={[
          { id: "v1", name: "Mobile Mechanic", address: null, phone: "+371 2000 0000", website: null, contactName: null, contactEmail: null, kinds: ["Service"], archived: false },
        ]}
      />,
    );
    expect(screen.getAllByText("Service")[0]).toBeInTheDocument();
    expect(screen.getByText("No address")).toBeInTheDocument();
  });

  it("vendor rows carry Fleetio's row menu: View, Edit, Archive", () => {
    const archive = vi.fn();
    const open = vi.fn();
    render(
      <MemoryRouter>
        <VendorTable
          onOpen={open}
          rows={[{ id: "v1", name: "Mobile Mechanic", address: "Riga", phone: null, website: null, contactName: null, contactEmail: null, kinds: [], archived: false }]}
          menu={() => [{ label: "View", to: "/vendors/v1" }, { label: "Edit", to: "/vendors/v1/edit" }, { label: "Archive", onSelect: archive }]}
        />
      </MemoryRouter>,
    );
    // one trigger for the table, one for the phone card
    const trigger = screen.getAllByRole("button", { name: "Actions for Mobile Mechanic" })[0]!;
    fireEvent.keyDown(trigger, { key: "Enter" });
    const items = screen.getAllByRole("menuitem").map((i) => i.textContent);
    expect(items).toEqual(["View", "Edit", "Archive"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
    expect(archive).toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it("part, purchase order and import rows use the same menu, and import rows offer both imports", () => {
    const imp = vi.fn();
    render(
      <MemoryRouter>
        <PartTable
          rows={[{ id: "p1", number: "FLT-OIL", description: null, category: null, manufacturer: null, mfrNumber: null, unit: null, unitCost: null, onHand: null, value: null, photo: null, archived: false, lowCount: null }]}
          menu={() => [{ label: "View", to: "/parts/p1" }]}
        />
        <ImportAreaTable
          rows={[{ area: "vehicles", label: "Vehicles", here: 3, fleetio: 3, checkedAt: null, lastAt: null, status: "ok", fetched: 3, created: 0, updated: 0, failed: 0, message: null }]}
          onImport={imp}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole("button", { name: "Actions for FLT-OIL" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "From Fleetio here" })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("button", { name: "Actions for Vehicles" }), { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitem", { name: /Full re-import/ }));
    expect(imp).toHaveBeenCalledWith("vehicles", true);
  });

  it("reads Fleetio polygons kept as JSON text", () => {
    expect(polygonPoints(null)).toBeNull();
    expect(polygonPoints("[[1,2],[3,4]]")).toBeNull();
    expect(polygonPoints('[{"lat":1,"lng":2},{"lat":3,"lng":4},{"lat":5,"lng":6}]')).toEqual([
      [1, 2],
      [3, 4],
      [5, 6],
    ]);
  });
});
