// The contact list: a dense table on wide screens, cards on a phone. Plain rows in, shown in
// the server's order (chunk 02).
import { cn } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/format";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { Chips, Empty, ErrorNote, Loading, PersonMark } from "./fleet";
import { SortTH } from "./DataTable";
import { RowMenu, RowMenuCell, type MenuItems } from "./ui/menu";

export interface ContactRow {
  id: string;
  name: string | null;
  email: string | null;
  groupPath: string | null;
  operator: boolean;
  technician: boolean;
  employee: boolean;
  userRole: string | null;
  vehicles: string | null;
  archived: boolean;
  /** chunk 11: the main photo (an attachment id) */
  photo?: string | null;
}

export function classifications(r: Pick<ContactRow, "operator" | "technician" | "employee">): string[] {
  return [r.employee && "Employee", r.operator && "Operator", r.technician && "Technician"].filter(Boolean) as string[];
}

export function ContactTable({
  rows,
  loading,
  error,
  selected,
  onSelect,
  onOpen,
  menu,
  emptyText = "No contacts match.",
}: {
  rows: ContactRow[];
  loading?: boolean;
  error?: string | null;
  selected?: number;
  onSelect?: (index: number) => void;
  onOpen?: (row: ContactRow) => void;
  /** The row's "…" menu (Fleetio: View, Edit, Merge, Archive). */
  menu?: (row: ContactRow) => MenuItems;
  emptyText?: string;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading contacts…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  const open = (r: ContactRow, i: number) => {
    onSelect?.(i);
    onOpen?.(r);
  };
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <THead>
            <TR>
              <SortTH column="name" className="w-[26%]">Name</SortTH>
              <SortTH column="email">Email</SortTH>
              <TH>Classifications</TH>
              <SortTH column="group.path">Group</SortTH>
              <SortTH column="user_role">User role</SortTH>
              <TH>Assigned vehicles</TH>
              {menu && <TH className="w-10"><span className="sr-only">Actions</span></TH>}
            </TR>
          </THead>
          <TBody>
            {rows.map((r, i) => (
              <TR
                key={r.id}
                aria-selected={selected === i}
                onClick={() => open(r, i)}
                className={cn("cursor-pointer hover:bg-muted/60", selected === i && "bg-brand/5 outline outline-brand/40")}
              >
                <TD>
                  <div className="flex items-center gap-2.5">
                    <PersonMark name={r.name} photo={r.photo} />
                    <span className="truncate font-medium text-brand">
                      {r.name ?? "—"}
                      {r.archived && <span className="ml-2 text-xs font-normal text-muted-foreground">archived</span>}
                    </span>
                  </div>
                </TD>
                <TD className="max-w-56 truncate">{r.email ?? "—"}</TD>
                <TD className="min-w-48">
                  <Chips items={classifications(r)} />
                </TD>
                <TD className="max-w-48 truncate" title={r.groupPath ?? undefined}>
                  {r.groupPath ?? "—"}
                </TD>
                <TD className="whitespace-nowrap">
                  {r.userRole ? ROLE_LABELS[r.userRole] ?? r.userRole : <span className="text-muted-foreground">No access</span>}
                </TD>
                <TD className="max-w-48 truncate">{r.vehicles || <span className="text-muted-foreground">—</span>}</TD>
                {menu && <RowMenuCell items={menu(r)} label={`Actions for ${r.name ?? "contact"}`} />}
              </TR>
            ))}
          </TBody>
        </Table>
      </div>
      <ul className="divide-y divide-border md:hidden">
        {rows.map((r, i) => (
          <li key={r.id} className="flex items-center">
            <button
              type="button"
              onClick={() => open(r, i)}
              className={cn("flex min-w-0 flex-1 items-start gap-3 px-4 py-3 text-left", selected === i && "bg-brand/5")}
            >
              <PersonMark name={r.name} photo={r.photo} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium text-brand">{r.name ?? "—"}</div>
                <div className="truncate text-xs text-muted-foreground">{r.email ?? "No email"}</div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                  <Chips items={classifications(r)} />
                  {r.vehicles && <span className="truncate text-muted-foreground">{r.vehicles}</span>}
                </div>
              </div>
            </button>
            {menu && (
              <span className="pr-2">
                <RowMenu items={menu(r)} label={`Actions for ${r.name ?? "contact"}`} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
