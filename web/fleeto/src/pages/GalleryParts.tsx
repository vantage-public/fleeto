// /gallery, chunks 10 / 11: parts, stock, inventory history, purchase orders and the
// attachments panel with sample data in every state (empty, loading, error, long text, many rows).
import { useState, type ReactNode } from "react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AdjustForm,
  InventoryHistoryTable,
  LocationStockTable,
  LowStockTable,
  PartForm,
  PartMark,
  PartTable,
  PartUseTable,
  StockTable,
  TransferForm,
  emptyPart,
  type EntryRow,
  type PartRow,
  type StockRow,
} from "@/components/Parts";
import { PoCostSummary, PoForm, PoLinesTable, PoStatusChip, PoTable, ReceiveForm, emptyPo, type PartPick, type PoLineRow, type PoRow } from "@/components/PurchaseOrders";
import { AttachmentsView, DocumentsTable, type FileRow, type UploadRow } from "@/components/Attachments";
import { PO_STATUSES } from "@/lib/parts";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h2>
      <div className="grid gap-3">{children}</div>
    </section>
  );
}

function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xs text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      {children}
    </Card>
  );
}

const ok = async () => null;
const refuse = (msg: string) => async () => msg;

const part = (i: number, over: Partial<PartRow> = {}): PartRow => ({
  id: `part:s${i}`,
  number: ["FLT-OIL-5W30", "FLT-FILTER-OIL", "BRK-PAD-F", "WIPER-600", "HOSE-12MM"][i % 5]!,
  description: ["Engine oil 5W-30", "Oil filter, spin-on", "Front brake pads (set)", "Wiper blade 600 mm", "Coolant hose 12 mm"][i % 5]!,
  category: ["Fluids", "Filters", "Brakes", "Body", "Cooling"][i % 5]!,
  manufacturer: ["Castrol", "Mann", "Brembo", null, "Gates"][i % 5]!,
  mfrNumber: ["M-5W30-1", "W712/75", "P85020", null, "GH-12"][i % 5]!,
  unit: ["litre", "each", "set", "each", "metre"][i % 5]!,
  unitCost: [8.98, 6.4, 54.0, 11.5, 3.2][i % 5]!,
  onHand: [12, 4, 1, 0, 25.5][i % 5]!,
  value: [107.76, 25.6, 54, 0, 81.6][i % 5]!,
  photo: null,
  archived: false,
  lowCount: i % 5 === 2 ? 1 : 0,
  ...over,
});
const parts = Array.from({ length: 5 }, (_, i) => part(i));
const manyParts = Array.from({ length: 60 }, (_, i) => part(i, { id: `part:m${i}`, number: `PART-${1000 + i}` }));

const stock = (i: number, over: Partial<StockRow> = {}): StockRow => ({
  id: `part_stock:s${i}`,
  partId: "part:s0",
  partNumber: "FLT-OIL-5W30",
  description: "Engine oil 5W-30",
  unit: "litre",
  unitCost: 8.98,
  locationId: `part_location:${i}`,
  location: ["Fleeto Main Shop", "Fleeto Van Stock", "Tallinn depot"][i % 3]!,
  place: ["A1 / 2 / 3", "", "B4 / 1 / 7"][i % 3]!,
  onHand: [12, 1.9, 0][i % 3]!,
  allocated: [2, 0, 0][i % 3]!,
  available: [10, 1.9, 0][i % 3]!,
  reorder: [5, 2, null][i % 3]!,
  max: [20, 6, null][i % 3]!,
  low: i % 3 === 1,
  suggested: [0, 4.1, 0][i % 3]!,
  active: i % 3 !== 2,
  ...over,
});
const stocks = [stock(0), stock(1), stock(2)];
const low = [stock(1), stock(4, { id: "part_stock:x", partNumber: "BRK-PAD-F", description: "Front brake pads (set)", unit: "set", onHand: 1, reorder: 2, max: 4, suggested: 3, locationId: "part_location:1", location: "Fleeto Van Stock" }), stock(0, { id: "part_stock:y", low: true, onHand: 3, suggested: 17 })];

const entries: EntryRow[] = [
  { id: "e1", at: "2026-12-15T10:12:00Z", location: "Fleeto Main Shop", kind: "count", reason: "Cycle count", quantity: -2, balance: 12, unit: "litre", woId: null, woNumber: null, poId: null, poNumber: null, transferWith: null, note: "Monthly count", by: "Tom Technician" },
  { id: "e2", at: "2026-12-14T15:40:00Z", location: "Fleeto Main Shop", kind: "work_order", reason: null, quantity: -4.5, balance: 14, unit: "litre", woId: "work_order:1", woNumber: 104, poId: null, poNumber: null, transferWith: null, note: null, by: "Mia Manager" },
  { id: "e3", at: "2026-12-12T09:00:00Z", location: "Fleeto Main Shop", kind: "purchase_order", reason: null, quantity: 10, balance: 18.5, unit: "litre", woId: null, woNumber: null, poId: "purchase_order:1", poNumber: 10001, transferWith: null, note: "Delivery note 4471", by: "Tom Technician" },
  { id: "e4", at: "2026-12-10T08:00:00Z", location: "Fleeto Van Stock", kind: "transfer", reason: null, quantity: 2, balance: 2, unit: "litre", woId: null, woNumber: null, poId: null, poNumber: null, transferWith: "Fleeto Main Shop", note: "For the road kit; a very long note that should be cut off in the table and shown in full on hover", by: null },
  { id: "e5", at: "2026-12-01T08:00:00Z", location: "Fleeto Main Shop", kind: "initial", reason: null, quantity: 8.5, balance: 8.5, unit: "litre", woId: null, woNumber: null, poId: null, poNumber: null, transferWith: null, note: null, by: null },
];

const pos: PoRow[] = PO_STATUSES.map((s, i) => ({
  id: `purchase_order:${i}`,
  number: 10001 + i,
  status: s,
  location: i % 2 ? "Fleeto Van Stock" : "Fleeto Main Shop",
  vendor: ["Riga Parts Supply", "Auto Baltic", "Brembo Store Tallinn with a very long vendor name"][i % 3]!,
  parts: i % 2 ? "FLT-OIL-5W30, FLT-FILTER-OIL, BRK-PAD-F" : "FLT-OIL-5W30",
  description: i === 2 ? "Monthly restock of the fluids shelf and the brake pads for the winter tyre change" : null,
  createdBy: i === 0 ? null : "Mia Manager",
  createdAt: "2026-12-1" + i + "T09:00:00Z",
  expected: i % 3 ? "2026-12-20" : null,
  total: 120.5 * (i + 1),
}));

const lines: PoLineRow[] = [
  { id: "l1", partId: "part:s0", partNumber: "FLT-OIL-5W30", description: "Engine oil 5W-30", unit: "litre", quantity: 10, received: 4, open: 6, unitCost: 8.98, amount: 89.8 },
  { id: "l2", partId: "part:s1", partNumber: "FLT-FILTER-OIL", description: "Oil filter, spin-on", unit: "each", quantity: 6, received: 6, open: 0, unitCost: 6.4, amount: 38.4 },
  { id: "l3", partId: "part:s2", partNumber: "BRK-PAD-F", description: "Front brake pads (set)", unit: "set", quantity: 2, received: 0, open: 2, unitCost: 54, amount: 108 },
];

const picks: PartPick[] = parts.map((p) => ({ value: p.id, label: p.description ?? "", number: p.number ?? "", unit: p.unit, unitCost: p.unitCost, stockHint: "12 L at Main Shop", mfr: p.mfrNumber }));

const files: FileRow[] = [
  { id: "attachment:a1", name: "front-left.jpg", description: "Dent after the yard incident", kind: "photo", contentType: "image/jpeg", size: 276954, hasThumb: true, by: "Dana Driver", at: "2026-12-15T08:10:00Z", isMain: true, canChange: true },
  { id: "attachment:a2", name: "dashboard-warning-light-with-a-very-long-file-name-from-a-phone-camera-20261215.jpg", description: null, kind: "photo", contentType: "image/jpeg", size: 48625, hasThumb: true, by: null, at: "2026-12-14T08:10:00Z", canChange: true },
  { id: "attachment:a3", name: "registration.pdf", description: "Registration certificate", kind: "document", contentType: "application/pdf", size: 125000, hasThumb: false, by: "Mia Manager", at: "2026-12-13T08:10:00Z", canChange: true },
  { id: "attachment:a4", name: "service-quote.xlsx", description: null, kind: "document", contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", size: 18200, hasThumb: false, by: "Tom Technician", at: "2026-12-12T08:10:00Z", canChange: false },
  { id: "attachment:a5", name: "notes.txt", description: null, kind: "document", contentType: "text/plain", size: 812, hasThumb: false, by: null, at: "2026-12-11T08:10:00Z" },
];
const docRows: FileRow[] = files.map((f, i) => ({ ...f, subjectType: ["vehicle", "issue", "vehicle", "work_order", "charging_entry"][i], subjectId: ["vehicle:1", "issue:1", "vehicle:2", "work_order:1", "charging_entry:1"][i], subjectLabel: ["BSA104TRNS", "Issue #30 · FLEETO-T Wipers smearing", "BSA105TRNS", "Work order #104", "Charge 14 Dec"][i] }));
const uploads: UploadRow[] = [
  { key: "u1", name: "IMG_2041.HEIC", size: 3_400_000, progress: 0.42 },
  { key: "u2", name: "invoice.pdf", size: 220_000, progress: null },
  { key: "u3", name: "video.mov", size: 48_000_000, progress: null, error: "Files up to 20 MB" },
];

export function GalleryParts() {
  const [checked, setChecked] = useState<string[]>([]);
  return (
    <>
      <Section title="Part mark, PO status chips">
        <Frame label="Initials (no photo), large, every PO status">
          <div className="flex flex-wrap items-center gap-3 p-4">
            <PartMark number="FLT-OIL-5W30" />
            <PartMark number={null} />
            <PartMark number="BRK-PAD-F" size="lg" />
            <PartMark number="WIPER-600" photo="attachment:does-not-load" />
            {PO_STATUSES.map((s) => (
              <PoStatusChip key={s} status={s} />
            ))}
          </div>
        </Frame>
      </Section>
      <Section title="Parts table">
        <Frame label="Rows (one low, one with no manufacturer), second selected">
          <PartTable rows={parts} selected={1} />
        </Frame>
        <Frame label="Long text, archived">
          <PartTable rows={[part(0, { number: "VERY-LONG-PART-NUMBER-0000042-X", description: "Synthetic engine oil 5W-30, ACEA C3, for diesel vans with particulate filters, 208 litre drum", archived: true })]} />
        </Frame>
        <Frame label="Loading / empty / error">
          <PartTable rows={[]} loading />
          <PartTable rows={[]} emptyText="No parts yet." />
          <PartTable rows={[]} error="Your role (driver) can't read parts" />
        </Frame>
        <Frame label="Many rows (60)">
          <div className="max-h-80 overflow-y-auto">
            <PartTable rows={manyParts} />
          </div>
        </Frame>
        <Frame label="A location tab">
          <LocationStockTable rows={stocks.slice(0, 2)} />
        </Frame>
        <Frame label="Low stock (tick rows of one location)">
          <LowStockTable rows={low} checked={checked} onToggle={(r) => setChecked((c) => (c.includes(r.id) ? c.filter((x) => x !== r.id) : [...c, r.id]))} />
          <LowStockTable rows={[]} checked={[]} />
        </Frame>
      </Section>
      <Section title="Part page">
        <Frame label="Locations card (one low, one disabled) with Adjust / Transfer">
          <StockTable rows={stocks} onAdjust={() => {}} onTransfer={() => {}} />
          <StockTable rows={[]} />
        </Frame>
        <Frame label="Adjust (the server's refusal shows in the form)">
          <div className="max-w-md p-4">
            <AdjustForm stock={stocks[0]!} reasons={[{ value: "r1", label: "Cycle count" }, { value: "r2", label: "Damaged" }]} onSubmit={refuse("Only 12 L of FLT-OIL-5W30 at Fleeto Main Shop")} onCancel={() => {}} />
          </div>
        </Frame>
        <Frame label="Transfer">
          <div className="max-w-md p-4">
            <TransferForm stock={stocks[0]!} targets={[{ value: "part_location:1", label: "Fleeto Van Stock", onHand: 1.9 }]} onSubmit={ok} onCancel={() => {}} />
          </div>
        </Frame>
        <Frame label="Inventory history (+ green, − red, links)">
          <InventoryHistoryTable rows={entries} />
          <InventoryHistoryTable rows={[]} loading />
          <InventoryHistoryTable rows={[]} />
        </Frame>
        <Frame label="Work orders that used it">
          <PartUseTable
            rows={[
              { id: "i1", woId: "work_order:1", woNumber: 104, vehicle: "BSA104TRNS", issuedAt: "2026-12-14", location: "Fleeto Main Shop", quantity: 4.5, unit: "litre", unitCost: 8.98, amount: 40.41, consumed: true, completed: true },
              { id: "i2", woId: "work_order:2", woNumber: 107, vehicle: "BSA101TRNS", issuedAt: "2026-12-15", location: null, quantity: 1, unit: "litre", unitCost: 8.98, amount: 8.98, consumed: false, completed: false },
            ]}
          />
          <PartUseTable rows={[]} />
        </Frame>
        <Frame label="New part form">
          <div className="p-4">
            <PartForm
              initial={{ ...emptyPart(), number: "FLT-OIL-5W30", unit: "litre", locations: [{ location: "l1", aisle: "A1", row: "2", bin: "3", reorder_point: "5", max_quantity: "20", active: true }] }}
              categories={[{ value: "c1", label: "Fluids" }]}
              manufacturers={[{ value: "m1", label: "Castrol" }, { value: "m2", label: "Mann" }]}
              locations={[{ value: "l1", label: "Fleeto Main Shop" }, { value: "l2", label: "Fleeto Van Stock" }]}
              onCreateManufacturer={async (name) => ({ id: `m:${name}` })}
              onSubmit={refuse("Part number FLT-OIL-5W30 is already used")}
              onCancel={() => {}}
            />
          </div>
        </Frame>
      </Section>
      <Section title="Purchase orders">
        <Frame label="Every status, long text, no creator">
          <PoTable rows={pos} selected={2} />
        </Frame>
        <Frame label="Loading / empty / error">
          <PoTable rows={[]} loading />
          <PoTable rows={[]} />
          <PoTable rows={[]} error="column `secret` isn't in the filter of `purchase_orders`" />
        </Frame>
        <Frame label="Lines (partly received) and cost summary">
          <PoLinesTable rows={lines} />
          <div className="max-w-xs p-4">
            <PoCostSummary c={{ subtotal: 236.2, discount: 11.81, tax: 47.12, shipping: 15, total: 286.51, discountLabel: "5%", taxLabel: "21%" }} />
          </div>
        </Frame>
        <Frame label="New purchase order (live cost summary)">
          <div className="p-4">
            <PoForm
              initial={{ ...emptyPo(), lines: [{ part: "part:s0", quantity: "10", unit_cost: "8.98" }] }}
              vendors={[{ value: "v1", label: "Riga Parts Supply, Riga" }]}
              locations={[{ value: "l1", label: "Fleeto Main Shop" }]}
              parts={picks}
              onSubmit={refuse("Pick a parts vendor")}
              onCancel={() => {}}
            />
          </div>
        </Frame>
        <Frame label="Receive (prefilled with the open quantity)">
          <div className="max-w-xl p-4">
            <ReceiveForm lines={lines} location="Fleeto Main Shop" onSubmit={ok} onCancel={() => {}} />
          </div>
        </Frame>
      </Section>
      <Section title="Attachments panel (chunk 11)">
        <Frame label="Photos and documents, uploads in progress and a refused file">
          <AttachmentsView files={files} uploads={uploads} canMain onFiles={() => {}} onDismiss={() => {}} onRename={ok} onDelete={ok} onMain={ok} />
        </Frame>
        <Frame label="Uploads not set up yet">
          <AttachmentsView files={files.slice(2)} notice="File storage isn't set up yet: the admin sets the file key in Settings." onFiles={() => {}} />
        </Frame>
        <Frame label="Read-only (no upload), loading, empty, error">
          <AttachmentsView files={files.slice(0, 1)} canUpload={false} />
          <AttachmentsView files={[]} loading />
          <AttachmentsView files={[]} onFiles={() => {}} />
          <AttachmentsView files={[]} error="Your role (driver) can't read this" />
        </Frame>
        <Frame label="Documents table">
          <DocumentsTable rows={docRows} onRename={ok} onDelete={ok} />
          <DocumentsTable rows={[]} />
        </Frame>
      </Section>
    </>
  );
}
