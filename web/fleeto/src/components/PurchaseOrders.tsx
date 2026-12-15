// Chunk 10 components: purchase order rows and status chip, lines, cost summary, the new / edit
// form with a live cost summary, and the receive dialog's form. Plain rows in, callbacks out.
import { useState, type FormEvent, type ReactNode } from "react";
import { Plus, X } from "lucide-react";
import { date } from "@/lib/format";
import { totals } from "@/lib/service";
import { PO_STATUS, eur, poNumber, qty, unitSymbol, type PoStatus } from "@/lib/parts";
import { cn } from "@/lib/utils";
import { Empty, ErrorNote, Loading, type Option } from "./fleet";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/input";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { SortTH } from "./DataTable";
import { RowMenuCell, type MenuItems } from "./ui/menu";

export function PoStatusChip({ status }: { status: string | null | undefined }) {
  const s = PO_STATUS[(status ?? "") as PoStatus];
  if (!s) return <span className="text-muted-foreground">—</span>;
  return <span className={cn("inline-flex rounded px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap", s.cls)}>{s.label}</span>;
}

export interface PoRow {
  id: string;
  number: number | null;
  status: string | null;
  location: string | null;
  vendor: string | null;
  parts: string | null;
  description: string | null;
  createdBy: string | null;
  createdAt: string | null;
  expected: string | null;
  total: number | null;
}

/** "FLT-OIL-5W30 +1" from "FLT-OIL-5W30, FLT-FLT-1" */
export function partsShort(names: string | null | undefined): string {
  const list = (names ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (list.length === 0) return "—";
  return list.length === 1 ? list[0]! : `${list[0]} +${list.length - 1}`;
}

export function PoTable({
  rows,
  loading,
  error,
  selected,
  onOpen,
  menu,
  showVendor = true,
  emptyText = "No purchase orders match.",
}: {
  rows: PoRow[];
  loading?: boolean;
  error?: string | null;
  selected?: number;
  onOpen?: (r: PoRow) => void;
  /** The row's "…" menu (View, Edit, Delete). */
  menu?: (r: PoRow) => MenuItems;
  showVendor?: boolean;
  emptyText?: string;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading purchase orders…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  return (
    <Table>
      <THead>
        <TR>
          <SortTH column="number">PO number</SortTH>
          <SortTH column="status">Status</SortTH>
          <SortTH column="location.name">Location</SortTH>
          {showVendor && <SortTH column="vendor.name">Vendor</SortTH>}
          <TH>Parts</TH>
          <TH>Description</TH>
          <SortTH column="created_by_name">Created by</SortTH>
          <SortTH column="created_at">Created</SortTH>
          <SortTH column="expected_at">Expected</SortTH>
          <SortTH column="total" className="text-right">Total</SortTH>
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
            <TD className="font-medium whitespace-nowrap text-brand">{poNumber(r.number)}</TD>
            <TD>
              <PoStatusChip status={r.status} />
            </TD>
            <TD className="whitespace-nowrap">{r.location ?? "—"}</TD>
            {showVendor && <TD className="max-w-48 truncate">{r.vendor ?? "—"}</TD>}
            <TD className="whitespace-nowrap" title={r.parts ?? undefined}>
              {partsShort(r.parts)}
            </TD>
            <TD className="max-w-60 truncate" title={r.description ?? undefined}>
              {r.description ?? ""}
            </TD>
            <TD className="whitespace-nowrap">{r.createdBy || <span className="text-muted-foreground">—</span>}</TD>
            <TD className="whitespace-nowrap">{date(r.createdAt)}</TD>
            <TD className="whitespace-nowrap">{r.expected ? date(r.expected) : <span className="text-muted-foreground">—</span>}</TD>
            <TD className="text-right tabular-nums">{eur(r.total)}</TD>
            {menu && <RowMenuCell items={menu(r)} label={`Actions for ${poNumber(r.number)}`} />}
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

export interface PoLineRow {
  id: string;
  partId: string | null;
  partNumber: string | null;
  description: string | null;
  unit: string | null;
  quantity: number | null;
  received: number | null;
  open: number | null;
  unitCost: number | null;
  amount: number | null;
}

export function PoLinesTable({ rows, loading, error, partLink }: { rows: PoLineRow[]; loading?: boolean; error?: string | null; partLink?: (r: PoLineRow) => ReactNode }) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading lines…" />;
  if (rows.length === 0) return <Empty>No parts on this order yet.</Empty>;
  return (
    <Table>
      <THead>
        <TR>
          <TH>Part</TH>
          <TH className="text-right">Quantity</TH>
          <TH className="text-right">Received</TH>
          <TH className="text-right">Open</TH>
          <TH className="text-right">Unit cost</TH>
          <TH className="text-right">Amount</TH>
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id}>
            <TD>
              <div className="font-medium">{partLink ? partLink(r) : r.partNumber}</div>
              <div className="max-w-72 truncate text-xs text-muted-foreground">{r.description}</div>
            </TD>
            <TD className="text-right whitespace-nowrap tabular-nums">{qty(r.quantity, r.unit)}</TD>
            <TD className="text-right whitespace-nowrap tabular-nums">{qty(r.received, r.unit)}</TD>
            <TD className={cn("text-right whitespace-nowrap tabular-nums", (r.open ?? 0) > 0 && "font-medium text-amber-700")}>{qty(r.open, r.unit)}</TD>
            <TD className="text-right tabular-nums">{eur(r.unitCost)}</TD>
            <TD className="text-right tabular-nums">{eur(r.amount)}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

export interface PoCost {
  subtotal: number | null;
  discount: number | null;
  tax: number | null;
  shipping: number | null;
  total: number | null;
  discountLabel?: string;
  taxLabel?: string;
}

export function PoCostSummary({ c }: { c: PoCost }) {
  const row = (label: string, v: number | null, strong = false, sign = "") => (
    <div className={cn("flex justify-between py-1", strong && "border-t border-border pt-2 text-base font-semibold")}>
      <span className={strong ? "" : "text-muted-foreground"}>{label}</span>
      <span className="tabular-nums">
        {sign}
        {eur(v)}
      </span>
    </div>
  );
  return (
    <div className="text-[13px]">
      {row("Subtotal", c.subtotal)}
      {row(`Discount${c.discountLabel ? ` (${c.discountLabel})` : ""}`, c.discount, false, "−")}
      {row(`Tax${c.taxLabel ? ` (${c.taxLabel})` : ""}`, c.tax, false, "+")}
      {row("Shipping", c.shipping, false, "+")}
      {row("Total", c.total, true)}
    </div>
  );
}

// ---------- the form ----------

export interface PartPick extends Option {
  number: string;
  unit: string | null;
  unitCost: number | null;
  /** "12 L at Main Shop, 2 L at Van Stock" */
  stockHint?: string;
  /** manufacturer part number */
  mfr?: string | null;
}

/** A part's stock row at one location, for the work order's location picker. */
export interface StockPick {
  value: string;
  part: string;
  location: string;
  available: number | null;
  onHand: number | null;
  unit: string | null;
}

export interface PoLineValue {
  part: string;
  quantity: string;
  unit_cost: string;
}

export interface PoValues {
  vendor: string;
  location: string;
  expected_at: string; // yyyy-mm-dd
  reference: string;
  description: string;
  discount_type: "percent" | "fixed";
  discount_value: string;
  tax_type: "percent" | "fixed";
  tax_value: string;
  shipping: string;
  lines: PoLineValue[];
}

export const emptyPo = (): PoValues => ({
  vendor: "",
  location: "",
  expected_at: "",
  reference: "",
  description: "",
  discount_type: "percent",
  discount_value: "0",
  tax_type: "percent",
  tax_value: "21",
  shipping: "0",
  lines: [],
});

const parse = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")));

export function poArgs(v: PoValues) {
  const s = (x: string) => (x.trim() === "" ? undefined : x.trim());
  return {
    vendor: v.vendor,
    location: v.location,
    expected_at: s(v.expected_at),
    reference: s(v.reference),
    description: s(v.description),
    discount_type: v.discount_type,
    discount_value: parse(v.discount_value) ?? 0,
    tax_type: v.tax_type,
    tax_value: parse(v.tax_value) ?? 0,
    shipping: parse(v.shipping) ?? 0,
    lines: v.lines.map((l) => ({ part: l.part, quantity: parse(l.quantity) ?? 0, unit_cost: parse(l.unit_cost) })),
  };
}

export function poTotals(v: PoValues): PoCost {
  const sub = v.lines.reduce((a, l) => a + Math.round((parse(l.quantity) ?? 0) * (parse(l.unit_cost) ?? 0) * 100) / 100, 0);
  const t = totals(0, sub, { discount_type: v.discount_type, discount_value: parse(v.discount_value) ?? 0, tax_type: v.tax_type, tax_value: parse(v.tax_value) ?? 0 });
  const shipping = parse(v.shipping) ?? 0;
  return {
    subtotal: t.subtotal,
    discount: t.discount,
    tax: t.tax,
    shipping,
    total: Math.round((t.total + shipping) * 100) / 100,
    discountLabel: v.discount_type === "percent" ? `${parse(v.discount_value) ?? 0}%` : undefined,
    taxLabel: v.tax_type === "percent" ? `${parse(v.tax_value) ?? 0}%` : undefined,
  };
}

function Sel({ id, value, onChange, children }: { id: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-full rounded-md border border-border bg-card px-2">
      {children}
    </select>
  );
}

/** The form's id: the page header's Save button submits it. */
export const PO_FORM = "purchase-order-form";

export function PoForm({
  initial,
  vendors,
  locations,
  parts,
  submitLabel = "Save Purchase Order",
  onSubmit,
  onCancel,
}: {
  initial: PoValues;
  /** vendors marked as parts vendors */
  vendors: Option[];
  locations: Option[];
  parts: PartPick[];
  submitLabel?: string;
  onSubmit: (v: PoValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  const [add, setAdd] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof PoValues>(k: K, value: PoValues[K]) => setV((x) => ({ ...x, [k]: value }));
  const setLine = (i: number, p: Partial<PoLineValue>) => set("lines", v.lines.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const partOf = (id: string) => parts.find((p) => p.value === id);
  const c = poTotals(v);
  const addPart = (id: string) => {
    const p = partOf(id);
    if (!p || v.lines.some((l) => l.part === id)) return;
    set("lines", [...v.lines, { part: id, quantity: "1", unit_cost: p.unitCost != null ? String(p.unitCost) : "" }]);
  };
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!v.vendor) return setError("Pick a vendor");
    if (!v.location) return setError("Pick the location to ship to");
    if (v.lines.length === 0) return setError("Add at least one part");
    for (const l of v.lines) {
      const q = parse(l.quantity);
      if (q == null || Number.isNaN(q) || q <= 0) return setError(`Enter a quantity above 0 for ${partOf(l.part)?.number ?? "each part"}`);
    }
    setBusy(true);
    setError(null);
    const problem = await onSubmit(v);
    setBusy(false);
    if (problem) setError(problem);
  }
  return (
    <form id={PO_FORM} onSubmit={(e) => void submit(e)} className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="grid content-start gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 py-3 sm:grid-cols-2">
            <div className="grid gap-1">
              <Label htmlFor="po-vendor">Vendor *</Label>
              <Sel id="po-vendor" value={v.vendor} onChange={(x) => set("vendor", x)}>
                <option value="">Pick a parts vendor</option>
                {vendors.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Sel>
              {vendors.length === 0 && <span className="text-xs text-muted-foreground">No vendor is marked as a parts vendor yet.</span>}
            </div>
            <div className="grid gap-1">
              <Label htmlFor="po-location">Ship to *</Label>
              <Sel id="po-location" value={v.location} onChange={(x) => set("location", x)}>
                <option value="">Pick a part location</option>
                {locations.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Sel>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="po-expected">Expected</Label>
              <Input id="po-expected" type="date" value={v.expected_at} onChange={(e) => set("expected_at", e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="po-ref">Vendor reference</Label>
              <Input id="po-ref" value={v.reference} onChange={(e) => set("reference", e.target.value)} />
            </div>
            <div className="grid gap-1 sm:col-span-2">
              <Label htmlFor="po-desc">Description</Label>
              <textarea id="po-desc" rows={2} value={v.description} onChange={(e) => set("description", e.target.value)} className="rounded-md border border-border bg-card p-2 text-[13px]" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Parts</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 py-3">
            {v.lines.length === 0 && <p className="text-[13px] text-muted-foreground">No parts yet. Add the parts to order below.</p>}
            {v.lines.map((l, i) => {
              const p = partOf(l.part);
              const amount = Math.round((parse(l.quantity) ?? 0) * (parse(l.unit_cost) ?? 0) * 100) / 100;
              return (
                <div key={l.part} className="grid grid-cols-2 items-end gap-2 rounded-md border border-border p-2 sm:grid-cols-[1fr_6rem_7rem_6rem_auto]">
                  <div className="col-span-2 min-w-0 sm:col-span-1">
                    <div className="font-medium">{p?.number ?? l.part}</div>
                    <div className="truncate text-xs text-muted-foreground">{p?.label}</div>
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`po-q-${i}`}>Quantity{p && unitSymbol(p.unit) ? ` (${unitSymbol(p.unit)})` : ""}</Label>
                    <Input id={`po-q-${i}`} inputMode="decimal" value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`po-c-${i}`}>Unit cost (€)</Label>
                    <Input id={`po-c-${i}`} inputMode="decimal" value={l.unit_cost} onChange={(e) => setLine(i, { unit_cost: e.target.value })} />
                  </div>
                  <div className="pb-2 text-right text-[13px] tabular-nums">{eur(amount)}</div>
                  <button type="button" aria-label={`Remove ${p?.number ?? "part"}`} className="mb-1 rounded p-1 hover:bg-muted" onClick={() => set("lines", v.lines.filter((_, j) => j !== i))}>
                    <X className="size-3.5" />
                  </button>
                </div>
              );
            })}
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label="Add a part" value={add} onChange={(e) => setAdd(e.target.value)} className="h-9 min-w-56 flex-1 rounded-md border border-border bg-card px-2">
                <option value="">Pick a part…</option>
                {parts.map((p) => (
                  <option key={p.value} value={p.value} disabled={v.lines.some((l) => l.part === p.value)}>
                    {p.number} · {p.label}
                    {p.unitCost != null ? ` · ${eur(p.unitCost)}` : ""}
                  </option>
                ))}
              </select>
              <Button type="button" size="sm" variant="outline" disabled={!add} onClick={() => (addPart(add), setAdd(""))}>
                <Plus /> Add part
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="grid content-start gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Cost summary</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 py-3">
            <PoCostSummary c={c} />
            {(["discount", "tax"] as const).map((k) => (
              <div key={k} className="grid grid-cols-[1fr_5rem] items-end gap-2">
                <div className="grid gap-1">
                  <Label htmlFor={`po-${k}`}>{k === "discount" ? "Discount" : "Tax (VAT)"}</Label>
                  <Input id={`po-${k}`} inputMode="decimal" value={v[`${k}_value`]} onChange={(e) => set(`${k}_value`, e.target.value)} />
                </div>
                <select aria-label={`${k} as`} value={v[`${k}_type`]} onChange={(e) => set(`${k}_type`, e.target.value as "percent" | "fixed")} className="h-9 rounded-md border border-border bg-card px-2">
                  <option value="percent">%</option>
                  <option value="fixed">€</option>
                </select>
              </div>
            ))}
            <div className="grid gap-1">
              <Label htmlFor="po-ship">Shipping (€)</Label>
              <Input id="po-ship" inputMode="decimal" value={v.shipping} onChange={(e) => set("shipping", e.target.value)} />
            </div>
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
            {busy ? "Saving…" : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}

// ---------- receive ----------

export function ReceiveForm({
  lines,
  location,
  onSubmit,
  onCancel,
}: {
  lines: PoLineRow[];
  location: string | null;
  onSubmit: (v: { lines: { part: string; quantity: number }[]; note?: string }) => Promise<string | null>;
  onCancel: () => void;
}) {
  const open = lines.filter((l) => (l.open ?? 0) > 0);
  const [got, setGot] = useState<Record<string, string>>(() => Object.fromEntries(open.map((l) => [l.id, String(l.open ?? 0)])));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const out: { part: string; quantity: number }[] = [];
    for (const l of open) {
      const q = parse(got[l.id] ?? "");
      if (q == null || q === 0) continue;
      if (Number.isNaN(q) || q < 0) return setError(`Enter a quantity of 0 or more for ${l.partNumber}`);
      if (q > (l.open ?? 0)) return setError(`Only ${qty(l.open, l.unit)} of ${l.partNumber} is still to receive`);
      out.push({ part: l.partId ?? "", quantity: q });
    }
    if (out.length === 0) return setError("Enter what arrived");
    setBusy(true);
    setError(null);
    const problem = await onSubmit({ lines: out, note: note.trim() || undefined });
    setBusy(false);
    if (problem) setError(problem);
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-3 text-[13px]">
      <p className="text-xs text-muted-foreground">Received into {location ?? "the ship-to location"}. Each line adds to its stock there.</p>
      {open.length === 0 ? (
        <p className="text-muted-foreground">Everything on this order has arrived.</p>
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Part</TH>
              <TH className="text-right">Open</TH>
              <TH className="w-28">Receiving</TH>
            </TR>
          </THead>
          <TBody>
            {open.map((l) => (
              <TR key={l.id}>
                <TD>
                  <div className="font-medium">{l.partNumber}</div>
                  <div className="max-w-48 truncate text-xs text-muted-foreground">{l.description}</div>
                </TD>
                <TD className="text-right whitespace-nowrap tabular-nums">{qty(l.open, l.unit)}</TD>
                <TD>
                  <Input aria-label={`Receiving ${l.partNumber}`} inputMode="decimal" value={got[l.id] ?? ""} onChange={(e) => setGot((g) => ({ ...g, [l.id]: e.target.value }))} />
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
      <div className="grid gap-1">
        <Label htmlFor="rc-note">Note</Label>
        <textarea id="rc-note" rows={2} value={note} placeholder="Delivery note number, damage…" onChange={(e) => setNote(e.target.value)} className="rounded-md border border-border bg-card p-2" />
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
        <Button type="submit" disabled={busy || open.length === 0}>
          {busy ? "Receiving…" : "Receive"}
        </Button>
      </div>
    </form>
  );
}
