// Parts (chunk 10): the list (All, a tab per active location, Low stock with "Create purchase
// order", Archived), a part's page (details, stock per location with Adjust / Transfer, inventory
// history, work orders, purchase orders, files), the new / edit form, part locations and the
// category / manufacturer lists. Drivers read none of it (the role rule); the server checks every write.
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { DataTable, useServerList } from "@/components/DataTable";
import { Archive, ArchiveRestore, ArrowLeft, Eye, Pencil, Plus, Search, ShoppingCart } from "lucide-react";
import { canManage, canService, useUser } from "@/auth";
import { entryRow, partRow, partUseRow, poRow, stockRow, useDb } from "@/data";
import { fullId } from "@/lib/fuel";
import { eur, qty, unitPrice, UNIT_LABELS } from "@/lib/parts";
import type { PartStocks, Parts } from "@/vantage.gen";
import { ActionMenu, RowMenuCell } from "@/components/ui/menu";
import { Empty, ErrorNote, Loading, PageHeader, QuickFilter } from "@/components/fleet";
import {
  AdjustForm,
  PART_FORM,
  InventoryHistoryTable,
  LocationStockTable,
  LowStockTable,
  PartForm,
  PartMark,
  PartTable,
  PartUseTable,
  StockTable,
  emptyPart,
  partArgs,
  type PartValues,
  type StockRow,
} from "@/components/Parts";
import { PoTable } from "@/components/PurchaseOrders";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TransferForm } from "@/components/Parts";

const partPath = (id: string) => `/parts/${encodeURIComponent(id)}`;

/** Active part locations, as options. */
export function usePartLocations(includeArchived = false) {
  const db = useDb();
  const items = useCollection(includeArchived ? db.part_locations.all : db.part_locations.where({ is_archived: false })).items;
  return items.map((l) => ({ value: l.id, label: l.name ?? l.id }));
}

/** A dialog to pick the vendor, then save_purchase_order with the low-stock rows. */
const CreatePoDialog = observer(({ rows, onClose }: { rows: StockRow[]; onClose: () => void }) => {
  const db = useDb();
  const navigate = useNavigate();
  const vendors = useCollection(db.vendors.where({ is_parts: true, is_archived: false }).sort("name", "asc")).items;
  const [vendor, setVendor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const location = rows[0]?.location ?? "";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Create purchase order">
        <form
          className="grid gap-3 text-[13px]"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!vendor) return setError("Pick a parts vendor");
            setBusy(true);
            setError(null);
            const out = await db.run.save_purchase_order
              .start({
                vendor,
                location: rows[0]?.locationId ?? "",
                lines: rows.map((r) => ({ part: r.partId, quantity: r.suggested && r.suggested > 0 ? r.suggested : 1, unit_cost: r.unitCost ?? undefined })),
              })
              .done;
            setBusy(false);
            if (!out.ok) return setError(out.error?.message ?? "The purchase order could not be created");
            const id = fullId("purchase_order", (out.value as { purchase_order?: string } | null)?.purchase_order);
            navigate(id ? `/purchase-orders/${encodeURIComponent(id)}` : "/purchase-orders");
          }}
        >
          <p className="text-muted-foreground">
            A draft for {rows.length} part{rows.length === 1 ? "" : "s"} shipped to {location}, each at its suggested quantity. Change it on the next page before you order.
          </p>
          <ul className="list-inside list-disc text-xs">
            {rows.map((r) => (
              <li key={r.id}>
                {r.partNumber}: {qty(r.suggested && r.suggested > 0 ? r.suggested : 1, r.unit)}
              </li>
            ))}
          </ul>
          <div className="grid gap-1">
            <Label htmlFor="cpo-vendor">Vendor</Label>
            <select id="cpo-vendor" value={vendor} onChange={(e) => setVendor(e.target.value)} className="h-9 rounded-md border border-border bg-card px-2">
              <option value="">Pick a parts vendor</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {[v.name, v.city].filter(Boolean).join(", ")}
                </option>
              ))}
            </select>
          </div>
          {error && (
            <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              Create draft
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
});

const LowStockTab = observer(() => {
  const db = useDb();
  const navigate = useNavigate();
  const user = useUser();
  const list = useServerList(db.part_stocks.where({ needs_reorder: true, active: true }), { column: "part.number", direction: "asc" });
  const rows = list.rows.map(stockRow);
  // The ticked rows are kept whole: a ticked row may have scrolled out of the rendered window.
  const [ticked, setTicked] = useState<Record<string, (typeof rows)[number]>>({});
  const checked = Object.keys(ticked);
  const [creating, setCreating] = useState(false);
  const picked = Object.values(ticked);
  return (
    <>
      {canManage(user) && (
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2 text-xs text-muted-foreground">
          <span>{picked.length === 0 ? "Tick the parts of one location to order them." : `${picked.length} selected at ${picked[0]!.location}`}</span>
          <Button size="sm" disabled={picked.length === 0} onClick={() => setCreating(true)}>
            <ShoppingCart /> Create purchase order
          </Button>
        </div>
      )}
      <DataTable list={list} noun="stock rows to reorder" onOpen={(s) => s.part.id && navigate(partPath(s.part.id))}>
        <LowStockTable
          rows={rows}
          loading={!list.settled}
          error={list.error}
          checked={checked}
          onToggle={
            canManage(user)
              ? (r) =>
                  setTicked((c) => {
                    const { [r.id]: had, ...rest } = c;
                    return had ? rest : { ...c, [r.id]: r };
                  })
              : undefined
          }
          onOpen={(r) => r.partId && navigate(partPath(r.partId))}
        />
      </DataTable>
      {creating && <CreatePoDialog rows={picked} onClose={() => setCreating(false)} />}
    </>
  );
});

const LocationTab = observer(({ location }: { location: string }) => {
  const db = useDb();
  const navigate = useNavigate();
  const list = useServerList(db.part_stocks.where({ location, active: true }), { column: "part.number", direction: "asc" });
  return (
    <DataTable list={list} noun="parts here" onOpen={(s) => s.part.id && navigate(partPath(s.part.id))}>
      <LocationStockTable rows={list.rows.map(stockRow)} loading={!list.settled} error={list.error} onOpen={(r) => r.partId && navigate(partPath(r.partId))} />
    </DataTable>
  );
});

export const PartList = observer(() => {
  const db = useDb();
  const navigate = useNavigate();
  const user = useUser();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "all";
  const category = params.get("category") ?? "";
  const manufacturer = params.get("manufacturer") ?? "";
  const [q, setQ] = useState("");
  const searchBox = useRef<HTMLInputElement>(null);
  const [archiving, setArchiving] = useState<Parts | null>(null);
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  const locations = usePartLocations();
  const categories = useCollection(db.part_categories.all).items;
  const manufacturers = useCollection(db.part_manufacturers.all).items;
  const partsTab = tab === "all" || tab === "archived";
  const where: Record<string, unknown> = { is_archived: tab === "archived" };
  if (category) where.category = category;
  if (manufacturer) where.manufacturer = manufacturer;
  const term = q.trim().toLowerCase();
  if (term) where.search_text = { like: term };
  // On a location or Low stock tab the parts window asks for no rows.
  const list = useServerList(db.parts.where(where), { column: "number", direction: "asc" }, partsTab ? undefined : 0);
  const rows = list.rows.map(partRow);

  return (
    <div>
      <PageHeader title="Parts">
        {canService(user) && (
          <Button size="sm" onClick={() => navigate("/parts/new")}>
            <Plus /> Add Part
          </Button>
        )}
      </PageHeader>
      <div className="px-4 md:px-6">
        <Tabs value={tab} onValueChange={(v) => set("tab", v === "all" ? "" : v)}>
          <TabsList className="overflow-x-auto overflow-y-hidden">
            <TabsTrigger value="all">All</TabsTrigger>
            {locations.map((l) => (
              <TabsTrigger key={l.value} value={`loc:${l.value}`}>
                {l.label}
              </TabsTrigger>
            ))}
            <TabsTrigger value="low">Low stock</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
          </TabsList>
        </Tabs>
        {partsTab && (
          <div className="flex flex-wrap items-center gap-2 py-3">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={searchBox}
                type="search"
                aria-label="Search part number, description or manufacturer number"
                placeholder="Search number, description  ( / )"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="h-8 w-full rounded-md border border-border bg-card pr-2 pl-8 text-[13px]"
              />
            </div>
            <QuickFilter label="Category" value={category} onChange={(v) => set("category", v)} options={categories.map((c) => ({ value: c.id, label: c.name ?? c.id }))} />
            <QuickFilter label="Manufacturer" value={manufacturer} onChange={(v) => set("manufacturer", v)} options={manufacturers.map((m) => ({ value: m.id, label: m.name ?? m.id }))} />
          </div>
        )}
        {!partsTab && <div className="h-3" />}
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        {partsTab ? (
          <DataTable list={list} noun="parts" search={searchBox} onOpen={(p) => navigate(partPath(p.id))}>
            <PartTable
              rows={rows}
              loading={!list.settled}
              error={list.error}
              onOpen={(r) => navigate(partPath(r.id))}
              menu={(r) => {
                const p = list.rows.find((x) => x.id === r.id);
                return [
                  { label: "View", icon: Eye, to: partPath(r.id) },
                  canService(user) && !r.archived && { label: "Edit", icon: Pencil, to: `${partPath(r.id)}/edit` },
                  canService(user) && p && { label: r.archived ? "Restore" : "Archive", icon: r.archived ? ArchiveRestore : Archive, separator: true, onSelect: () => setArchiving(p) },
                ];
              }}
              emptyText={tab === "archived" ? "No archived parts." : term || category || manufacturer ? "No parts match these filters." : "No parts yet."}
            />
          </DataTable>
        ) : tab === "low" ? (
          <LowStockTab />
        ) : (
          <LocationTab key={tab} location={tab.slice(4)} />
        )}
      </div>
      {archiving && <ArchivePartDialog p={archiving} onClose={() => setArchiving(null)} />}
    </div>
  );
});

// ---------- the part page ----------

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 border-b border-border py-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children ?? "—"}</dd>
    </div>
  );
}

const Locations = observer(({ part }: { part: string }) => {
  const db = useDb();
  const user = useUser();
  const coll = useCollection(db.part_stocks.where({ part }).sort("location.name", "asc"));
  const reasons = useCollection(db.inventory_reasons.all).items;
  const locations = usePartLocations();
  const [adjust, setAdjust] = useState<PartStocks | null>(null);
  const [transfer, setTransfer] = useState<PartStocks | null>(null);
  const rows = coll.items.map(stockRow);
  const byId = (id: string) => coll.items.find((s) => s.id === id) ?? null;
  const may = canService(user);
  return (
    <>
      <StockTable
        rows={rows}
        loading={coll.loadState === "loading"}
        error={coll.error}
        onAdjust={may ? (r) => setAdjust(byId(r.id)) : undefined}
        onTransfer={may ? (r) => setTransfer(byId(r.id)) : undefined}
      />
      <Dialog open={!!adjust} onOpenChange={(o) => !o && setAdjust(null)}>
        <DialogContent title="Adjust stock">
          {adjust && (
            <AdjustForm
              stock={stockRow(adjust)}
              reasons={reasons.map((r) => ({ value: r.id, label: r.name ?? r.id }))}
              onCancel={() => setAdjust(null)}
              onSubmit={async (v) => {
                const out = await adjust.adjust_stock(v);
                if (!out.ok) return out.error.message;
                setAdjust(null);
                return null;
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={!!transfer} onOpenChange={(o) => !o && setTransfer(null)}>
        <DialogContent title="Transfer stock">
          {transfer && (
            <TransferForm
              stock={stockRow(transfer)}
              targets={locations
                .filter((l) => l.value !== transfer.location.id)
                .map((l) => ({ ...l, onHand: rows.find((r) => r.locationId === l.value)?.onHand ?? 0 }))}
              onCancel={() => setTransfer(null)}
              onSubmit={async (v) => {
                const out = await transfer.transfer_stock(v);
                if (!out.ok) return out.error.message;
                setTransfer(null);
                return null;
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
});

const History = observer(({ part }: { part: string }) => {
  const db = useDb();
  const list = useServerList(db.inventory_entries.where({ part }), { column: "occurred_at", direction: "desc" });
  return (
    <DataTable list={list} noun="stock movements">
      <InventoryHistoryTable rows={list.rows.map(entryRow)} loading={!list.settled} error={list.error} />
    </DataTable>
  );
});

const PartWorkOrders = observer(({ part }: { part: string }) => {
  const db = useDb();
  const list = useServerList(db.work_order_items.where({ part, kind: "part" }), { column: "created_at", direction: "desc" });
  return (
    <DataTable list={list} noun="work order lines">
      <PartUseTable rows={list.rows.map(partUseRow)} loading={!list.settled} error={list.error} />
    </DataTable>
  );
});

const PartPurchaseOrders = observer(({ part }: { part: string }) => {
  const db = useDb();
  const navigate = useNavigate();
  const key = part.includes(":") ? part.split(":")[1]! : part;
  const list = useServerList(db.purchase_orders.where({ part_ids: { like: key } }), { column: "number", direction: "desc" });
  return (
    <DataTable list={list} noun="purchase orders">
      <PoTable
        rows={list.rows.map(poRow)}
        loading={!list.settled}
        error={list.error}
        onOpen={(r) => navigate(`/purchase-orders/${encodeURIComponent(r.id)}`)}
        emptyText="This part is on no purchase orders."
      />
    </DataTable>
  );
});

/** Archive or restore a part, asked first. */
const ArchivePartDialog = observer(({ p, onClose }: { p: Parts; onClose: () => void }) => {
  const archived = p.is_archived === true;
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={archived ? `Restore ${p.number ?? "part"}?` : `Archive ${p.number ?? "part"}?`}>
        <p className="text-[13px]">{archived ? "It shows in pickers again." : "It stays on old work orders."}</p>
        {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Keep as it is
          </Button>
          <Button
            variant={archived ? "default" : "danger"}
            onClick={async () => {
              const out = archived ? await p.restore_part() : await p.archive_part();
              if (!out.ok) return setError(out.error.message);
              onClose();
            }}
          >
            {archived ? "Restore part" : "Archive part"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
});

export const PartPage = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const rec = useRecord(useMemo(() => db.parts.ref(id), [db, id]));
  const [confirm, setConfirm] = useState(false);
  const p = rec.value;
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This part can't be opened"} />;
  if (rec.status === "missing") return <ErrorNote message="This part doesn't exist (any more)." />;
  if (!p) return <Loading label="Loading part…" />;
  const archived = p.is_archived === true;
  return (
    <div className="p-4 md:p-6">
      <Link to="/parts" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Parts
      </Link>
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center">
        <PartMark number={p.number} photo={p.photo} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold">
            {p.number}
            {archived && <Badge>Archived</Badge>}
            {(p.low_count ?? 0) > 0 && <Badge tone="warning">Low stock</Badge>}
          </h1>
          <div className="text-muted-foreground">{p.description ?? "No description"}</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
            <span>{p["category.name"] ?? <span className="text-muted-foreground">No category</span>}</span>
            <span>{p["manufacturer.name"] ?? <span className="text-muted-foreground">No manufacturer</span>}</span>
            {p.manufacturer_part_number && <span className="font-mono text-xs">Mfr. # {p.manufacturer_part_number}</span>}
            {p.upc && <span className="font-mono text-xs">UPC {p.upc}</span>}
            <span className="font-medium">{unitPrice(p.unit_cost, p.unit)}</span>
          </div>
        </div>
        {/* Fleetio: "…" (Archive, View Record History) · Edit; Order is ours (no Fleetio counterpart on the trial) */}
        {canService(user) && (
          <div className="flex flex-wrap items-center gap-2">
            <ActionMenu items={[{ label: archived ? "Restore" : "Archive", icon: archived ? ArchiveRestore : Archive, onSelect: () => setConfirm(true) }]} />
            {!archived && (
              <Button size="sm" variant="outline" onClick={() => navigate(`${partPath(id)}/edit`)}>
                <Pencil /> Edit
              </Button>
            )}
            {canManage(user) && !archived && (
              <Button size="sm" variant="outline" asChild>
                <Link to={`/purchase-orders/new?part=${encodeURIComponent(id)}`}>
                  <ShoppingCart /> Order
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>
      {confirm && <ArchivePartDialog p={p} onClose={() => setConfirm(false)} />}
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Locations</CardTitle>
          {canService(user) && !archived && (
            <Button size="sm" variant="ghost" onClick={() => navigate(`${partPath(id)}/edit`)}>
              Manage locations
            </Button>
          )}
        </CardHeader>
        <Locations part={id} />
      </Card>
      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="py-2 text-[13px]">
            <dl className="grid gap-x-8 md:grid-cols-2">
              <Field label="Part number">{p.number}</Field>
              <Field label="Description">{p.description}</Field>
              <Field label="Category">{p["category.name"]}</Field>
              <Field label="Manufacturer">{p["manufacturer.name"]}</Field>
              <Field label="Manufacturer part #">{p.manufacturer_part_number}</Field>
              <Field label="UPC">{p.upc}</Field>
              <Field label="Unit">{p.unit ? UNIT_LABELS[p.unit] : null}</Field>
              <Field label="Unit cost">{unitPrice(p.unit_cost, p.unit)}</Field>
              <Field label="On hand">{qty(p.on_hand, p.unit)}</Field>
              <Field label="Inventory value">{eur(p.inventory_value)}</Field>
              <Field label="Notes">{p.notes ? <span className="whitespace-pre-wrap">{p.notes}</span> : null}</Field>
            </dl>
            {p.source === "fleetio" && <p className="mt-2 text-xs text-muted-foreground">Imported from Fleetio (no. {p.fleetio_id}).</p>}
          </CardContent>
        </Card>
        <div className="min-w-0">
      <Tabs defaultValue="history">
        <TabsList>
          <TabsTrigger value="history">Inventory History</TabsTrigger>
          <TabsTrigger value="work_orders">Work Orders</TabsTrigger>
          <TabsTrigger value="purchase_orders">Purchase Orders</TabsTrigger>
          <TabsTrigger value="files">Photos & documents</TabsTrigger>
        </TabsList>
        <TabsContent value="history" className="pt-4">
          <Card>
            <History part={id} />
          </Card>
        </TabsContent>
        <TabsContent value="work_orders" className="pt-4">
          <Card>
            <PartWorkOrders part={id} />
          </Card>
        </TabsContent>
        <TabsContent value="purchase_orders" className="pt-4">
          <Card>
            <PartPurchaseOrders part={id} />
          </Card>
        </TabsContent>
        <TabsContent value="files" className="pt-4">
          <Card>
            <AttachmentsPanel subject="part" id={id} bare />
          </Card>
        </TabsContent>
      </Tabs>
        </div>
      </div>
    </div>
  );
});

// ---------- new / edit ----------

const PartEditor = observer(({ id, initial }: { id?: string; initial: PartValues }) => {
  const db = useDb();
  const navigate = useNavigate();
  const categories = useCollection(db.part_categories.all).items;
  const manufacturers = useCollection(db.part_manufacturers.all).items;
  const locations = usePartLocations();
  return (
    <PartForm
      initial={initial}
      editing={!!id}
      categories={categories.map((c) => ({ value: c.id, label: c.name ?? c.id }))}
      manufacturers={manufacturers.map((m) => ({ value: m.id, label: m.name ?? m.id }))}
      locations={locations}
      onCreateManufacturer={async (name) => {
        const out = await db.run.add_part_manufacturer.start({ name }).done;
        if (!out.ok) return out.error?.message ?? "The manufacturer could not be added";
        return { id: fullId("part_manufacturer", (out.value as { id?: string } | null)?.id) };
      }}
      onCancel={() => navigate(id ? partPath(id) : "/parts")}
      onSubmit={async (v) => {
        const out = await db.run.save_part.start({ ...partArgs(v), id }).done;
        if (!out.ok) return out.error?.message ?? "The part could not be saved";
        const saved = fullId("part", (out.value as { part?: string } | null)?.part ?? id);
        navigate(saved ? partPath(saved) : "/parts");
        return null;
      }}
    />
  );
});

const EditPart = observer(({ id }: { id: string }) => {
  const db = useDb();
  const rec = useRecord(useMemo(() => db.parts.ref(id), [db, id]));
  const stocks = useCollection(db.part_stocks.where({ part: id }));
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This part can't be opened"} />;
  const p = rec.value;
  if (!p || stocks.loadState === "loading") return <Loading label="Loading part…" />;
  const str = (n: number | null | undefined) => (n == null ? "" : String(n));
  const initial: PartValues = {
    number: p.number ?? "",
    description: p.description ?? "",
    category: p.category.id ?? "",
    manufacturer: p.manufacturer.id ?? "",
    manufacturer_part_number: p.manufacturer_part_number ?? "",
    upc: p.upc ?? "",
    unit: p.unit ?? "each",
    unit_cost: str(p.unit_cost),
    notes: p.notes ?? "",
    locations: stocks.items.map((s) => ({
      location: s.location.id ?? "",
      aisle: s.aisle ?? "",
      row: s.row ?? "",
      bin: s.bin ?? "",
      reorder_point: str(s.reorder_point),
      max_quantity: str(s.max_quantity),
      active: s.active !== false,
    })),
  };
  return (
    <div>
      <PageHeader title={`Edit Part ${p.number ?? ""}`}>
        <SaveButtons back={partPath(id)} />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <PartEditor id={id} initial={initial} />
      </div>
    </div>
  );
});

// Fleetio's form header: Cancel · Save Part at the top right (the copy under the form stays).
function SaveButtons({ back }: { back: string }) {
  return (
    <>
      <Button size="sm" variant="outline" asChild>
        <Link to={back}>Cancel</Link>
      </Button>
      <Button size="sm" type="submit" form={PART_FORM}>
        Save Part
      </Button>
    </>
  );
}

export function PartEdit() {
  const { id } = useParams();
  if (id) return <EditPart id={id} />;
  return (
    <div>
      <PageHeader title="New Part">
        <SaveButtons back="/parts" />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <PartEditor initial={emptyPart()} />
      </div>
    </div>
  );
}

// ---------- part locations ----------

function LocationDialog({
  initial,
  onSave,
  onClose,
}: {
  initial: { id?: string; name: string; description: string };
  onSave: (v: { id?: string; name: string; description: string }) => Promise<string | null>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial.name);
  const [desc, setDesc] = useState(initial.description);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={initial.id ? "Edit part location" : "Add part location"}>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return setError("Enter a name");
            const problem = await onSave({ id: initial.id, name: name.trim(), description: desc.trim() });
            if (problem) setError(problem);
            else onClose();
          }}
        >
          <div className="grid gap-1">
            <Label htmlFor="pl-name">Name *</Label>
            <Input id="pl-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="pl-desc">Description</Label>
            <textarea id="pl-desc" rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} className="rounded-md border border-border bg-card p-2 text-[13px]" />
          </div>
          {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Save Part Location</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export const PartLocationList = observer(() => {
  const db = useDb();
  const user = useUser();
  const [archived, setArchived] = useState(false);
  const coll = useCollection(db.part_locations.where({ is_archived: archived }).sort("name", "asc"));
  const [editing, setEditing] = useState<{ id?: string; name: string; description: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const save = async (v: { id?: string; name?: string; description?: string; archived?: boolean }) => {
    const out = await db.run.save_part_location.start(v).done;
    return out.ok ? null : (out.error?.message ?? "The location could not be saved");
  };
  const may = canManage(user);
  let body;
  if (coll.error) body = <ErrorNote message={coll.error} />;
  else if (coll.loadState === "loading" && coll.items.length === 0) body = <Loading />;
  else if (coll.items.length === 0) body = <Empty>{archived ? "No archived locations." : "No part locations yet."}</Empty>;
  else
    body = (
      <Table>
        <THead>
          <TR>
            <TH>Name</TH>
            <TH>Description</TH>
            <TH className="text-right">Parts</TH>
            {may && (
              <TH className="w-10">
                <span className="sr-only">Actions</span>
              </TH>
            )}
          </TR>
        </THead>
        <TBody>
          {coll.items.map((l) => (
            <TR key={l.id}>
              <TD className="font-medium">
                <Link className="text-brand hover:underline" to={`/parts?tab=${encodeURIComponent(`loc:${l.id}`)}`}>
                  {l.name}
                </Link>
              </TD>
              <TD className="text-muted-foreground">{l.description ?? ""}</TD>
              <TD className="text-right tabular-nums">{l.part_count ?? 0}</TD>
              {/* Fleetio: Edit, Archive, Delete (Delete comes with part 2: no delete action yet) */}
              {may && (
                <RowMenuCell
                  label={`Actions for ${l.name ?? "location"}`}
                  items={[
                    !archived && { label: "Edit", icon: Pencil, onSelect: () => setEditing({ id: l.id, name: l.name ?? "", description: l.description ?? "" }) },
                    {
                      label: archived ? "Restore" : "Archive",
                      icon: archived ? ArchiveRestore : Archive,
                      onSelect: async () => {
                        setError(null);
                        const problem = await save({ id: l.id, archived: !archived });
                        if (problem) setError(problem);
                      },
                    },
                  ]}
                />
              )}
            </TR>
          ))}
        </TBody>
      </Table>
    );
  return (
    <div className="pb-6">
      <PageHeader title="Part Locations">
        {may && (
          <Button size="sm" onClick={() => setEditing({ name: "", description: "" })}>
            <Plus /> Add Part Location
          </Button>
        )}
      </PageHeader>
      <div className="px-4 md:px-6">
        <Tabs value={archived ? "archived" : "active"} onValueChange={(v) => setArchived(v === "archived")}>
          <TabsList>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
          </TabsList>
        </Tabs>
        {error && <ErrorNote message={error} />}
      </div>
      <Card className="mt-3 rounded-none border-x-0 md:mx-6 md:rounded-lg md:border-x">{body}</Card>
      {editing && <LocationDialog initial={editing} onSave={(v) => save(v)} onClose={() => setEditing(null)} />}
    </div>
  );
});

// ---------- settings: categories and manufacturers (read-only lists) ----------

export const PartSettingsList = observer(({ kind }: { kind: "categories" | "manufacturers" }) => {
  const db = useDb();
  const cats = useCollection(db.part_categories.all);
  const mfrs = useCollection(db.part_manufacturers.all);
  const coll = kind === "categories" ? cats : mfrs;
  const rows = (kind === "categories" ? cats.items : mfrs.items).map((r) => ({
    id: r.id,
    name: r.name,
    description: "description" in r ? (r.description as string | null) : null,
    count: r.part_count,
    source: r.source,
  }));
  const filter = kind === "categories" ? "category" : "manufacturer";
  let body;
  if (coll.error) body = <ErrorNote message={coll.error} />;
  else if (coll.loadState === "loading" && rows.length === 0) body = <Loading />;
  else if (rows.length === 0) body = <Empty>Nothing here yet.</Empty>;
  else
    body = (
      <Table>
        <THead>
          <TR>
            <TH>Name</TH>
            {kind === "categories" && <TH>Description</TH>}
            <TH className="text-right">Parts</TH>
            <TH>Source</TH>
          </TR>
        </THead>
        <TBody>
          {rows.map((r) => (
            <TR key={r.id}>
              <TD className="font-medium">
                <Link className="text-brand hover:underline" to={`/parts?${filter}=${encodeURIComponent(r.id)}`}>
                  {r.name}
                </Link>
              </TD>
              {kind === "categories" && <TD className="text-muted-foreground">{r.description ?? ""}</TD>}
              <TD className="text-right tabular-nums">{r.count ?? 0}</TD>
              <TD className="text-muted-foreground">{r.source === "fleetio" ? "Imported" : "Fleeto"}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    );
  return (
    <div className="pb-6">
      <PageHeader title={kind === "categories" ? "Part Categories" : "Part Manufacturers"}>
        <span className="text-xs text-muted-foreground">{kind === "manufacturers" ? "New ones are added from the part form" : "Changed by an admin on the Fleeto desktop"}</span>
      </PageHeader>
      <Card className="rounded-none border-x-0 md:mx-6 md:rounded-lg md:border-x">{body}</Card>
    </div>
  );
});
