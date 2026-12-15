import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DataTable, SortTH, WINDOW, countLabel, sumNote, type ServerList } from "@/components/DataTable";
import { Table, TBody, TD, THead, TR } from "@/components/ui/table";

function list(over: Partial<ServerList<{ id: string }>> = {}): ServerList<{ id: string }> {
  return {
    rows: Array.from({ length: 30 }, (_, i) => ({ id: `r${i + 1000}` })),
    start: 1000,
    sort: { column: "date", direction: "desc" },
    onSort: vi.fn(),
    total: 100_000,
    exact: true,
    all: null,
    settled: true,
    stalled: false,
    error: null,
    selected: 1005,
    select: vi.fn(),
    revealSeq: 0,
    resetSeq: 0,
    setRange: vi.fn(),
    whole: false,
    ...over,
  };
}

const table = (l: ServerList<{ id: string }>) => (
  <Table>
    <THead>
      <TR>
        <SortTH column="date">Date</SortTH>
        <SortTH column="value">Reading</SortTH>
      </TR>
    </THead>
    <TBody>
      {l.rows.map((r) => (
        <TR key={r.id}>
          <TD>{r.id}</TD>
          <TD />
        </TR>
      ))}
    </TBody>
  </Table>
);

describe("DataTable", () => {
  it("says how many rows match, exactly or as a lower bound", () => {
    expect(countLabel({ total: 100_000, exact: true }, "readings")).toBe("100,000 readings");
    expect(countLabel({ total: 150, exact: false }, "readings")).toBe("150+ readings");
    render(<DataTable list={list()} noun="readings">{table(list())}</DataTable>);
    expect(screen.getByTestId("pager-label").textContent).toBe("100,000 readings");
    expect(screen.queryByRole("button", { name: /Next page/ })).toBeNull();
  });

  it("puts the rendered rows at their place in the whole set, for the scrollbar and screen readers", () => {
    const l = list();
    const { container } = render(<DataTable list={l} noun="readings">{table(l)}</DataTable>);
    const box = container.querySelector<HTMLElement>("[data-vlist]")!;
    // 1,000 rows above and 100,000 − 1,030 below, at the default 41 px a row
    expect(box.style.paddingTop).toBe(`${1000 * 41}px`);
    expect(box.style.paddingBottom).toBe(`${(100_000 - 1030) * 41}px`);
    expect(screen.getByRole("grid").getAttribute("aria-rowcount")).toBe("100001");
    const rows = container.querySelectorAll("tbody tr");
    expect(rows[0]!.getAttribute("aria-rowindex")).toBe("1002");
    expect(rows[5]!.getAttribute("aria-selected")).toBe("true");
  });

  it("moves the selection with the list keys, and opens with Enter", () => {
    const onOpen = vi.fn();
    const l = list();
    render(<DataTable list={l} noun="readings" onOpen={onOpen}>{table(l)}</DataTable>);
    fireEvent.keyDown(window, { key: "ArrowDown" });
    expect(l.select).toHaveBeenLastCalledWith(1006, true);
    fireEvent.keyDown(window, { key: "ArrowUp" });
    expect(l.select).toHaveBeenLastCalledWith(1004, true);
    fireEvent.keyDown(window, { key: "Home" });
    expect(l.select).toHaveBeenLastCalledWith(0, true);
    fireEvent.keyDown(window, { key: "End" });
    expect(l.select).toHaveBeenLastCalledWith(99_999, true);
    fireEvent.keyDown(window, { key: "PageDown" });
    expect((l.select as ReturnType<typeof vi.fn>).mock.lastCall![0]).toBeGreaterThan(1006);
    fireEvent.keyDown(window, { key: "Enter" });
    expect(onOpen).toHaveBeenCalledWith({ id: "r1005" });
  });

  it("focuses the search with / and leaves it with Esc", () => {
    const l = list();
    function Page() {
      const ref = { current: null as HTMLInputElement | null };
      return (
        <>
          <input aria-label="Search" ref={(el) => void (ref.current = el)} />
          <DataTable list={l} noun="readings" search={ref}>
            {table(l)}
          </DataTable>
        </>
      );
    }
    render(<Page />);
    fireEvent.keyDown(document.body, { key: "/" });
    expect(document.activeElement).toBe(screen.getByLabelText("Search"));
    fireEvent.keyDown(screen.getByLabelText("Search"), { key: "Escape" });
    expect(document.activeElement).not.toBe(screen.getByLabelText("Search"));
  });

  it("sorts through the headers inside a DataTable, and not outside one", () => {
    const l = list();
    render(<DataTable list={l} noun="readings">{table(l)}</DataTable>);
    expect(screen.getByRole("columnheader", { name: "Date" }).getAttribute("aria-sort")).toBe("descending");
    fireEvent.click(screen.getByRole("button", { name: "Reading" }));
    expect(l.onSort).toHaveBeenCalledWith("value");
  });

  it("leaves headers plain outside a DataTable (the gallery)", () => {
    render(table(list()));
    expect(screen.queryByRole("button", { name: "Date" })).toBeNull();
  });

  it("explains when sums are left out", () => {
    expect(sumNote(list(), "entries")).toBe(`Sums show when the filters match ${WINDOW} entries or fewer (100,000 entries now).`);
  });
});
