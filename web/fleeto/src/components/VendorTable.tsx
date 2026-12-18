// The vendor list (chunk 03): Name, Full address, Phone, Website, Contact name and email,
// as Fleetio's; cards on a phone. Plain rows in, in the server's order.
import { cn } from "@/lib/utils";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { Chips, Empty, ErrorNote, Loading } from "./fleet";
import { SortTH } from "./DataTable";
import { RowMenu, RowMenuCell, type MenuItems } from "./ui/menu";

export interface VendorRow {
  id: string;
  name: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  contactName: string | null;
  contactEmail: string | null;
  kinds: string[];
  archived: boolean;
}

export function VendorTable({
  rows,
  loading,
  error,
  selected,
  onSelect,
  onOpen,
  menu,
  emptyText = "No vendors match.",
}: {
  rows: VendorRow[];
  loading?: boolean;
  error?: string | null;
  selected?: number;
  onSelect?: (index: number) => void;
  onOpen?: (row: VendorRow) => void;
  /** The row's "…" menu (Fleetio: View, Edit, Merge, Archive). */
  menu?: (row: VendorRow) => MenuItems;
  emptyText?: string;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading vendors…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  const open = (r: VendorRow, i: number) => {
    onSelect?.(i);
    onOpen?.(r);
  };
  return (
    <>
      <div className="hidden md:block">
        <Table>
          <THead>
            <TR>
              <SortTH column="name" className="w-[22%]">Name</SortTH>
              <TH>Full Address</TH>
              <TH>Phone</TH>
              <TH>Website</TH>
              <SortTH column="contact_name">Contact Name</SortTH>
              <SortTH column="contact_email">Contact Email</SortTH>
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
                  <div className="truncate font-medium text-brand">
                    {r.name ?? "—"}
                    {r.archived && <span className="ml-2 text-xs font-normal text-muted-foreground">archived</span>}
                  </div>
                  <div className="mt-0.5">
                    <Chips items={r.kinds} />
                  </div>
                </TD>
                <TD className="max-w-72 truncate" title={r.address ?? undefined}>
                  {r.address || <span className="text-muted-foreground">—</span>}
                </TD>
                <TD className="whitespace-nowrap">{r.phone ?? "—"}</TD>
                <TD className="max-w-40 truncate">
                  {r.website ? (
                    <a
                      href={r.website.startsWith("http") ? r.website : `https://${r.website}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-brand hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {r.website}
                    </a>
                  ) : (
                    "—"
                  )}
                </TD>
                <TD className="max-w-40 truncate">{r.contactName ?? "—"}</TD>
                <TD className="max-w-48 truncate">{r.contactEmail ?? "—"}</TD>
                {menu && <RowMenuCell items={menu(r)} label={`Actions for ${r.name ?? "vendor"}`} />}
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
              className={cn("min-w-0 flex-1 px-4 py-3 text-left", selected === i && "bg-brand/5")}
            >
              <div className="truncate font-medium text-brand">{r.name ?? "—"}</div>
              <div className="truncate text-xs text-muted-foreground">{r.address || "No address"}</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                <Chips items={r.kinds} />
                {r.phone && <span>{r.phone}</span>}
              </div>
            </button>
            {menu && (
              <span className="pr-2">
                <RowMenu items={menu(r)} label={`Actions for ${r.name ?? "vendor"}`} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
