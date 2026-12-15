// Chunk 03 components: vendors and the map's polygon reading.
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { VendorTable } from "@/components/VendorTable";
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
