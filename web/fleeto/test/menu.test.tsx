import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { ActionMenu, DropdownButton, RowMenuCell } from "@/components/ui/menu";
import { NAV, quickAddItems } from "@/components/AppShell";
import { DataTable, type ServerList } from "@/components/DataTable";
import { Table, TBody, TD, THead, TH, TR } from "@/components/ui/table";
import type { User } from "@/auth";

// jsdom lacks these; Radix's popper asks for them.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const user = (role: User["role"]) => ({ role, name: role, email: `${role}@x`, contact: "" }) as unknown as User;

describe("ActionMenu and DropdownButton", () => {
  it("opens from the keyboard as an ARIA menu and runs the chosen item", () => {
    const del = vi.fn();
    render(
      <MemoryRouter>
        <ActionMenu items={[{ label: "Close", onSelect: vi.fn() }, false, { label: "Delete", danger: true, separator: true, onSelect: del }]} />
      </MemoryRouter>,
    );
    const trigger = screen.getByRole("button", { name: "More actions" });
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    fireEvent.keyDown(trigger, { key: "Enter" });
    const menu = screen.getByRole("menu");
    const items = screen.getAllByRole("menuitem");
    expect(items.map((i) => i.textContent)).toEqual(["Close", "Delete"]);
    expect(menu).toBeInTheDocument();
    fireEvent.click(items[1]!);
    expect(del).toHaveBeenCalled();
  });

  it("renders nothing when the role may use none of the items", () => {
    const { container } = render(<ActionMenu items={[false, null]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("a dropdown button lists its items in the given order, links included", () => {
    render(
      <MemoryRouter>
        <DropdownButton label="Add" items={[{ label: "Add Fuel Entry", to: "/fuel/new?vehicle=v1" }, { label: "Add Issue", to: "/issues/new?vehicle=v1" }]} />
      </MemoryRouter>,
    );
    fireEvent.keyDown(screen.getByRole("button", { name: /Add/ }), { key: "ArrowDown" });
    const links = screen.getAllByRole("menuitem");
    expect(links.map((l) => l.textContent)).toEqual(["Add Fuel Entry", "Add Issue"]);
    expect(links[0]).toHaveAttribute("href", "/fuel/new?vehicle=v1");
  });

  it("a row menu doesn't open the row it sits in", () => {
    const open = vi.fn();
    render(
      <MemoryRouter>
        <table>
          <tbody>
            <tr onClick={open}>
              <RowMenuCell label="Actions for #1" items={[{ label: "View", onSelect: vi.fn() }]} />
            </tr>
          </tbody>
        </table>
      </MemoryRouter>,
    );
    const trigger = screen.getByRole("button", { name: "Actions for #1" });
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitem", { name: "View" }));
    expect(open).not.toHaveBeenCalled();
  });
});

describe("the list keys reach the row menu", () => {
  it('"." opens the selected row\'s "…" menu', () => {
    const rows = [{ id: "a" }, { id: "b" }];
    const l: ServerList<{ id: string }> = {
      rows, start: 0, sort: { column: "id", direction: "asc" }, onSort: vi.fn(), total: 2, exact: true, all: rows, settled: true, stalled: false,
      error: null, selected: 1, select: vi.fn(), revealSeq: 0, resetSeq: 0, setRange: vi.fn(), whole: true,
    };
    render(
      <MemoryRouter>
        <DataTable list={l} noun="rows">
          <Table>
            <THead>
              <TR>
                <TH>Id</TH>
                <TH />
              </TR>
            </THead>
            <TBody>
              {rows.map((r) => (
                <TR key={r.id}>
                  <TD>{r.id}</TD>
                  <RowMenuCell label={`Actions for ${r.id}`} items={[{ label: `Open ${r.id}`, onSelect: vi.fn() }]} />
                </TR>
              ))}
            </TBody>
          </Table>
        </DataTable>
      </MemoryRouter>,
    );
    fireEvent.keyDown(window, { key: "." });
    expect(screen.getByRole("menuitem", { name: "Open b" })).toBeInTheDocument();
  });
});

describe("the shell follows Fleetio", () => {
  it("sidebar: Contacts and Vendors after Service, Reports and Settings at the foot", () => {
    const order = NAV.map((s) => s.label);
    expect(order.slice(order.indexOf("Service"), order.indexOf("Service") + 4)).toEqual(["Service", "Contacts", "Vendors", "Parts & Inventory"]);
    expect(order.slice(-2)).toEqual(["Reports", "Settings"]);
    expect(NAV.find((s) => s.label === "Settings")!.items.map((i) => i.label)).toContain("Part Locations");
  });

  it("quick add: Fleetio's order, only what the role may create", () => {
    const labels = (r: User["role"]) => quickAddItems(user(r)).filter(Boolean).map((i) => (i as { label: string }).label);
    expect(labels("admin")).toEqual(["Service Entry", "Fuel Entry", "Issue", "Contact", "Import Data"]);
    expect(labels("manager")).toEqual(["Service Entry", "Fuel Entry", "Issue", "Contact"]);
    expect(labels("technician")).toEqual(["Service Entry", "Issue"]);
    expect(labels("driver")).toEqual(["Fuel Entry", "Issue"]);
  });
});
