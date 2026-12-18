// Purchase orders (chunk 10): the list (a tab per status with counts, vendor / location filters,
// search), a purchase order's page (buttons by status and role, lines, cost summary, receipts,
// files, print) and the new / edit form. Writes: save_purchase_order and the row actions; the
// server checks every role and status.
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useCollection, useCount, useRecord } from "@vantage-ui/client/react";
import { DataTable, useServerList } from "@/components/DataTable";
import { ArrowLeft, Ban, CheckCircle2, Eye, PackageCheck, Pencil, Plus, Printer, Search, Send, Trash2 } from "lucide-react";
import { ActionMenu } from "@/components/ui/menu";
import { canManage, canService, useUser } from "@/auth";
import { entryRow, poLineRow, poRow, useDb } from "@/data";
import { date, dateTime } from "@/lib/format";
import { fullId } from "@/lib/fuel";
import { PO_STATUS, PO_STATUSES, poNumber, qty, type PoStatus } from "@/lib/parts";
import type { PurchaseOrders } from "@/vantage.gen";
import { ErrorNote, Loading, PageHeader, QuickFilter } from "@/components/fleet";
import { InventoryHistoryTable } from "@/components/Parts";
import { PO_FORM, PoCostSummary, PoForm, PoLinesTable, PoStatusChip, PoTable, ReceiveForm, emptyPo, poArgs, type PartPick, type PoValues, type StockPick } from "@/components/PurchaseOrders";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePartLocations } from "./Parts";

const poPath = (id: string) => `/purchase-orders/${encodeURIComponent(id)}`;

const TabCount = observer(({ status }: { status: string }) => {
  const db = useDb();
  const { count } = useCount(db.purchase_orders.where(status ? { status } : {}));
  return count == null ? null : <span className="ml-1 text-xs text-muted-foreground tabular-nums">{count}</span>;
});

export const PurchaseOrderList = observer(() => {
  const db = useDb();
  const navigate = useNavigate();
  const user = useUser();
  const [params, setParams] = useSearchParams();
  const tab = params.get("status") ?? "";
  const vendor = params.get("vendor") ?? "";
  const location = params.get("location") ?? "";
  const [q, setQ] = useState("");
  const searchBox = useRef<HTMLInputElement>(null);
  const [deleting, setDeleting] = useState<PurchaseOrders | null>(null);
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  const where: Record<string, unknown> = {};
  if (tab) where.status = tab;
  if (vendor) where.vendor = vendor;
  if (location) where.location = location;
  const term = q.trim().toLowerCase();
  if (term) where.search_text = { like: term };
  const list = useServerList(db.purchase_orders.where(where), { column: "number", direction: "desc" });
  const vendors = useCollection(db.vendors.where({ is_parts: true }).sort("name", "asc")).items;
  const locations = usePartLocations(true);
  return (
    <div>
      <PageHeader title="Purchase Orders">
        {canManage(user) && (
          <Button size="sm" onClick={() => navigate("/purchase-orders/new")}>
            <Plus /> Add Purchase Order
          </Button>
        )}
      </PageHeader>
      <div className="px-4 md:px-6">
        <Tabs value={tab || "all"} onValueChange={(v) => set("status", v === "all" ? "" : v)}>
          <TabsList className="overflow-x-auto overflow-y-hidden">
            <TabsTrigger value="all">
              All <TabCount status="" />
            </TabsTrigger>
            {PO_STATUSES.map((s) => (
              <TabsTrigger key={s} value={s}>
                {PO_STATUS[s].label} <TabCount status={s} />
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2 py-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={searchBox}
              type="search"
              aria-label="Search number, reference or description"
              placeholder="Search PO number, reference, description  ( / )"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-8 w-full rounded-md border border-border bg-card pr-2 pl-8 text-[13px]"
            />
          </div>
          <QuickFilter label="Vendor" value={vendor} onChange={(v) => set("vendor", v)} options={vendors.map((v) => ({ value: v.id, label: v.name ?? v.id }))} />
          <QuickFilter label="Location" value={location} onChange={(v) => set("location", v)} options={locations} />
        </div>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="purchase orders" search={searchBox} onOpen={(p) => navigate(poPath(p.id))}>
          <PoTable
            rows={list.rows.map(poRow)}
            loading={!list.settled}
            error={list.error}
            onOpen={(r) => navigate(poPath(r.id))}
            menu={(r) => {
              const po = list.rows.find((x) => x.id === r.id);
              const office = canManage(user);
              return [
                { label: "View", icon: Eye, to: poPath(r.id) },
                office && r.status === "draft" && { label: "Edit", icon: Pencil, to: `${poPath(r.id)}/edit` },
                office && po && (r.status === "draft" || r.status === "cancelled") && { label: "Delete", icon: Trash2, danger: true, separator: true, onSelect: () => setDeleting(po) },
              ];
            }}
            emptyText={tab || vendor || location || term ? "No purchase orders match these filters." : "No purchase orders yet."}
          />
        </DataTable>
      </div>
      {deleting && <StepDialog po={deleting} step="delete" onClose={() => setDeleting(null)} />}
    </div>
  );
});

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 border-b border-border py-1.5 last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children ?? "—"}</dd>
    </div>
  );
}

type Step = "order" | "close" | "cancel" | "delete";
const STEP: Record<Step, { title: string; text: (n: string) => string; button: string; danger?: boolean }> = {
  order: { title: "Mark as ordered", text: () => "Its parts and prices can't change after this.", button: "Mark as ordered" },
  close: { title: "Close", text: () => "Nothing more will be received on it.", button: "Close purchase order" },
  cancel: { title: "Cancel", text: () => "The vendor isn't told; tell them yourself.", button: "Cancel purchase order", danger: true },
  delete: { title: "Delete", text: () => "This can't be undone.", button: "Delete purchase order", danger: true },
};

/** One status step on a purchase order, asked first. */
const StepDialog = observer(({ po, step, onClose, onDone }: { po: PurchaseOrders; step: Step; onClose: () => void; onDone?: (s: Step) => void }) => {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    setError(null);
    const out =
      step === "order" ? await po.order_purchase_order() : step === "close" ? await po.close_purchase_order() : step === "cancel" ? await po.cancel_purchase_order() : await po.delete_purchase_order();
    setBusy(false);
    if (!out.ok) return setError(out.error.message);
    onClose();
    onDone?.(step);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`${STEP[step].title} ${poNumber(po.number)}?`}>
        <p className="text-[13px]">{STEP[step].text(poNumber(po.number))}</p>
        {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Back
          </Button>
          <Button variant={STEP[step].danger ? "danger" : "default"} disabled={busy} onClick={() => void run()}>
            {STEP[step].button}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
});

const Receive = observer(({ po, onClose }: { po: PurchaseOrders; onClose: () => void }) => {
  const db = useDb();
  const lines = useCollection(db.purchase_order_lines.where({ purchase_order: po.id }).sort("position", "asc"));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Receive ${poNumber(po.number)}`} className="max-w-xl">
        {lines.loadState === "loading" ? (
          <Loading />
        ) : (
          <ReceiveForm
            lines={lines.items.map(poLineRow)}
            location={po["location.name"]}
            onCancel={onClose}
            onSubmit={async (v) => {
              const out = await po.receive_purchase_order(v);
              if (!out.ok) return out.error.message;
              onClose();
              return null;
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
});

/** The stock movements a purchase order's receiving wrote, loaded as the page scrolls. */
const Receipts = observer(({ po }: { po: string }) => {
  const db = useDb();
  const list = useServerList(db.inventory_entries.where({ purchase_order: po }), { column: "occurred_at", direction: "desc" });
  return (
    <DataTable list={list} noun="receipts">
      <InventoryHistoryTable showPart rows={list.rows.map(entryRow)} loading={!list.settled} error={list.error} emptyText="Nothing received yet." />
    </DataTable>
  );
});

export const PurchaseOrderPage = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const rec = useRecord(useMemo(() => db.purchase_orders.ref(id), [db, id]));
  const lines = useCollection(db.purchase_order_lines.where({ purchase_order: id }).sort("position", "asc"));
  const [step, setStep] = useState<Step | null>(null);
  const [receiving, setReceiving] = useState(false);
  const po = rec.value;
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This purchase order can't be opened"} />;
  if (rec.status === "missing") return <ErrorNote message="This purchase order doesn't exist (any more)." />;
  if (!po) return <Loading label="Loading purchase order…" />;
  const status = (po.status ?? "draft") as PoStatus;
  const n = poNumber(po.number);
  const office = canManage(user);
  const open = status === "ordered" || status === "partial";
  const pct = (type: string | null, v: number | null) => (type === "fixed" ? undefined : `${v ?? 0}%`);
  return (
    <div className="p-4 md:p-6 print:p-0">
      <Link to="/purchase-orders" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground print:hidden">
        <ArrowLeft className="size-3.5" /> Purchase Orders
      </Link>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="hidden text-xs text-muted-foreground print:block">Fleeto · purchase order</p>
          <h1 className="flex items-center gap-2 text-xl font-semibold">
            {n} <PoStatusChip status={status} />
          </h1>
          <div className="text-muted-foreground">
            {po["vendor.name"] ?? "No vendor"} → {po["location.name"] ?? "no location"}
          </div>
        </div>
        {/* Fleetio's record header: "…" More Actions · Edit · the primary step */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <ActionMenu
            items={[
              open && office && { label: "Close", icon: CheckCircle2, onSelect: () => setStep("close") },
              (status === "draft" || status === "ordered") && office && { label: "Cancel", icon: Ban, onSelect: () => setStep("cancel") },
              { label: "Print", icon: Printer, onSelect: () => window.print() },
              (status === "draft" || status === "cancelled") && office && { label: "Delete", icon: Trash2, danger: true, separator: true, onSelect: () => setStep("delete") },
            ]}
          />
          {status === "draft" && office && (
            <>
              <Button size="sm" variant="outline" onClick={() => navigate(`${poPath(id)}/edit`)}>
                <Pencil /> Edit
              </Button>
              <Button size="sm" onClick={() => setStep("order")}>
                <Send /> Mark as ordered
              </Button>
            </>
          )}
          {open && canService(user) && (
            <Button size="sm" onClick={() => setReceiving(true)}>
              <PackageCheck /> Receive
            </Button>
          )}
        </div>
      </div>
      {step && <StepDialog po={po} step={step} onClose={() => setStep(null)} onDone={(s) => s === "delete" && navigate("/purchase-orders")} />}
      {receiving && <Receive po={po} onClose={() => setReceiving(false)} />}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] print:block">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Parts</CardTitle>
            </CardHeader>
            <PoLinesTable
              rows={lines.items.map(poLineRow)}
              loading={lines.loadState === "loading"}
              error={lines.error}
              partLink={(r) =>
                r.partId ? (
                  <Link className="text-brand hover:underline" to={`/parts/${encodeURIComponent(r.partId)}`}>
                    {r.partNumber}
                  </Link>
                ) : (
                  r.partNumber
                )
              }
            />
          </Card>
          <Card className="print:hidden">
            <CardHeader>
              <CardTitle>Receipts</CardTitle>
            </CardHeader>
            <Receipts po={id} />
          </Card>
          <div className="print:hidden">
            <AttachmentsPanel subject="purchase_order" id={id} />
          </div>
        </div>
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="py-2 text-[13px]">
              <dl>
                <Field label="Status">
                  <PoStatusChip status={status} />
                </Field>
                <Field label="Vendor">
                  {po.vendor.id ? (
                    <Link className="text-brand hover:underline print:text-foreground" to={`/vendors/${encodeURIComponent(po.vendor.id)}`}>
                      {po["vendor.name"]}
                    </Link>
                  ) : null}
                </Field>
                <Field label="Ship to">{po["location.name"]}</Field>
                <Field label="Vendor reference">{po.reference}</Field>
                <Field label="Expected">{po.expected_at ? date(po.expected_at) : null}</Field>
                <Field label="Created">
                  {dateTime(po.created_at)}
                  {po.created_by_name ? ` by ${po.created_by_name}` : ""}
                </Field>
                <Field label="Ordered">{po.ordered_at ? dateTime(po.ordered_at) : null}</Field>
                <Field label="Received">{po.received_at ? dateTime(po.received_at) : null}</Field>
                <Field label="Closed">{po.closed_at ? dateTime(po.closed_at) : null}</Field>
                <Field label="Description">{po.description ? <span className="whitespace-pre-wrap">{po.description}</span> : null}</Field>
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Cost summary</CardTitle>
            </CardHeader>
            <CardContent className="py-3">
              <PoCostSummary
                c={{
                  subtotal: po.subtotal,
                  discount: po.discount_amount,
                  tax: po.tax_amount,
                  shipping: po.shipping,
                  total: po.total,
                  discountLabel: pct(po.discount_type, po.discount_value),
                  taxLabel: pct(po.tax_type, po.tax_value),
                }}
              />
            </CardContent>
          </Card>
          <div className="hidden pt-12 text-[13px] print:grid print:grid-cols-2 print:gap-12">
            <div className="border-t border-black pt-1">Ordered by</div>
            <div className="border-t border-black pt-1">Received by</div>
          </div>
        </div>
      </div>
    </div>
  );
});

// ---------- new / edit ----------

/** Parts for pickers: number, description, unit cost and the stock per location. */
export function usePartPicks(): PartPick[] {
  const db = useDb();
  const parts = useCollection(db.parts.where({ is_archived: false }).sort("number", "asc")).items;
  const stocks = useCollection(db.part_stocks.where({ active: true })).items;
  return parts.map((p) => {
    const here = stocks.filter((s) => s.part.id === p.id);
    return {
      value: p.id,
      label: p.description ?? p.number ?? p.id,
      number: p.number ?? p.id,
      unit: p.unit,
      unitCost: p.unit_cost,
      stockHint: here.length === 0 ? "not stocked" : here.map((s) => `${qty(s.available ?? 0, p.unit)} at ${s["location.name"] ?? "?"}`).join(", "),
      mfr: p.manufacturer_part_number,
    };
  });
}

/** Active stock rows, for the work order's location picker. */
export function useStockPicks(): StockPick[] {
  const db = useDb();
  const stocks = useCollection(db.part_stocks.where({ active: true }).sort("location.name", "asc")).items;
  return stocks.map((s) => ({ value: s.id, part: s.part.id ?? "", location: s["location.name"] ?? "?", available: s.available, onHand: s.on_hand, unit: s["part.unit"] }));
}

const PoEditor = observer(({ id, initial }: { id?: string; initial: PoValues }) => {
  const db = useDb();
  const navigate = useNavigate();
  const vendors = useCollection(db.vendors.where({ is_parts: true, is_archived: false }).sort("name", "asc")).items;
  const locations = usePartLocations();
  const parts = usePartPicks();
  return (
    <PoForm
      initial={initial}
      vendors={vendors.map((v) => ({ value: v.id, label: [v.name, v.city].filter(Boolean).join(", ") }))}
      locations={locations}
      parts={parts}
      onCancel={() => navigate(id ? poPath(id) : "/purchase-orders")}
      onSubmit={async (v) => {
        const out = await db.run.save_purchase_order.start({ ...poArgs(v), id }).done;
        if (!out.ok) return out.error?.message ?? "The purchase order could not be saved";
        const saved = fullId("purchase_order", (out.value as { purchase_order?: string } | null)?.purchase_order ?? id);
        navigate(saved ? poPath(saved) : "/purchase-orders");
        return null;
      }}
    />
  );
});

const EditPo = observer(({ id }: { id: string }) => {
  const db = useDb();
  const rec = useRecord(useMemo(() => db.purchase_orders.ref(id), [db, id]));
  const lines = useCollection(db.purchase_order_lines.where({ purchase_order: id }).sort("position", "asc"));
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This purchase order can't be opened"} />;
  const po = rec.value;
  if (!po || lines.loadState === "loading") return <Loading label="Loading purchase order…" />;
  if (po.status !== "draft") return <ErrorNote message={`${poNumber(po.number)} is ${PO_STATUS[(po.status ?? "draft") as PoStatus]?.label.toLowerCase()}; only drafts can be changed.`} />;
  const str = (n: number | null | undefined) => (n == null ? "" : String(n));
  const initial: PoValues = {
    vendor: po.vendor.id ?? "",
    location: po.location.id ?? "",
    expected_at: po.expected_at ? po.expected_at.slice(0, 10) : "",
    reference: po.reference ?? "",
    description: po.description ?? "",
    discount_type: po.discount_type === "fixed" ? "fixed" : "percent",
    discount_value: str(po.discount_value ?? 0),
    tax_type: po.tax_type === "fixed" ? "fixed" : "percent",
    tax_value: str(po.tax_value ?? 0),
    shipping: str(po.shipping ?? 0),
    lines: lines.items.map((l) => ({ part: l.part.id ?? "", quantity: str(l.quantity), unit_cost: str(l.unit_cost) })),
  };
  return (
    <div>
      <PageHeader title={`Edit ${poNumber(po.number)}`}>
        <SaveButtons back={poPath(id)} />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <PoEditor id={id} initial={initial} />
      </div>
    </div>
  );
});

const NewPo = observer(({ part }: { part: string | null }) => {
  const db = useDb();
  const rec = useRecord(useMemo(() => db.parts.ref(part ?? "none"), [db, part]));
  const start = emptyPo();
  if (part) {
    if (rec.status === "loading" || (rec.status !== "missing" && rec.status !== "error" && !rec.value)) return <Loading />;
    if (rec.value) start.lines = [{ part: rec.value.id, quantity: "1", unit_cost: rec.value.unit_cost == null ? "" : String(rec.value.unit_cost) }];
  }
  return <PoEditor initial={start} />;
});

// Fleetio's form header: Cancel · Save at the top right (the copy under the form stays).
function SaveButtons({ back }: { back: string }) {
  return (
    <>
      <Button size="sm" variant="outline" asChild>
        <Link to={back}>Cancel</Link>
      </Button>
      <Button size="sm" type="submit" form={PO_FORM}>
        Save Purchase Order
      </Button>
    </>
  );
}

export function PurchaseOrderEdit() {
  const { id } = useParams();
  const [params] = useSearchParams();
  if (id) return <EditPo id={id} />;
  return (
    <div>
      <PageHeader title="New Purchase Order">
        <SaveButtons back="/purchase-orders" />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <NewPo part={params.get("part")} />
      </div>
    </div>
  );
}
