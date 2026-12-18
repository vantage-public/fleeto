// Vendors (chunk 03): list with Fleetio's tabs by classification and Archived, search; the
// profile (details, location map, Archive / Restore); new and edit through save_vendor.
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useRecord } from "@vantage-ui/client/react";
import { DataTable, useServerList } from "@/components/DataTable";
import { Archive, ArrowLeft, Eye, Pencil, Plus, RotateCcw, Search } from "lucide-react";
import { ActionMenu, type MenuItems } from "@/components/ui/menu";
import { canAddVendor, canManage, canService, useUser } from "@/auth";
import { dateTime } from "@/lib/format";
import { poRow, useDb } from "@/data";
import { PoTable } from "@/components/PurchaseOrders";
import { AttachmentsPanel } from "@/components/AttachmentsPanel";
import type { Vendors } from "@/vantage.gen";
import { Chips, ConfirmDialog, ErrorNote, Loading, PageHeader } from "@/components/fleet";
import { VendorTable, type VendorRow } from "@/components/VendorTable";
import { VENDOR_FORM, VendorForm, emptyVendor, VENDOR_KINDS, type VendorValues } from "@/components/VendorForm";
import { MapView } from "@/components/MapView";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function vendorKinds(v: Pick<Vendors, "is_fuel" | "is_service" | "is_vehicle" | "is_charging" | "is_parts">): string[] {
  return VENDOR_KINDS.filter(([k]) => v[k] === true).map(([, label]) => label);
}

export function vendorRow(v: Vendors): VendorRow {
  return {
    id: v.id,
    name: v.name,
    address: v.full_address,
    phone: v.phone,
    website: v.website,
    contactName: v.contact_name,
    contactEmail: v.contact_email,
    kinds: vendorKinds(v),
    archived: v.is_archived === true,
  };
}

const TABS = [
  ["all", "All"],
  ["is_charging", "Charging"],
  ["is_fuel", "Fuel"],
  ["is_service", "Service"],
  ["is_vehicle", "Vehicle"],
  ["is_parts", "Parts"],
  ["archived", "Archived"],
] as const;

export const VendorList = observer(() => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find(([k]) => k === params.get("tab"))?.[0] ?? "all";
  const [q, setQ] = useState(params.get("q") ?? "");
  const searchBox = useRef<HTMLInputElement>(null);
  const [archiving, setArchiving] = useState<Vendors | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const where: Record<string, unknown> = { is_archived: tab === "archived" };
  if (tab.startsWith("is_")) where[tab] = true;
  const term = q.trim().toLowerCase();
  if (term) where.search_text = { like: term };
  const list = useServerList(db.vendors.where(where), { column: "name", direction: "asc" });
  const rows = list.rows.map(vendorRow);

  return (
    <div>
      <PageHeader title="Vendors">
        {canAddVendor(user) && (
          <Button size="sm" asChild>
            <Link to="/vendors/new">
              <Plus /> Add Vendor
            </Link>
          </Button>
        )}
      </PageHeader>
      {problem && (
        <p role="alert" className="mx-4 mb-2 rounded-md bg-red-50 p-2 text-[13px] text-red-800 md:mx-6">
          {problem}
        </p>
      )}
      <div className="px-4 md:px-6">
        <Tabs
          value={tab}
          onValueChange={(v) => {
            const next = new URLSearchParams(params);
            if (v === "all") next.delete("tab");
            else next.set("tab", v);
            setParams(next, { replace: true });
          }}
        >
          <TabsList className="overflow-x-auto overflow-y-hidden">
            {TABS.map(([k, label]) => (
              <TabsTrigger key={k} value={k}>
                {label}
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
              aria-label="Search name, city or contact"
              placeholder="Search name, city or contact  ( / )"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
              }}
              className="h-8 w-full rounded-md border border-border bg-card pr-2 pl-8 text-[13px]"
            />
          </div>
        </div>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="vendors" search={searchBox} onOpen={(v) => navigate(`/vendors/${encodeURIComponent(v.id)}`)}>
          <VendorTable
            rows={rows}
            loading={!list.settled}
            error={list.error}
            onOpen={(r) => navigate(`/vendors/${encodeURIComponent(r.id)}`)}
            menu={(r) => {
              const v = list.rows.find((x) => x.id === r.id);
              const path = `/vendors/${encodeURIComponent(r.id)}`;
              return [
                { label: "View", icon: Eye, to: path },
                canManage(user) && !r.archived && { label: "Edit", icon: Pencil, to: `${path}/edit` },
                ...(v && canManage(user) ? vendorArchiveItems(v, () => setArchiving(v), setProblem) : []),
              ];
            }}
            emptyText={tab === "archived" ? "No archived vendors." : "No vendors match."}
          />
        </DataTable>
      </div>
      {archiving && <ArchiveVendorDialog v={archiving} onClose={() => setArchiving(null)} />}
    </div>
  );
});

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-2 border-b border-border py-1.5 last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children ?? "—"}</dd>
    </div>
  );
}

/** Archive a vendor, asked first. */
const ArchiveVendorDialog = observer(({ v, onClose }: { v: Vendors; onClose: () => void }) => (
  <ConfirmDialog
    open
    title={`Archive ${v.name ?? "vendor"}?`}
    confirmLabel="Archive vendor"
    keepLabel="Keep vendor"
    onClose={onClose}
    onConfirm={async () => {
      const out = await v.archive_vendor();
      if (!out.ok) return out.error.message;
      onClose();
      return null;
    }}
  >
    It stays in history but can't be picked on new entries.
  </ConfirmDialog>
));

/** Archive / Restore, as the server allows them on this vendor. */
function vendorArchiveItems(v: Vendors, onArchive: () => void, onError: (m: string) => void): MenuItems {
  return [
    v.$actions.includes("archive_vendor") && { label: "Archive", icon: Archive, onSelect: onArchive, separator: true },
    v.$actions.includes("restore_vendor") && {
      label: "Restore",
      icon: RotateCcw,
      separator: true,
      onSelect: () => void v.restore_vendor().then((out) => !out.ok && onError(out.error.message)),
    },
  ];
}

export const VendorProfile = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const ref = useMemo(() => db.vendors.ref(id), [db, id]);
  const { value: v, status, error } = useRecord(ref);
  const [archiving, setArchiving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const point = useMemo(
    () => (v?.latitude != null && v?.longitude != null ? { lat: v.latitude, lng: v.longitude } : null),
    [v?.latitude, v?.longitude],
  );
  if (status === "error") return <ErrorNote message={error ?? "This vendor can't be opened"} />;
  if (status === "missing") return <ErrorNote message={`No vendor ${id}`} />;
  if (!v) return <Loading label="Loading vendor…" />;
  const archived = v.is_archived === true;
  const web = v.website ? (v.website.startsWith("http") ? v.website : `https://${v.website}`) : null;
  return (
    <div className="p-4 md:p-6">
      <Link to="/vendors" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Vendors
      </Link>
      {archived && (
        <p className="mb-3 rounded-md bg-amber-50 p-2 text-[13px] text-amber-900">
          This record is archived. Archived records are read-only and cannot be updated.
        </p>
      )}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold">
            {v.name}
            {archived && <Badge>Archived</Badge>}
          </h1>
          <div className="mt-1">
            <Chips items={vendorKinds(v)} />
          </div>
        </div>
        {/* Fleetio: "…" (Merge, Archive, View Record History) · Edit */}
        <div className="flex flex-wrap items-center gap-2">
          {canManage(user) && <ActionMenu items={vendorArchiveItems(v, () => setArchiving(true), setProblem)} />}
          {canManage(user) && !archived && (
            <Button size="sm" variant="outline" asChild>
              <Link to={`/vendors/${encodeURIComponent(v.id)}/edit`}>
                <Pencil /> Edit
              </Link>
            </Button>
          )}
        </div>
      </div>
      {problem && (
        <p role="alert" className="mb-3 rounded-md bg-red-50 p-2 text-[13px] text-red-800">
          {problem}
        </p>
      )}
      {archiving && <ArchiveVendorDialog v={v} onClose={() => setArchiving(false)} />}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="py-2">
            <dl>
              <Field label="Phone">{v.phone ? <a href={`tel:${v.phone}`} className="text-brand hover:underline">{v.phone}</a> : null}</Field>
              <Field label="Website">
                {web ? (
                  <a href={web} target="_blank" rel="noreferrer noopener" className="text-brand hover:underline">
                    {v.website}
                  </a>
                ) : null}
              </Field>
              <Field label="Contact Name">{v.contact_name}</Field>
              <Field label="Contact Phone">{v.contact_phone}</Field>
              <Field label="Contact Email">{v.contact_email}</Field>
              <Field label="Notes">{v.notes}</Field>
              {VENDOR_KINDS.map(([k, label]) => (
                <Field key={k} label={`${label} Vendor`}>
                  {v[k] ? "Yes" : "No"}
                </Field>
              ))}
            </dl>
          </CardContent>
        </Card>
        <div className="grid content-start gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Location</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              <p className="text-[13px]">{v.full_address || <span className="text-muted-foreground">No address</span>}</p>
              {point ? <MapView point={point} /> : <p className="text-xs text-muted-foreground">No coordinates; edit the vendor to pick it on the map.</p>}
            </CardContent>
          </Card>
          <p className="text-xs text-muted-foreground">
            {v.source === "fleetio" ? `Imported from Fleetio (no. ${v.fleetio_id}) · ` : ""}Created {dateTime(v.created_at)} · Updated{" "}
            {dateTime(v.updated_at)}
          </p>
        </div>
      </div>
      {v.is_parts && canService(user) && (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle>Purchase orders</CardTitle>
            {canManage(user) && !archived && (
              <Button size="sm" variant="ghost" asChild>
                <Link to="/purchase-orders/new">Add Purchase Order</Link>
              </Button>
            )}
          </CardHeader>
          <VendorPurchaseOrders vendor={v.id} />
        </Card>
      )}
      <div className="mt-4">
        <AttachmentsPanel subject="vendor" id={v.id} />
      </div>
    </div>
  );
});

// chunk 10: the vendor's purchase orders
const VendorPurchaseOrders = observer(({ vendor }: { vendor: string }) => {
  const db = useDb();
  const navigate = useNavigate();
  const list = useServerList(db.purchase_orders.where({ vendor }), { column: "number", direction: "desc" });
  return (
    <DataTable list={list} noun="purchase orders">
      <PoTable
        showVendor={false}
        rows={list.rows.map(poRow)}
        loading={!list.settled}
        error={list.error}
        onOpen={(r) => navigate(`/purchase-orders/${encodeURIComponent(r.id)}`)}
        emptyText="No purchase orders with this vendor."
      />
    </DataTable>
  );
});

function valuesOf(v: Vendors): VendorValues {
  const s = (x: string | null | undefined) => x ?? "";
  return {
    name: s(v.name), phone: s(v.phone), website: s(v.website), street_address: s(v.street_address),
    street_address_2: s(v.street_address_2), city: s(v.city), region: s(v.region), postal_code: s(v.postal_code),
    country: s(v.country), latitude: v.latitude != null ? String(v.latitude) : "", longitude: v.longitude != null ? String(v.longitude) : "",
    contact_name: s(v.contact_name), contact_phone: s(v.contact_phone), contact_email: s(v.contact_email), notes: s(v.notes),
    is_fuel: v.is_fuel === true, is_service: v.is_service === true, is_vehicle: v.is_vehicle === true,
    is_charging: v.is_charging === true, is_parts: v.is_parts === true,
  };
}

function VendorEditor({ id, initial }: { id?: string; initial: VendorValues }) {
  const db = useDb();
  const navigate = useNavigate();
  const n = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")));
  return (
    <VendorForm
      initial={initial}
      onCancel={() => navigate(id ? `/vendors/${encodeURIComponent(id)}` : "/vendors")}
      onSubmit={async (v) => {
        const out = await db.run.save_vendor.start({ ...v, id, latitude: n(v.latitude), longitude: n(v.longitude) }).done;
        if (!out.ok) return out.error?.message ?? "The vendor could not be saved";
        const saved = (out.value as { id?: string } | null)?.id ?? id;
        navigate(saved ? `/vendors/${encodeURIComponent(saved)}` : "/vendors");
        return null;
      }}
    />
  );
}

const EditVendor = observer(({ id }: { id: string }) => {
  const db = useDb();
  const ref = useMemo(() => db.vendors.ref(id), [db, id]);
  const rec = useRecord(ref);
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This vendor can't be opened"} />;
  if (!rec.value) return <Loading label="Loading vendor…" />;
  return (
    <div>
      <PageHeader title={`Edit ${rec.value.name ?? "vendor"}`}>
        <SaveButtons back={`/vendors/${encodeURIComponent(id)}`} />
      </PageHeader>
      <div className="px-4 md:px-6">
        <VendorEditor id={id} initial={valuesOf(rec.value)} />
      </div>
    </div>
  );
});

// Fleetio's form header: Cancel · Save Vendor at the top right (the copy under the form stays).
function SaveButtons({ back }: { back: string }) {
  return (
    <>
      <Button size="sm" variant="outline" asChild>
        <Link to={back}>Cancel</Link>
      </Button>
      <Button size="sm" type="submit" form={VENDOR_FORM}>
        Save Vendor
      </Button>
    </>
  );
}

export function VendorEdit() {
  const { id } = useParams();
  if (id) return <EditVendor id={id} />;
  return (
    <div>
      <PageHeader title="New Vendor">
        <SaveButtons back="/vendors" />
      </PageHeader>
      <div className="px-4 md:px-6">
        <VendorEditor initial={emptyVendor} />
      </div>
    </div>
  );
}
