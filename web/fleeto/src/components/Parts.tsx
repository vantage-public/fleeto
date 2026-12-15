// Chunk 10 components: the parts table, stock per location (with Adjust / Transfer), low stock,
// inventory history, the adjust and transfer forms and the part form. Plain rows in, callbacks
// out; the pages in pages/Parts.tsx read the API and call its actions.
import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowRightLeft, Package, Plus, SlidersHorizontal, X } from "lucide-react";
import { date, dateTime, initials } from "@/lib/format";
import { ENTRY_KIND, UNITS, UNIT_LABELS, eur, poNumber, qty, signedQty, unitSymbol } from "@/lib/parts";
import { cn } from "@/lib/utils";
import { Empty, ErrorNote, Loading, RecordPhoto, type Option } from "./fleet";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/input";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { Tabs, TabsList, TabsTrigger } from "./ui/tabs";
import { SortTH } from "./DataTable";
import { RowMenuCell, type MenuItems } from "./ui/menu";

// ---------- marks and chips ----------

export function PartMark({ number, photo, size = "sm" }: { number: string | null | undefined; photo?: string | null; size?: "sm" | "lg" }) {
  const box = size === "sm" ? "size-8 text-[10px]" : "size-16 text-base";
  return (
    <RecordPhoto
      photo={photo}
      className={cn("rounded-md bg-muted", box)}
      fallback={
        <span className={cn("inline-flex shrink-0 items-center justify-center rounded-md bg-amber-100 font-semibold text-amber-800", box)} aria-hidden>
          {number ? initials(number) : <Package className="size-4" />}
        </span>
      }
    />
  );
}

export function EntryKindChip({ kind }: { kind: string | null | undefined }) {
  const k = ENTRY_KIND[kind ?? ""];
  if (!k) return <span className="text-muted-foreground">—</span>;
  return <span className={cn("inline-flex rounded px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap", k.cls)}>{k.label}</span>;
}

function States({ error, loading, empty, emptyText, label }: { error?: string | null; loading?: boolean; empty: boolean; emptyText: ReactNode; label: string }) {
  if (error) return <ErrorNote message={error} />;
  if (loading && empty) return <Loading label={`Loading ${label}…`} />;
  if (empty) return <Empty>{emptyText}</Empty>;
  return null;
}

// ---------- the parts table ----------

export interface PartRow {
  id: string;
  number: string | null;
  description: string | null;
  category: string | null;
  manufacturer: string | null;
  mfrNumber: string | null;
  unit: string | null;
  unitCost: number | null;
  onHand: number | null;
  value: number | null;
  photo: string | null;
  archived: boolean;
  lowCount: number | null;
}

export function PartTable({
  rows,
  loading,
  error,
  selected,
  onOpen,
  menu,
  emptyText = "No parts match.",
}: {
  rows: PartRow[];
  loading?: boolean;
  error?: string | null;
  selected?: number;
  onOpen?: (r: PartRow) => void;
  /** The row's "…" menu (Fleetio: View, Edit, Archive). */
  menu?: (r: PartRow) => MenuItems;
  emptyText?: string;
}) {
  const s = States({ error, loading, empty: rows.length === 0, emptyText, label: "parts" });
  if (s) return s;
  return (
    <Table>
      <THead>
        <TR>
          <SortTH column="number">Part</SortTH>
          <SortTH column="description">Description</SortTH>
          <SortTH column="category.name">Category</SortTH>
          <SortTH column="manufacturer.name">Manufacturer</SortTH>
          <SortTH column="manufacturer_part_number">Mfr. part #</SortTH>
          <TH>Unit</TH>
          <SortTH column="unit_cost" className="text-right">Unit cost</SortTH>
          <SortTH column="on_hand" className="text-right">On hand</SortTH>
          <SortTH column="inventory_value" className="text-right">Value</SortTH>
          {menu && (
            <TH className="w-10">
              <span className="sr-only">Actions</span>
            </TH>
          )}
        </TR>
      </THead>
      <TBody>
        {rows.map((r, i) => (
          <TR key={r.id} aria-selected={selected === i} onClick={() => onOpen?.(r)} className={cn("cursor-pointer hover:bg-muted/60", selected === i && "bg-brand/5 outline outline-brand/40")}>
            <TD>
              <div className="flex items-center gap-2.5">
                <PartMark number={r.number} photo={r.photo} />
                <span className="font-medium whitespace-nowrap text-brand">
                  {r.number ?? "—"}
                  {r.archived && <span className="ml-2 text-xs font-normal text-muted-foreground">archived</span>}
                  {(r.lowCount ?? 0) > 0 && (
                    <Badge tone="warning" className="ml-2">
                      Low
                    </Badge>
                  )}
                </span>
              </div>
            </TD>
            <TD className="max-w-72 truncate" title={r.description ?? undefined}>
              {r.description ?? "—"}
            </TD>
            <TD className="whitespace-nowrap">{r.category ?? "—"}</TD>
            <TD className="whitespace-nowrap">{r.manufacturer ?? "—"}</TD>
            <TD className="font-mono text-xs whitespace-nowrap">{r.mfrNumber ?? "—"}</TD>
            <TD className="whitespace-nowrap">{r.unit ?? "—"}</TD>
            <TD className="text-right tabular-nums">{eur(r.unitCost)}</TD>
            <TD className="text-right whitespace-nowrap tabular-nums">{qty(r.onHand, r.unit)}</TD>
            <TD className="text-right tabular-nums">{eur(r.value)}</TD>
            {menu && <RowMenuCell items={menu(r)} label={`Actions for ${r.number ?? "part"}`} />}
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

// ---------- stock per location ----------

export interface StockRow {
  id: string;
  partId: string | null;
  partNumber: string | null;
  description: string | null;
  unit: string | null;
  unitCost: number | null;
  locationId: string | null;
  location: string | null;
  place: string | null;
  onHand: number | null;
  allocated: number | null;
  available: number | null;
  reorder: number | null;
  max: number | null;
  low: boolean;
  suggested: number | null;
  active: boolean;
}

/** A location tab of the parts list: that location's aisle / row / bin and quantities. */
export function LocationStockTable({ rows, loading, error, onOpen, emptyText = "No parts at this location." }: { rows: StockRow[]; loading?: boolean; error?: string | null; onOpen?: (r: StockRow) => void; emptyText?: string }) {
  const s = States({ error, loading, empty: rows.length === 0, emptyText, label: "stock" });
  if (s) return s;
  return (
    <Table>
      <THead>
        <TR>
          <SortTH column="part.number">Part</SortTH>
          <TH>Description</TH>
          <TH>Aisle / row / bin</TH>
          <SortTH column="on_hand" className="text-right">On hand</SortTH>
          <SortTH column="available" className="text-right">Available</SortTH>
          <SortTH column="reorder_point" className="text-right">Reorder point</SortTH>
          <SortTH column="part.unit_cost" className="text-right">Unit cost</SortTH>
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id} onClick={() => onOpen?.(r)} className="cursor-pointer hover:bg-muted/60">
            <TD className="font-medium whitespace-nowrap text-brand">
              {r.partNumber ?? "—"}
              {r.low && (
                <Badge tone="warning" className="ml-2">
                  Low
                </Badge>
              )}
            </TD>
            <TD className="max-w-72 truncate">{r.description ?? "—"}</TD>
            <TD className="whitespace-nowrap">{r.place || "—"}</TD>
            <TD className="text-right whitespace-nowrap tabular-nums">{qty(r.onHand, r.unit)}</TD>
            <TD className="text-right whitespace-nowrap tabular-nums">{qty(r.available, r.unit)}</TD>
            <TD className="text-right whitespace-nowrap tabular-nums">{r.reorder == null ? "—" : qty(r.reorder, r.unit)}</TD>
            <TD className="text-right tabular-nums">{eur(r.unitCost)}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

/** The Low stock tab: tick rows of one location, then "Create purchase order". */
export function LowStockTable({
  rows,
  loading,
  error,
  checked,
  onToggle,
  onOpen,
}: {
  rows: StockRow[];
  loading?: boolean;
  error?: string | null;
  checked: string[];
  onToggle?: (r: StockRow) => void;
  onOpen?: (r: StockRow) => void;
}) {
  const s = States({ error, loading, empty: rows.length === 0, emptyText: "Nothing is below its reorder point.", label: "low stock" });
  if (s) return s;
  const loc = rows.find((r) => checked.includes(r.id))?.locationId;
  return (
    <Table>
      <THead>
        <TR>
          <TH className="w-8" />
          <SortTH column="part.number">Part</SortTH>
          <SortTH column="location.name">Location</SortTH>
          <SortTH column="on_hand" className="text-right">On hand</SortTH>
          <SortTH column="reorder_point" className="text-right">Reorder point</SortTH>
          <SortTH column="max_quantity" className="text-right">Max</SortTH>
          <SortTH column="suggested_order" className="text-right">Suggested order</SortTH>
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => {
          const other = !!loc && r.locationId !== loc;
          return (
            <TR key={r.id} className={cn("hover:bg-muted/60", checked.includes(r.id) && "bg-brand/5")}>
              <TD>
                <input
                  type="checkbox"
                  aria-label={`Order ${r.partNumber} for ${r.location}`}
                  checked={checked.includes(r.id)}
                  disabled={other}
                  title={other ? "One purchase order ships to one location" : undefined}
                  onChange={() => onToggle?.(r)}
                />
              </TD>
              <TD className="cursor-pointer" onClick={() => onOpen?.(r)}>
                <div className="font-medium text-brand">{r.partNumber ?? "—"}</div>
                <div className="max-w-72 truncate text-xs text-muted-foreground">{r.description}</div>
              </TD>
              <TD className="whitespace-nowrap">{r.location ?? "—"}</TD>
              <TD className="text-right whitespace-nowrap text-red-700 tabular-nums">{qty(r.onHand, r.unit)}</TD>
              <TD className="text-right whitespace-nowrap tabular-nums">{qty(r.reorder, r.unit)}</TD>
              <TD className="text-right whitespace-nowrap tabular-nums">{r.max == null ? "—" : qty(r.max, r.unit)}</TD>
              <TD className="text-right font-medium whitespace-nowrap tabular-nums">{qty(r.suggested, r.unit)}</TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}

/** The part page's Locations card. */
export function StockTable({
  rows,
  loading,
  error,
  onAdjust,
  onTransfer,
}: {
  rows: StockRow[];
  loading?: boolean;
  error?: string | null;
  onAdjust?: (r: StockRow) => void;
  onTransfer?: (r: StockRow) => void;
}) {
  const s = States({ error, loading, empty: rows.length === 0, emptyText: "Not stocked at any location. Edit the part to add one.", label: "locations" });
  if (s) return s;
  return (
    <Table>
      <THead>
        <TR>
          <TH>Location</TH>
          <TH>Aisle / row / bin</TH>
          <TH className="text-right">On hand</TH>
          <TH className="text-right">Allocated</TH>
          <TH className="text-right">Available</TH>
          <TH className="text-right">Reorder point</TH>
          <TH className="text-right">Max</TH>
          {(onAdjust || onTransfer) && <TH />}
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id} className={cn(!r.active && "text-muted-foreground")}>
            <TD className="whitespace-nowrap">
              <span className="font-medium">{r.location ?? "—"}</span>
              {r.low && (
                <Badge tone="warning" className="ml-2">
                  Low
                </Badge>
              )}
              {!r.active && <Badge className="ml-2">Disabled</Badge>}
            </TD>
            <TD className="whitespace-nowrap">{r.place || "—"}</TD>
            <TD className="text-right font-medium whitespace-nowrap tabular-nums">{qty(r.onHand, r.unit)}</TD>
            <TD className="text-right whitespace-nowrap tabular-nums">{qty(r.allocated, r.unit)}</TD>
            <TD className="text-right whitespace-nowrap tabular-nums">{qty(r.available, r.unit)}</TD>
            <TD className="text-right whitespace-nowrap tabular-nums">{r.reorder == null ? "—" : qty(r.reorder, r.unit)}</TD>
            <TD className="text-right whitespace-nowrap tabular-nums">{r.max == null ? "—" : qty(r.max, r.unit)}</TD>
            {(onAdjust || onTransfer) && (
              <TD className="text-right whitespace-nowrap">
                {r.active && onAdjust && (
                  <Button size="sm" variant="ghost" onClick={() => onAdjust(r)}>
                    <SlidersHorizontal /> Adjust
                  </Button>
                )}
                {r.active && onTransfer && (
                  <Button size="sm" variant="ghost" onClick={() => onTransfer(r)}>
                    <ArrowRightLeft /> Transfer
                  </Button>
                )}
              </TD>
            )}
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

// ---------- adjust and transfer ----------

const parse = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")));

export interface AdjustValues {
  mode: "count" | "change";
  counted?: number;
  quantity?: number;
  reason?: string;
  note?: string;
}

export function AdjustForm({
  stock,
  reasons,
  onSubmit,
  onCancel,
}: {
  stock: StockRow;
  reasons: Option[];
  onSubmit: (v: AdjustValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [mode, setMode] = useState<"count" | "change">("count");
  const [counted, setCounted] = useState("");
  const [change, setChange] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const onHand = stock.onHand ?? 0;
  const c = parse(counted);
  const q = parse(change);
  const diff = mode === "count" ? (c == null ? null : c - onHand) : (q ?? null);
  const sym = unitSymbol(stock.unit);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (mode === "count" && (c == null || Number.isNaN(c) || c < 0)) return setError("Enter the quantity you counted");
    if (mode === "change" && (q == null || Number.isNaN(q) || q === 0)) return setError("Enter the quantity to add (or a negative one to remove)");
    if (mode === "change" && onHand + (q ?? 0) < 0) return setError(`Only ${qty(onHand, stock.unit)} on hand`);
    setBusy(true);
    setError(null);
    const problem = await onSubmit({ mode, counted: mode === "count" ? c : undefined, quantity: mode === "change" ? q : undefined, reason: reason || undefined, note: note.trim() || undefined });
    setBusy(false);
    if (problem) setError(problem);
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-3 text-[13px]">
      <div className="text-xs text-muted-foreground">
        {stock.partNumber} at {stock.location}
      </div>
      <Tabs value={mode} onValueChange={(v) => setMode(v as "count" | "change")}>
        <TabsList>
          <TabsTrigger value="count">Count</TabsTrigger>
          <TabsTrigger value="change">Add / remove</TabsTrigger>
        </TabsList>
      </Tabs>
      {mode === "count" ? (
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <Label>On hand</Label>
            <div className="h-8 py-1.5 font-medium tabular-nums">{qty(onHand, stock.unit)}</div>
          </div>
          <span className="pb-2 text-muted-foreground">→</span>
          <div className="grid w-28 gap-1">
            <Label htmlFor="adj-counted">Counted{sym ? ` (${sym})` : ""}</Label>
            <Input id="adj-counted" inputMode="decimal" autoFocus value={counted} onChange={(e) => setCounted(e.target.value)} />
          </div>
          <span className="pb-2 text-muted-foreground">→</span>
          <div className="grid gap-1">
            <Label>Difference</Label>
            <div className={cn("h-8 py-1.5 font-medium tabular-nums", diff != null && diff > 0 && "text-green-700", diff != null && diff < 0 && "text-red-700")}>{diff == null ? "—" : signedQty(diff, stock.unit)}</div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid w-40 gap-1">
            <Label htmlFor="adj-qty">Quantity (+ add, − remove){sym ? ` ${sym}` : ""}</Label>
            <Input id="adj-qty" inputMode="decimal" autoFocus placeholder="+5 or -2" value={change} onChange={(e) => setChange(e.target.value)} />
          </div>
          <span className="pb-2 text-muted-foreground">
            On hand {qty(onHand, stock.unit)} → <b className="text-foreground">{q == null || Number.isNaN(q) ? "—" : qty(onHand + q, stock.unit)}</b>
          </span>
        </div>
      )}
      <div className="grid gap-1">
        <Label htmlFor="adj-reason">Reason</Label>
        <select id="adj-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
          <option value="">No reason</option>
          {reasons.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1">
        <Label htmlFor="adj-note">Note</Label>
        <textarea id="adj-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="rounded-md border border-border bg-card p-2" />
      </div>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save adjustment"}
        </Button>
      </div>
    </form>
  );
}

export function TransferForm({
  stock,
  targets,
  onSubmit,
  onCancel,
}: {
  stock: StockRow;
  /** other active locations, with the part's on hand there when it has a stock row */
  targets: (Option & { onHand?: number | null })[];
  onSubmit: (v: { to_location: string; quantity: number; note?: string }) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [to, setTo] = useState(targets[0]?.value ?? "");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const q = parse(quantity);
  const target = targets.find((t) => t.value === to);
  const avail = stock.onHand ?? 0;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!to) return setError("Pick the location to move to");
    if (q == null || Number.isNaN(q) || q <= 0) return setError("Enter a quantity above 0");
    if (q > avail) return setError(`Only ${qty(avail, stock.unit)} of ${stock.partNumber} at ${stock.location}`);
    setBusy(true);
    setError(null);
    const problem = await onSubmit({ to_location: to, quantity: q, note: note.trim() || undefined });
    setBusy(false);
    if (problem) setError(problem);
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-3 text-[13px]">
      <div className="text-xs text-muted-foreground">
        {stock.partNumber} from {stock.location} ({qty(avail, stock.unit)} on hand)
      </div>
      {targets.length === 0 ? (
        <p className="text-muted-foreground">There is no other active part location to move it to.</p>
      ) : (
        <>
          <div className="grid gap-1">
            <Label htmlFor="tr-to">To location</Label>
            <select id="tr-to" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
              {targets.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid w-40 gap-1">
            <Label htmlFor="tr-qty">Quantity{unitSymbol(stock.unit) ? ` (${unitSymbol(stock.unit)})` : ""}</Label>
            <Input id="tr-qty" inputMode="decimal" autoFocus value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </div>
          {q != null && !Number.isNaN(q) && q > 0 && (
            <p className="text-xs text-muted-foreground">
              {stock.location}: {qty(avail, stock.unit)} → <b className="text-foreground">{qty(avail - q, stock.unit)}</b> · {target?.label}: {qty(target?.onHand ?? 0, stock.unit)} →{" "}
              <b className="text-foreground">{qty((target?.onHand ?? 0) + q, stock.unit)}</b>
            </p>
          )}
          <div className="grid gap-1">
            <Label htmlFor="tr-note">Note</Label>
            <textarea id="tr-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="rounded-md border border-border bg-card p-2" />
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || targets.length === 0}>
          {busy ? "Moving…" : "Transfer"}
        </Button>
      </div>
    </form>
  );
}

// ---------- inventory history ----------

export interface EntryRow {
  id: string;
  at: string | null;
  location: string | null;
  kind: string | null;
  reason: string | null;
  quantity: number | null;
  balance: number | null;
  unit: string | null;
  partId?: string | null;
  partNumber?: string | null;
  woId: string | null;
  woNumber: number | null;
  poId: string | null;
  poNumber: number | null;
  transferWith: string | null;
  note: string | null;
  by: string | null;
}

export function InventoryHistoryTable({ rows, loading, error, showPart = false, emptyText = "No stock movements yet." }: { rows: EntryRow[]; loading?: boolean; error?: string | null; showPart?: boolean; emptyText?: string }) {
  const s = States({ error, loading, empty: rows.length === 0, emptyText, label: "history" });
  if (s) return s;
  return (
    <Table>
      <THead>
        <TR>
          <SortTH column="occurred_at">Date</SortTH>
          {showPart && <SortTH column="part.number">Part</SortTH>}
          <SortTH column="location.name">Location</SortTH>
          <SortTH column="kind">Kind</SortTH>
          <TH>Reason</TH>
          <SortTH column="quantity" className="text-right">Quantity</SortTH>
          <TH className="text-right">Balance after</TH>
          <TH>Work order / PO</TH>
          <TH>Note</TH>
          <TH>By</TH>
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id}>
            <TD className="whitespace-nowrap">{dateTime(r.at)}</TD>
            {showPart && (
              <TD className="whitespace-nowrap">
                {r.partId ? (
                  <Link className="text-brand hover:underline" to={`/parts/${encodeURIComponent(r.partId)}`}>
                    {r.partNumber}
                  </Link>
                ) : (
                  r.partNumber
                )}
              </TD>
            )}
            <TD className="whitespace-nowrap">
              {r.location ?? "—"}
              {r.transferWith && <div className="text-xs text-muted-foreground">{(r.quantity ?? 0) < 0 ? "to" : "from"} {r.transferWith}</div>}
            </TD>
            <TD>
              <EntryKindChip kind={r.kind} />
            </TD>
            <TD>{r.reason ?? <span className="text-muted-foreground">—</span>}</TD>
            <TD className={cn("text-right font-medium whitespace-nowrap tabular-nums", (r.quantity ?? 0) > 0 ? "text-green-700" : (r.quantity ?? 0) < 0 ? "text-red-700" : "")}>{signedQty(r.quantity, r.unit)}</TD>
            <TD className="text-right whitespace-nowrap tabular-nums">{qty(r.balance, r.unit)}</TD>
            <TD className="whitespace-nowrap">
              {r.woId && (
                <Link className="text-brand hover:underline" to={`/work-orders/${encodeURIComponent(r.woId)}`}>
                  WO #{r.woNumber}
                </Link>
              )}
              {r.poId && (
                <Link className="text-brand hover:underline" to={`/purchase-orders/${encodeURIComponent(r.poId)}`}>
                  {poNumber(r.poNumber)}
                </Link>
              )}
              {!r.woId && !r.poId && <span className="text-muted-foreground">—</span>}
            </TD>
            <TD className="max-w-56 truncate" title={r.note ?? undefined}>
              {r.note ?? ""}
            </TD>
            <TD className="whitespace-nowrap">{r.by || <span className="text-muted-foreground">—</span>}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

// ---------- work order lines that used a part ----------

export interface PartUseRow {
  id: string;
  woId: string | null;
  woNumber: number | null;
  vehicle: string | null;
  issuedAt: string | null;
  location: string | null;
  quantity: number | null;
  unit: string | null;
  unitCost: number | null;
  amount: number | null;
  consumed: boolean;
  completed: boolean;
}

export function PartUseTable({ rows, loading, error }: { rows: PartUseRow[]; loading?: boolean; error?: string | null }) {
  const s = States({ error, loading, empty: rows.length === 0, emptyText: "This part is not used on any work orders.", label: "work orders" });
  if (s) return s;
  return (
    <Table>
      <THead>
        <TR>
          <SortTH column="work_order.number">Work order</SortTH>
          <TH>Vehicle</TH>
          <SortTH column="work_order.issued_at">Issued</SortTH>
          <TH>From</TH>
          <SortTH column="quantity" className="text-right">Quantity</SortTH>
          <TH className="text-right">Unit cost</TH>
          <TH className="text-right">Amount</TH>
          <TH>Stock</TH>
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id}>
            <TD>
              {r.woId ? (
                <Link className="font-medium text-brand hover:underline" to={`/work-orders/${encodeURIComponent(r.woId)}`}>
                  #{r.woNumber}
                </Link>
              ) : (
                "—"
              )}
            </TD>
            <TD>{r.vehicle ?? "—"}</TD>
            <TD className="whitespace-nowrap">{date(r.issuedAt)}</TD>
            <TD className="whitespace-nowrap">{r.location ?? <span className="text-muted-foreground">No location</span>}</TD>
            <TD className="text-right whitespace-nowrap tabular-nums">{qty(r.quantity, r.unit)}</TD>
            <TD className="text-right tabular-nums">{eur(r.unitCost)}</TD>
            <TD className="text-right tabular-nums">{eur(r.amount)}</TD>
            <TD>{r.consumed ? <Badge tone="success">Taken out</Badge> : r.completed ? <Badge>No stock</Badge> : <Badge tone="info">Allocated</Badge>}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

// ---------- the part form ----------

export interface PartLocationValue {
  location: string;
  aisle: string;
  row: string;
  bin: string;
  reorder_point: string;
  max_quantity: string;
  active: boolean;
}

export interface PartValues {
  number: string;
  description: string;
  category: string;
  manufacturer: string;
  manufacturer_part_number: string;
  upc: string;
  unit: string;
  unit_cost: string;
  notes: string;
  locations: PartLocationValue[];
}

export const emptyPart = (): PartValues => ({
  number: "",
  description: "",
  category: "",
  manufacturer: "",
  manufacturer_part_number: "",
  upc: "",
  unit: "each",
  unit_cost: "",
  notes: "",
  locations: [],
});

export function partArgs(v: PartValues) {
  const s = (x: string) => (x.trim() === "" ? undefined : x.trim());
  return {
    number: v.number.trim(),
    description: s(v.description),
    category: s(v.category),
    manufacturer: s(v.manufacturer),
    manufacturer_part_number: s(v.manufacturer_part_number),
    upc: s(v.upc),
    unit: v.unit,
    unit_cost: parse(v.unit_cost),
    notes: s(v.notes),
    locations: v.locations.map((l) => ({
      location: l.location,
      aisle: s(l.aisle),
      row: s(l.row),
      bin: s(l.bin),
      reorder_point: parse(l.reorder_point),
      max_quantity: parse(l.max_quantity),
      active: l.active,
    })),
  };
}

function Help({ children }: { children: ReactNode }) {
  return <span className="text-xs text-muted-foreground">{children}</span>;
}

/** A text box with matching options and "Create 'X'" when nothing matches exactly. */
export function CreatablePicker({
  id,
  value,
  options,
  onChange,
  onCreate,
  placeholder,
}: {
  id: string;
  value: string;
  options: Option[];
  onChange: (v: string) => void;
  onCreate?: (name: string) => Promise<{ id: string } | string>;
  placeholder?: string;
}) {
  const current = options.find((o) => o.value === value);
  const [text, setText] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shown = text ?? current?.label ?? "";
  const q = (text ?? "").trim().toLowerCase();
  const matches = options.filter((o) => !q || o.label.toLowerCase().includes(q)).slice(0, 8);
  const exact = options.some((o) => o.label.toLowerCase() === q);
  return (
    <div className="relative">
      <Input
        id={id}
        value={shown}
        placeholder={placeholder}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => (setText(e.target.value), setOpen(true), e.target.value === "" && onChange(""))}
      />
      {value && (
        <button type="button" aria-label="Clear" className="absolute top-1.5 right-1.5 rounded p-0.5 hover:bg-muted" onClick={() => (onChange(""), setText(""))}>
          <X className="size-3.5" />
        </button>
      )}
      {open && (matches.length > 0 || (q && !exact && onCreate)) && (
        <ul className="absolute top-9 right-0 left-0 z-30 max-h-56 overflow-y-auto rounded-md border border-border bg-card text-[13px] shadow-lg">
          {matches.map((o) => (
            <li key={o.value}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => (onChange(o.value), setText(null), setOpen(false))} className="block w-full px-3 py-1.5 text-left hover:bg-muted">
                {o.label}
              </button>
            </li>
          ))}
          {q && !exact && onCreate && (
            <li>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={async () => {
                  const name = (text ?? "").trim();
                  const out = await onCreate(name);
                  if (typeof out === "string") return setError(out);
                  setError(null);
                  onChange(out.id);
                  setText(null);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-1 border-t border-border px-3 py-1.5 text-left text-brand hover:bg-muted"
              >
                <Plus className="size-3.5" /> Create “{(text ?? "").trim()}”
              </button>
            </li>
          )}
        </ul>
      )}
      {error && <span className="text-xs text-red-700">{error}</span>}
    </div>
  );
}

/** The form's id: the page header's Save button submits it. */
export const PART_FORM = "part-form";

export function PartForm({
  initial,
  editing = false,
  categories,
  manufacturers,
  locations,
  onCreateManufacturer,
  onSubmit,
  onCancel,
}: {
  initial: PartValues;
  editing?: boolean;
  categories: Option[];
  manufacturers: Option[];
  /** active part locations */
  locations: Option[];
  onCreateManufacturer?: (name: string) => Promise<{ id: string } | string>;
  onSubmit: (v: PartValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof PartValues>(k: K, value: PartValues[K]) => setV((x) => ({ ...x, [k]: value }));
  const setLoc = (i: number, p: Partial<PartLocationValue>) => set("locations", v.locations.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const sym = unitSymbol(v.unit);
  const toggle = (loc: string) => {
    const i = v.locations.findIndex((l) => l.location === loc);
    if (i < 0) set("locations", [...v.locations, { location: loc, aisle: "", row: "", bin: "", reorder_point: "", max_quantity: "", active: true }]);
    else setLoc(i, { active: !v.locations[i]!.active });
  };
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!v.number.trim()) return setError("Enter a part number");
    const cost = parse(v.unit_cost);
    if (cost != null && (Number.isNaN(cost) || cost < 0)) return setError("The unit cost can't be negative");
    for (const l of v.locations) {
      const r = parse(l.reorder_point);
      const m = parse(l.max_quantity);
      if ((r ?? 0) < 0 || (m ?? 0) < 0) return setError("Reorder point and max can't be negative");
      if (r != null && m != null && m < r) return setError("Max must be at least the reorder point");
    }
    setBusy(true);
    setError(null);
    const problem = await onSubmit(v);
    setBusy(false);
    if (problem) setError(problem);
  }
  const locName = (id: string) => locations.find((o) => o.value === id)?.label ?? id;
  return (
    <form id={PART_FORM} onSubmit={(e) => void submit(e)} className="grid max-w-3xl gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 py-3 sm:grid-cols-2">
          <div className="grid gap-1 sm:col-span-2">
            <Label htmlFor="pt-number">Part number *</Label>
            <Input id="pt-number" value={v.number} onChange={(e) => set("number", e.target.value)} />
            <Help>Internal part identifier. Must be unique per part.</Help>
          </div>
          <div className="grid gap-1 sm:col-span-2">
            <Label htmlFor="pt-desc">Description</Label>
            <textarea id="pt-desc" rows={2} value={v.description} onChange={(e) => set("description", e.target.value)} className="rounded-md border border-border bg-card p-2 text-[13px]" />
            <Help>Brief overview of the part.</Help>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="pt-cat">Category</Label>
            <select id="pt-cat" value={v.category} onChange={(e) => set("category", e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
              <option value="">No category</option>
              {categories.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="pt-mfr">Manufacturer</Label>
            <CreatablePicker id="pt-mfr" value={v.manufacturer} options={manufacturers} onChange={(x) => set("manufacturer", x)} onCreate={onCreateManufacturer} placeholder="Search or create" />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="pt-mpn">Manufacturer part #</Label>
            <Input id="pt-mpn" value={v.manufacturer_part_number} onChange={(e) => set("manufacturer_part_number", e.target.value)} />
            <Help>Manufacturer specific part number that can differentiate the part from an internal part number.</Help>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="pt-upc">UPC</Label>
            <Input id="pt-upc" value={v.upc} onChange={(e) => set("upc", e.target.value)} />
            <Help>Universal Product Code, from the barcode on the package.</Help>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="pt-cost">Unit cost (€)</Label>
            <Input id="pt-cost" inputMode="decimal" value={v.unit_cost} onChange={(e) => set("unit_cost", e.target.value)} />
            <Help>{sym ? `Price per ${sym}` : "Price per unit"}; fills work orders and purchase orders.</Help>
          </div>
          <div className="grid gap-1">
            <Label htmlFor="pt-unit">Measurement unit</Label>
            <select id="pt-unit" value={v.unit} onChange={(e) => set("unit", e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {UNIT_LABELS[u]}
                </option>
              ))}
            </select>
            {editing && <Help>A part that already has stock keeps its unit.</Help>}
          </div>
          <div className="grid gap-1 sm:col-span-2">
            <Label htmlFor="pt-notes">Notes</Label>
            <textarea id="pt-notes" rows={2} value={v.notes} onChange={(e) => set("notes", e.target.value)} className="rounded-md border border-border bg-card p-2 text-[13px]" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Locations</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 py-3">
          <Help>Activate for any location to set Aisle/Row/Bin information. Locations are managed in Part Locations.</Help>
          <div className="flex flex-wrap gap-2">
            {locations.length === 0 && <span className="text-[13px] text-muted-foreground">No part locations yet.</span>}
            {locations.map((o) => {
              const l = v.locations.find((x) => x.location === o.value);
              const on = !!l && l.active;
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(o.value)}
                  className={cn("rounded-full border px-3 py-1 text-[13px]", on ? "border-brand bg-brand/10 text-brand" : "border-border text-muted-foreground hover:bg-muted")}
                >
                  {on ? "✓ " : "+ "}
                  {o.label}
                </button>
              );
            })}
          </div>
          {v.locations.map((l, i) =>
            !l.active ? (
              <p key={l.location} className="text-xs text-muted-foreground">
                {locName(l.location)}: disabled (its history stays).
              </p>
            ) : (
              <div key={l.location} className="grid grid-cols-3 items-end gap-2 rounded-md border border-border p-2 sm:grid-cols-[10rem_repeat(5,1fr)]">
                <div className="col-span-3 font-medium sm:col-span-1">
                  {locName(l.location)} <Badge tone="success">Active</Badge>
                </div>
                {(["aisle", "row", "bin"] as const).map((k) => (
                  <div key={k} className="grid gap-1">
                    <Label htmlFor={`pt-${k}-${i}`}>{k[0]!.toUpperCase() + k.slice(1)}</Label>
                    <Input id={`pt-${k}-${i}`} value={l[k]} onChange={(e) => setLoc(i, { [k]: e.target.value })} />
                  </div>
                ))}
                <div className="grid gap-1">
                  <Label htmlFor={`pt-rp-${i}`}>Reorder point{sym ? ` (${sym})` : ""}</Label>
                  <Input id={`pt-rp-${i}`} inputMode="decimal" value={l.reorder_point} onChange={(e) => setLoc(i, { reorder_point: e.target.value })} />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor={`pt-max-${i}`}>Max{sym ? ` (${sym})` : ""}</Label>
                  <Input id={`pt-max-${i}`} inputMode="decimal" value={l.max_quantity} onChange={(e) => setLoc(i, { max_quantity: e.target.value })} />
                </div>
              </div>
            ),
          )}
          {v.locations.some((l) => l.active) && <Help>Below the reorder point the part shows under Low stock and the office is notified. Max sets the suggested order.</Help>}
        </CardContent>
      </Card>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save Part"}
        </Button>
      </div>
    </form>
  );
}
