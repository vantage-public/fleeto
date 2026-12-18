import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DataTable, Pager, SortTH, sumLabel, type ServerList } from "@/components/DataTable";
import { Table, THead, TR } from "@/components/ui/table";

function list(over: Partial<ServerList<number>> = {}): ServerList<number> {
  return {
    rows: Array.from({ length: 50 }, (_, i) => i),
    sort: { column: "date", direction: "desc" },
    onSort: vi.fn(),
    page: 1,
    setPage: vi.fn(),
    size: 50,
    start: 50,
    total: 580,
    exact: true,
    hasPrev: true,
    hasNext: true,
    settled: true,
    error: null,
    ...over,
  };
}

const header = (
  <Table>
    <THead>
      <TR>
        <SortTH column="date">Date</SortTH>
        <SortTH column="value">Reading</SortTH>
      </TR>
    </THead>
  </Table>
);

describe("DataTable", () => {
  it("shows which rows of how many, and turns the page", () => {
    const l = list();
    render(<Pager list={l} noun="readings" />);
    expect(screen.getByTestId("pager-label").textContent).toBe("51–100 of 580 readings");
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(l.setPage).toHaveBeenCalledWith(2);
  });

  it("hides the buttons when every row fits on one page", () => {
    render(<Pager list={list({ rows: [1, 2], start: 0, page: 0, total: 2, hasPrev: false, hasNext: false })} noun="readings" />);
    expect(screen.getByTestId("pager-label").textContent).toBe("1–2 of 2 readings");
    expect(screen.queryByRole("button", { name: "Next page" })).toBeNull();
  });

  it("sorts through the headers inside a DataTable, and not outside one", () => {
    const l = list();
    render(<DataTable list={l} noun="readings">{header}</DataTable>);
    expect(screen.getByRole("columnheader", { name: "Date" }).getAttribute("aria-sort")).toBe("descending");
    fireEvent.click(screen.getByRole("button", { name: "Reading" }));
    expect(l.onSort).toHaveBeenCalledWith("value");
  });

  it("leaves headers plain outside a DataTable (the gallery)", () => {
    render(header);
    expect(screen.queryByRole("button", { name: "Date" })).toBeNull();
  });

  it("says when a sum covers only the page on screen", () => {
    expect(sumLabel(list(), "entries")).toBe("580 entries; sum of 51–100 on this page");
    expect(sumLabel(list({ rows: [1, 2], start: 0, page: 0, total: 2, hasPrev: false, hasNext: false }), "entries")).toBe("2 entries");
  });
});
