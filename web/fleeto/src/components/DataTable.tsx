// One way to show a long list: the server sorts and pages it, the page shows one window of rows
// at a time and says how many match in all. Nothing is sorted, filtered or cut off in the browser.
//
//   const list = useServerList(db.fuel_entries.where(where), { column: "date", direction: "desc" });
//   <DataTable list={list} noun="fuel entries">
//     <FuelTable rows={list.rows.map(fuelRow)} … />   // its headers are <SortTH column="date">
//   </DataTable>
//
// The presentational tables stay plain (the gallery renders them with sample rows and no
// list): a <SortTH> outside a <DataTable> is an ordinary header.
import { createContext, useContext, useEffect, useState, type ReactNode, type RefObject } from "react";
import { useCount, useWindow } from "@vantage-ui/client/react";
import type { LazyCollection, Model } from "@vantage-ui/client";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { TH } from "./ui/table";

export type Direction = "asc" | "desc";
export interface Sort {
  column: string;
  direction: Direction;
}

/** Rows per page on every list. */
export const PAGE_SIZE = 50;

export interface ServerList<T> {
  /** The loaded rows of the current page, in the server's order. */
  rows: T[];
  sort: Sort;
  /** Sort by `column`; a second click on the same column turns the direction round. */
  onSort: (column: string) => void;
  /** 0-based page number. */
  page: number;
  setPage: (page: number) => void;
  size: number;
  /** Index of the first row on this page. */
  start: number;
  /** Every matching row on the server, when it is known (`exact`), else the rows seen so far. */
  total: number;
  exact: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  settled: boolean;
  error: string | null;
}

/**
 * One server window over `collection`, sorted by the user's choice (else `initial`) and paged
 * `size` rows at a time. A new collection (other filters or tab) starts again at page 1 with
 * `initial` sort; the same description is the same collection object, so it can be built inline.
 */
export function useServerList<T extends Model>(collection: LazyCollection<T>, initial: Sort, size = PAGE_SIZE): ServerList<T> {
  const [state, setState] = useState({ key: collection, page: 0, sort: initial });
  const fresh = state.key !== collection;
  const page = fresh ? 0 : state.page;
  const sort = fresh ? initial : state.sort;
  useEffect(() => {
    if (fresh) setState({ key: collection, page: 0, sort: initial });
  });
  const win = useWindow(collection.sort(sort.column, sort.direction), page * size, size);
  // The window's own length is exact only once the server has sent the whole set, so the
  // count of every matching row comes from one `count` (asked again after a change).
  const counted = useCount(collection).count;
  const rows = win.items.flatMap((r) => (r ? [r] : []));
  const start = page * size;
  const exact = counted != null || win.lengthExact;
  // `length` counts from row 0, so it is never below what this page has shown.
  const total = counted ?? (win.lengthExact ? win.length : Math.max(win.length, start + rows.length));
  return {
    rows,
    sort,
    onSort: (column) =>
      setState({
        key: collection,
        page: 0,
        sort: { column, direction: sort.column === column ? (sort.direction === "asc" ? "desc" : "asc") : "asc" },
      }),
    page,
    setPage: (p) => setState({ key: collection, page: Math.max(0, p), sort }),
    size,
    start,
    total,
    exact,
    hasPrev: page > 0,
    hasNext: exact ? start + size < total : win.settled && rows.length === size,
    settled: win.settled,
    error: win.error ?? null,
  };
}

type SortCtx = Pick<ServerList<unknown>, "sort" | "onSort">;
const SortContext = createContext<SortCtx | null>(null);

/**
 * A column header that sorts its list on the server when it sits inside a <DataTable>. `column`
 * is the API column (dotted for a reference's field, as the API allows).
 */
export function SortTH({ column, className, children }: { column: string; className?: string; children?: ReactNode }) {
  const ctx = useContext(SortContext);
  if (!ctx) return <TH className={className}>{children}</TH>;
  const on = ctx.sort.column === column;
  const Icon = !on ? ArrowUpDown : ctx.sort.direction === "asc" ? ArrowUp : ArrowDown;
  const right = className?.includes("text-right");
  return (
    <TH className={className} aria-sort={on ? (ctx.sort.direction === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => ctx.onSort(column)}
        className={cn("inline-flex items-center gap-1 hover:text-foreground", right && "flex-row-reverse", on && "text-foreground")}
      >
        {children}
        <Icon className={cn("size-3", !on && "opacity-40")} />
      </button>
    </TH>
  );
}

/** "51–100 of 560 readings" with Previous / Next. Shown under every paged list. */
export function Pager<T>({ list, noun, className }: { list: ServerList<T>; noun: string; className?: string }) {
  if (list.error) return null;
  const { start, rows, total, exact } = list;
  const label =
    !list.settled && rows.length === 0
      ? ""
      : total === 0
        ? `0 ${noun}`
        : `${start + 1}–${start + rows.length} of ${total}${exact ? "" : "+"} ${noun}`;
  const paged = list.hasPrev || list.hasNext;
  return (
    <div className={cn("flex items-center justify-between gap-2 px-4 py-2 text-xs text-muted-foreground", className)}>
      <span aria-live="polite" data-testid="pager-label">
        {label}
      </span>
      {paged && (
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" disabled={!list.hasPrev} onClick={() => list.setPage(list.page - 1)} aria-label="Previous page">
            <ChevronLeft /> Previous
          </Button>
          <Button variant="outline" size="sm" disabled={!list.hasNext} onClick={() => list.setPage(list.page + 1)} aria-label="Next page">
            Next <ChevronRight />
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * What a sum row under a paged list covers. The API serves no sums over a filter (FEEDBACK.md
 * "No aggregates over the API"), so a sum is of the rows on screen: say so once it is paged.
 */
export function sumLabel<T>(list: ServerList<T>, noun: string): string {
  const all = `${list.total}${list.exact ? "" : "+"} ${noun}`;
  if (!list.hasPrev && !list.hasNext) return all;
  return `${all}; sum of ${list.start + 1}–${list.start + list.rows.length} on this page`;
}

/** Wraps a presentational table: its <SortTH> headers sort on the server, and the pager follows. */
export function DataTable<T>({ list, noun, children, pager = true }: { list: ServerList<T>; noun: string; children: ReactNode; pager?: boolean }) {
  return (
    <SortContext.Provider value={{ sort: list.sort, onSort: list.onSort }}>
      {children}
      {pager && <Pager list={list} noun={noun} className="border-t border-border" />}
    </SortContext.Provider>
  );
}

/**
 * The list keys every list page shares: ↑ ↓ move the selection, Enter opens it, `/` focuses the
 * search box, PageDown / PageUp turn the page. Keys typed into other fields are left alone.
 */
export function useListKeys<T>({
  list,
  count,
  selected,
  setSelected,
  onOpen,
  search,
}: {
  list?: ServerList<T>;
  count: number;
  selected: number;
  setSelected: (fn: (s: number) => number) => void;
  onOpen: (index: number) => void;
  search?: RefObject<HTMLInputElement | null>;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      const typing = t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA";
      if (e.key === "/" && !typing && search) {
        e.preventDefault();
        search.current?.focus();
        return;
      }
      if (typing && (t !== search?.current || !["ArrowDown", "ArrowUp", "Enter"].includes(e.key))) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelected((s) => Math.min(s + 1, count - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelected((s) => Math.max(s - 1, 0));
      } else if (e.key === "Enter" && selected < count) {
        e.preventDefault();
        onOpen(selected);
      } else if (e.key === "PageDown" && list?.hasNext) {
        e.preventDefault();
        list.setPage(list.page + 1);
        setSelected(() => 0);
      } else if (e.key === "PageUp" && list?.hasPrev) {
        e.preventDefault();
        list.setPage(list.page - 1);
        setSelected(() => 0);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
}
