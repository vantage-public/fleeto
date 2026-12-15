// Every long list: the server sorts, filters and windows it, and the page renders only the rows
// in view (plus a few either side) while the scrollbar covers the whole set. Scrolling moves one
// server window (`useWindow`); one `count` sizes the scrollbar. Nothing is sorted, filtered or
// cut off in the browser.
//
//   const list = useServerList(db.fuel_entries.where(where), { column: "date", direction: "desc" });
//   <DataTable list={list} noun="fuel entries" onOpen={(f) => navigate(`/fuel/${f.id}`)}>
//     <FuelTable rows={list.rows.map(fuelRow)} … />   // its headers are <SortTH column="date">
//   </DataTable>
//
// The presentational tables stay plain (the gallery renders them with sample rows and no list):
// a <SortTH> outside a <DataTable> is an ordinary header. Inside one, the rows they render are
// list.rows, which start at list.start; the DataTable puts them at the right height and measures
// them, so a table needs no virtualising code of its own (its phone cards included).
//
// Keys, the same on every list: ↑ ↓ move the selection, PgUp / PgDn a screenful, Home / End the
// first and last row, Enter opens, `/` focuses the search, Esc leaves it. A row's "…" menu (a
// <RowMenuCell> from ui/menu) opens with "." or Shift+F10; the arrows then move in the menu.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from "react";
import { useCount, useWindow } from "@vantage-ui/client/react";
import type { LazyCollection, Model } from "@vantage-ui/client";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { TH } from "./ui/table";

export type Direction = "asc" | "desc";
export interface Sort {
  column: string;
  direction: Direction;
}

/** Rows in one server window. A set this size or smaller is held whole (and its sums are exact). */
export const WINDOW = 150;
/** The window moves in steps of this many rows, so a short scroll asks the server nothing. */
const STEP = 50;
/** Rows rendered above and below the ones in view. */
const OVERSCAN = 8;
/** Wait this long after the scroll stops before moving the window: one query per stop. */
const SETTLE_MS = 90;
/** Asks again for a window the server holds back (see useServerList). */
const NUDGES = 4;

export interface ServerList<T> {
  /** The loaded rows to render, in the server's order; rows[0] is row `start` of the set. */
  rows: T[];
  start: number;
  sort: Sort;
  /** Sort by `column`; a second click on the same column turns the direction round. */
  onSort: (column: string) => void;
  /** Rows in the whole set: the server's count when known (`exact`), else the rows seen so far. */
  total: number;
  exact: boolean;
  /** Every matching row, when the whole set is loaded (at most WINDOW rows); else null. */
  all: T[] | null;
  settled: boolean;
  /** The server held the rows in view back after every retry (a far jump into a long list). */
  stalled: boolean;
  error: string | null;
  /** The selected row, as an index into the whole set. */
  selected: number;
  /** Select row `index` (clamped); `reveal` scrolls it into view. */
  select: (index: number, reveal?: boolean) => void;
  /** Bumps on every select(…, true), so the DataTable knows to scroll. */
  revealSeq: number;
  /** Bumps when the sort or the filters change, so the DataTable goes back to the top. */
  resetSeq: number;
  /** The rows the DataTable has on screen; moves the server window once the scroll stops. */
  setRange: (from: number, to: number) => void;
  /** Whether the rows are rendered as one block (a set that fits one window). */
  whole: boolean;
}

interface State {
  key: unknown;
  sort: Sort;
  selected: number;
  revealSeq: number;
  resetSeq: number;
  from: number;
  to: number;
  winStart: number;
}

/**
 * A server window over `collection`, sorted by the user's choice (else `initial`), following the
 * DataTable's scroll position. A new collection (other filters or tab) starts again at the top
 * with `initial` sort; the same description is the same collection object, so it can be built
 * inline. `size: 0` keeps it closed (a tab not on screen).
 */
export function useServerList<T extends Model>(collection: LazyCollection<T>, initial: Sort, size = WINDOW): ServerList<T> {
  const blank = (resetSeq: number): State => ({ key: collection, sort: initial, selected: 0, revealSeq: 0, resetSeq, from: 0, to: STEP, winStart: 0 });
  const [state, setState] = useState<State>(() => blank(0));
  const fresh = state.key !== collection;
  const s = fresh ? blank(state.resetSeq + 1) : state;
  useEffect(() => {
    if (fresh) setState(blank(state.resetSeq + 1));
  });

  const sorted = collection.sort(s.sort.column, s.sort.direction);
  // Server workaround (FEEDBACK.md "Windows below collection_limit wait for the collection to
  // grow"): below the entity's collection_limit (500) vantage-server answers a window only once
  // its own copy of the list has grown past it, which it does by one page per request, else
  // after 15 s. While a window waits, ask again every 600 ms one row higher or lower (still
  // covering the rows in view), a few times: that covers any jump inside the first 500 rows.
  // A jump far past them (row 50,000 of 100,000) the server never answers with rows (FEEDBACK.md
  // "Far windows come back empty"); the list then says so instead of loading for ever.
  const [nudge, setNudge] = useState({ at: -1, n: 0 });
  const n = nudge.at === s.winStart ? nudge.n : 0;
  const winStart = s.winStart > 0 && n % 2 === 1 ? s.winStart - 1 : s.winStart;
  const win = useWindow(sorted, winStart, size > 0 ? WINDOW : 0);
  useEffect(() => {
    if (fresh || win.settled || s.winStart === 0 || n >= NUDGES) return;
    const t = setTimeout(() => setNudge({ at: s.winStart, n: n + 1 }), 600);
    return () => clearTimeout(t);
  }, [fresh, win.settled, s.winStart, n]);
  // One count for the whole set; the window's own length is exact only at its end.
  const counted = useCount(collection).count;
  const exact = counted != null || win.lengthExact;
  const total = counted ?? win.length;
  const whole = exact && total <= WINDOW;

  // Move the server window to cover the rendered rows, once the scroll has stopped there.
  let want = Math.max(0, Math.floor(s.from / STEP) * STEP);
  if (s.to > want + WINDOW) want = Math.max(0, s.to - WINDOW);
  if (whole) want = 0;
  useEffect(() => {
    if (fresh || want === s.winStart) return;
    const t = setTimeout(() => setState((p) => (p.key === collection ? { ...p, winStart: want } : p)), SETTLE_MS);
    return () => clearTimeout(t);
  }, [fresh, want, s.winStart, collection]);

  const from = whole ? 0 : Math.min(s.from, total);
  const to = whole ? total : Math.min(s.to, total);
  const rows: T[] = [];
  let start = -1;
  for (let i = from; i < to; i++) {
    const m = win.at(i);
    if (m) {
      if (start < 0) start = i;
      if (start + rows.length === i) rows.push(m);
    }
  }
  // While the rows in view load, keep the last ones rendered where they were (off screen), so
  // the table keeps its header and doesn't flash "no rows".
  const kept = useRef<{ key: unknown; sort: Sort; rows: T[]; start: number } | null>(null);
  let out = { rows, start: Math.max(start, from) };
  if (rows.length > 0) kept.current = { key: collection, sort: s.sort, rows, start };
  else if (total > 0 && !win.error && kept.current?.key === collection && kept.current.sort === s.sort) out = kept.current;

  let all: T[] | null = null;
  if (whole && s.winStart === 0 && win.settled && !win.error) {
    const items = win.items.slice(0, total);
    if (items.length === total && items.every(Boolean)) all = items as T[];
  }

  const select = useCallback(
    (index: number, reveal = false) =>
      setState((p) => {
        const base = p.key === collection ? p : blank(p.resetSeq + 1);
        const max = Math.max(0, total - 1);
        return { ...base, selected: Math.min(Math.max(0, index), max), revealSeq: base.revealSeq + (reveal ? 1 : 0) };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [collection, total],
  );
  const setRange = useCallback(
    (f: number, t: number) => setState((p) => (p.key !== collection || (p.from === f && p.to === t) ? p : { ...p, from: f, to: t })),
    [collection],
  );

  return {
    rows: out.rows,
    start: out.start,
    sort: s.sort,
    onSort: (column) =>
      setState((p) => ({
        ...blank(p.resetSeq + 1),
        sort: { column, direction: s.sort.column === column ? (s.sort.direction === "asc" ? "desc" : "asc") : "asc" },
      })),
    total,
    exact,
    all,
    settled: win.settled,
    stalled: !fresh && !win.settled && s.winStart > 0 && n >= NUDGES,
    error: win.error ?? null,
    selected: Math.min(s.selected, Math.max(0, total - 1)),
    select,
    revealSeq: s.revealSeq,
    resetSeq: s.resetSeq,
    setRange,
    whole,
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

/** "1,234 readings", or "150+ readings" until the count is in. */
export function countLabel<T>(list: Pick<ServerList<T>, "total" | "exact">, noun: string): string {
  // "1 reading", "1 fuel entry", "1 stock row to reorder": the first plural word, singular
  const words = list.total === 1 && list.exact ? noun.replace(/\b(\w+?)(ies|s)\b/, (_, w: string, end: string) => (end === "ies" ? `${w}y` : w)) : noun;
  return `${list.total.toLocaleString("en-GB")}${list.exact ? "" : "+"} ${words}`;
}

/**
 * The words for a sum row. Sums are honest only over the whole set, and the API serves no sums
 * over a filter (FEEDBACK.md "No aggregates over the API"), so a list shows them only when it
 * holds every matching row (`all`), and says so when it doesn't.
 */
export function sumNote<T>(list: ServerList<T>, noun: string): string {
  return `Sums show when the filters match ${WINDOW} ${noun} or fewer (${countLabel(list, noun)} now).`;
}

// The list the keys go to: the one the user last clicked or focused, else the newest on screen.
const lists: symbol[] = [];
const activate = (id: symbol) => {
  const i = lists.indexOf(id);
  if (i >= 0) lists.splice(i, 1);
  lists.push(id);
};

/** The nearest ancestor that scrolls vertically (the shell's <main>), else null for the window. */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if (o === "auto" || o === "scroll") return p;
  }
  return null;
}

/** The rendered row elements: the visible table body's rows, else the visible card list's items. */
function rowElements(box: HTMLElement): HTMLElement[] {
  const found = Array.from(box.querySelectorAll<HTMLElement>("tbody, ul, ol")).filter((c) => {
    if (c.closest("[data-vlist]") !== box) return false;
    // a list inside a row (badges, chips) is not the row container
    const outer = c.parentElement?.closest("tbody, ul, ol");
    return !(outer && box.contains(outer));
  });
  // The one on screen: the table on a wide screen, the cards on a phone (no layout: the first).
  const c = found.find((x) => x.offsetParent !== null) ?? found[0];
  return c ? (Array.from(c.children) as HTMLElement[]) : [];
}

/**
 * Wraps a presentational table: renders it at the scroll position, sorts through its <SortTH>
 * headers, and takes the list keys. `onOpen` is what Enter does with the selected row (else Enter
 * clicks the row, or its first link); `search` is the box `/` focuses.
 */
export function DataTable<T>({
  list,
  noun,
  children,
  onOpen,
  search,
  footer = true,
  secondary = false,
  className,
}: {
  list: ServerList<T>;
  noun: string;
  children: ReactNode;
  onOpen?: (row: T) => void;
  search?: RefObject<HTMLInputElement | null>;
  footer?: boolean;
  /** A side list on a page with a main one: it takes the keys only once clicked or focused. */
  secondary?: boolean;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState({ rowH: 41, headH: 0 });
  const [view, setView] = useState({ first: 0, rows: 20 });
  const [hasMenu, setHasMenu] = useState(false);
  const [id] = useState(() => Symbol(noun));
  const total = list.total;
  const top = list.whole ? 0 : list.start * geo.rowH;
  const bottom = list.whole ? 0 : Math.max(0, total - list.start - list.rows.length) * geo.rowH;

  // Which rows are in view, from the scroll position; the list renders those plus the overscan.
  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const sp = scrollParent(el);
    const vTop = sp ? sp.getBoundingClientRect().top : 0;
    const vBottom = sp ? sp.getBoundingClientRect().bottom : window.innerHeight;
    const listTop = el.getBoundingClientRect().top + geo.headH;
    const first = Math.max(0, Math.floor((vTop + geo.headH - listTop) / geo.rowH));
    const last = Math.max(first, Math.ceil((vBottom - listTop) / geo.rowH));
    const rows = Math.max(1, Math.floor((vBottom - vTop - geo.headH) / geo.rowH));
    setView((v) => (v.first === first && v.rows === rows ? v : { first, rows }));
    list.setRange(Math.max(0, first - OVERSCAN), Math.max(first, last) + OVERSCAN);
  }, [geo, list.setRange]);

  useEffect(() => {
    const el = box.current;
    const sp = scrollParent(el);
    const target: HTMLElement | Window = sp ?? window;
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    target.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    measure();
    return () => {
      cancelAnimationFrame(raf);
      target.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [measure, total]);

  // Measure the rendered rows (tables and phone cards differ) and mark the selected one.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const rowsEl = rowElements(el);
    const n = Math.min(rowsEl.length, list.rows.length);
    const a = n > 0 ? rowsEl[0]!.getBoundingClientRect() : null;
    const b = n > 0 ? rowsEl[n - 1]!.getBoundingClientRect() : null;
    if (a && b && b.bottom > a.top) {
      const rowH = Math.max(16, Math.round(((b.bottom - a.top) / n) * 2) / 2);
      const headH = Math.max(0, Math.round(a.top - el.getBoundingClientRect().top - top));
      if (Math.abs(rowH - geo.rowH) > 0.5 || Math.abs(headH - geo.headH) > 1) setGeo({ rowH, headH });
    }
    const menus = !!el.querySelector("[data-row-menu]");
    if (menus !== hasMenu) setHasMenu(menus);
    const table = el.querySelector("table");
    if (table && table.closest("[data-vlist]") === el) {
      table.setAttribute("role", "grid");
      table.setAttribute("aria-rowcount", String(total + 1));
      table.querySelector("thead tr")?.setAttribute("aria-rowindex", "1");
    }
    rowsEl.forEach((r, i) => {
      const at = list.start + i;
      const sel = i < list.rows.length && at === list.selected;
      if (r.tagName === "TR") r.setAttribute("aria-rowindex", String(at + 2));
      else {
        r.setAttribute("aria-posinset", String(at + 1));
        r.setAttribute("aria-setsize", String(total));
      }
      if (sel) {
        r.setAttribute("data-selected", "");
        r.setAttribute("aria-selected", "true");
      } else if (r.hasAttribute("data-selected")) {
        r.removeAttribute("data-selected");
        r.setAttribute("aria-selected", "false");
      }
    });
  });

  // A new sort or filter starts at the top: scroll the list's head into view if it's above.
  const firstReset = useRef(list.resetSeq);
  useEffect(() => {
    if (list.resetSeq === firstReset.current) return;
    const el = box.current;
    const sp = scrollParent(el);
    if (!el) return;
    const vTop = sp ? sp.getBoundingClientRect().top : 0;
    const d = el.getBoundingClientRect().top - vTop;
    if (d < 0) (sp ?? document.scrollingElement)?.scrollBy({ top: d });
  }, [list.resetSeq]);

  // Keep the selected row in view when the keys move it: first by the estimated row height (the
  // row may not be rendered yet), then by its real box once it is (rows differ in height).
  const pendingReveal = useRef(false);
  const reveal = (top: number, bottom: number) => {
    const el = box.current;
    if (!el) return;
    const sp = scrollParent(el);
    const vTop = (sp ? sp.getBoundingClientRect().top : 0) + geo.headH;
    // the count footer sticks to the bottom: a row behind it is not in view
    const vBottom = (sp ? sp.getBoundingClientRect().bottom : window.innerHeight) - (foot.current?.offsetHeight ?? 0);
    const scroller = sp ?? document.scrollingElement;
    if (top < vTop) scroller?.scrollBy({ top: top - vTop });
    else if (bottom > vBottom) scroller?.scrollBy({ top: bottom - vBottom });
  };
  useEffect(() => {
    if (list.revealSeq === 0 || !box.current) return;
    const rowTop = box.current.getBoundingClientRect().top + geo.headH + list.selected * geo.rowH;
    reveal(rowTop, rowTop + geo.rowH);
    pendingReveal.current = true;
    const raf = requestAnimationFrame(revealRendered);
    return () => cancelAnimationFrame(raf);
  }, [list.revealSeq]);
  function revealRendered() {
    if (!pendingReveal.current || !box.current) return;
    const el = box.current.querySelector<HTMLElement>("[data-selected]");
    if (!el || el.closest("[data-vlist]") !== box.current) return;
    pendingReveal.current = false;
    const r = el.getBoundingClientRect();
    reveal(r.top, r.bottom);
  }
  useLayoutEffect(revealRendered);

  // The keys.
  const latest = useRef({ list, onOpen, search, view });
  latest.current = { list, onOpen, search, view };
  useEffect(() => {
    if (secondary) lists.unshift(id);
    else activate(id);
    function onKey(e: KeyboardEvent) {
      if (lists[lists.length - 1] !== id || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const { list: l, onOpen: open, search: sb, view: v } = latest.current;
      const t = e.target instanceof HTMLElement ? e.target : document.body;
      const inSearch = !!sb?.current && t === sb.current;
      const typing = t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA" || t.isContentEditable;
      if (document.querySelector("[role=dialog], [role=menu]")) return;
      if (e.key === "/" && !typing && sb?.current) {
        e.preventDefault();
        sb.current.focus();
        sb.current.select();
        return;
      }
      if (inSearch && e.key === "Escape") {
        e.preventDefault();
        sb!.current!.blur();
        box.current?.focus({ preventScroll: true });
        return;
      }
      if (typing && !(inSearch && ["ArrowDown", "ArrowUp", "Enter", "PageDown", "PageUp"].includes(e.key))) return;
      // Leave buttons, links and tab strips their own keys unless focus is in the list itself.
      const own = box.current?.contains(t) ?? false;
      if (!own && !inSearch && t !== document.body && t.closest("button, a, [role=tablist], [role=tab], summary, details")) return;
      if (own && e.key === "Enter" && t !== box.current && t.closest("button, a")) return;
      const step = Math.max(1, v.rows - 1);
      const last = Math.max(0, l.total - 1);
      let next: number | null = null;
      // The selected row's "…" menu: the context-menu key, Shift+F10 or "." (not in the search box).
      if ((e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey) || (e.key === "." && !typing)) && l.total > 0) {
        const el = box.current ? rowElements(box.current)[l.selected - l.start] : undefined;
        const trigger = el?.querySelector<HTMLElement>("[data-row-menu]");
        if (!trigger) return;
        e.preventDefault();
        trigger.focus();
        trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        return;
      }
      switch (e.key) {
        case "ArrowDown":
          next = l.selected + 1;
          break;
        case "ArrowUp":
          next = l.selected - 1;
          break;
        case "PageDown":
          next = l.selected + step;
          break;
        case "PageUp":
          next = l.selected - step;
          break;
        case "Home":
          if (inSearch) return;
          next = 0;
          break;
        case "End":
          if (inSearch) return;
          next = last;
          break;
        case "Enter": {
          if (l.total === 0) return;
          e.preventDefault();
          const i = l.selected - l.start;
          const row = i >= 0 && i < l.rows.length ? l.rows[i] : undefined;
          if (!row) return;
          if (open) open(row);
          else {
            const el = box.current ? rowElements(box.current)[i] : undefined;
            // A clickable row opens itself; else its first link. Never a row's buttons (Delete).
            const card = el?.firstElementChild?.tagName === "BUTTON" ? (el.firstElementChild as HTMLElement) : null;
            const target = el?.classList.contains("cursor-pointer") ? el : (card ?? el?.querySelector<HTMLElement>("a[href]"));
            target?.click();
          }
          return;
        }
        default:
          return;
      }
      if (l.total === 0) return;
      e.preventDefault();
      l.select(Math.min(Math.max(0, next), last), true);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      const i = lists.indexOf(id);
      if (i >= 0) lists.splice(i, 1);
    };
  }, [id]);

  // Clicking a row selects it (and makes this the list the keys go to).
  const onPointer = (e: PointerEvent) => {
    activate(id);
    const el = box.current;
    if (!el) return;
    const rowsEl = rowElements(el);
    const i = rowsEl.findIndex((r) => r.contains(e.target as Node));
    if (i >= 0 && i < list.rows.length) list.select(list.start + i);
  };

  // The "loading" strips where rows in view aren't back yet.
  const from = Math.max(0, view.first - OVERSCAN);
  const to = Math.min(total, view.first + view.rows + OVERSCAN);
  const gaps: [number, number][] = [];
  if (!list.error && !list.whole && total > 0) {
    const a = list.start;
    const b = list.start + list.rows.length;
    if (list.rows.length === 0 || b <= from || a >= to) gaps.push([from, to]);
    else {
      if (a > from) gaps.push([from, a]);
      if (b < to) gaps.push([b, to]);
    }
  }

  const shown = list.rows.length;
  const announce =
    total > 0 && list.selected - list.start >= 0 && list.selected - list.start < shown ? `Row ${list.selected + 1} of ${countLabel(list, noun)}` : "";

  return (
    <SortContext.Provider value={{ sort: list.sort, onSort: list.onSort }}>
      <div
        ref={box}
        data-vlist=""
        tabIndex={0}
        role="region"
        aria-label={`${noun[0]!.toUpperCase()}${noun.slice(1)}: arrow keys move, Enter opens`}
        aria-busy={!list.settled}
        onPointerDown={onPointer}
        onFocus={() => activate(id)}
        className={cn("relative outline-none", className)}
        style={{ paddingTop: top, paddingBottom: bottom }}
      >
        {children}
        {gaps.map(([a, b]) => (
          <div
            key={`${a}-${b}`}
            role="status"
            aria-label="Loading rows"
            className="pointer-events-none absolute inset-x-0 flex items-start border-t border-border bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_calc(var(--row)-1px),var(--color-border)_calc(var(--row)-1px),var(--color-border)_var(--row))]"
            style={{ top: geo.headH + a * geo.rowH, height: (b - a) * geo.rowH, ["--row" as string]: `${geo.rowH}px` }}
          >
            <span className="sticky top-10 mx-3 mt-2 inline-flex items-center gap-2 rounded bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
              {list.stalled ? (
                <>The server hasn't sent rows {a + 1}–{b}. Scroll back up, or narrow the filters.</>
              ) : (
                <>
                  <span className="block h-1 w-16 overflow-hidden rounded bg-border">
                    <span className="block h-full w-1/3 animate-[vlist-load_1s_ease-in-out_infinite] bg-brand/60" />
                  </span>
                  Loading rows {a + 1}–{b}…
                </>
              )}
            </span>
          </div>
        ))}
      </div>
      {footer && !list.error && (
        <div ref={foot} className="sticky bottom-0 z-[1] flex items-center justify-between gap-2 border-t border-border bg-card px-4 py-2 text-xs text-muted-foreground print:static">
          <span data-testid="pager-label">{!list.settled && total === 0 ? "" : countLabel(list, noun)}</span>
          {total > 0 && <span className="hidden md:inline">↑ ↓ PgUp PgDn Home End to move, Enter to open{search ? ", / to search" : ""}{list.rows.length > 0 && hasMenu ? ", . for row actions" : ""}</span>}
        </div>
      )}
      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </SortContext.Provider>
  );
}
