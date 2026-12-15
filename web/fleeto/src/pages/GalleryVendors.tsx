// Gallery sections for chunk 03: vendors, places and the map with sample data, every state.
import type { ReactNode } from "react";
import { VendorTable, type VendorRow } from "@/components/VendorTable";
import { VendorForm, emptyVendor } from "@/components/VendorForm";
import { PlaceForm, emptyPlace } from "@/components/PlaceForm";
import { MapView } from "@/components/MapView";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

const vendors: VendorRow[] = [
  { id: "v1", name: "Shell", address: "1200 Main St, Columbia, SC 29201, US", phone: "803-555-0100", website: "shell.com", contactName: "Sam Fuel", contactEmail: "sam@shell.example", kinds: ["Fuel"], archived: false },
  { id: "v2", name: "Fleeto Test Garage", address: "Brivibas iela 1, Riga, Riga LV-1010, LV", phone: null, website: null, contactName: null, contactEmail: null, kinds: ["Service", "Parts"], archived: false },
  { id: "v3", name: "Mobile Mechanic Jānis", address: null, phone: "+371 2000 0000", website: null, contactName: "Jānis", contactEmail: null, kinds: ["Service"], archived: false },
];
const long: VendorRow[] = [
  {
    id: "v4",
    name: "Baltic Commercial Vehicle Dealership and Charging Network Ltd.",
    address: "Ulbrokas iela 999, Building C, Gate 4, Riga, Riga region LV-1021, LV",
    phone: "+371 6700 0000 ext. 1234",
    website: "https://www.a-very-long-dealership-domain.example.com/locations/riga",
    contactName: "Anna-Maria Konstantinopolska",
    contactEmail: "anna-maria.konstantinopolska@dealership.example.com",
    kinds: ["Charging", "Fuel", "Service", "Vehicle", "Parts"],
    archived: true,
  },
];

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

const riga = { lat: 56.9552, lng: 24.1185 };

export function GalleryVendors() {
  return (
    <>
      <Section title="Vendors (chunk 03)">
        <Frame label="Vendor table, first row selected (no address, no website)">
          <VendorTable rows={vendors} selected={0} />
        </Frame>
        <Frame label="Long text, every classification, archived">
          <VendorTable rows={long} />
        </Frame>
        <Frame label="Loading / empty / error">
          <VendorTable rows={[]} loading />
          <VendorTable rows={[]} emptyText="No archived vendors." />
          <VendorTable rows={[]} error="Your role (driver) can't add vendors" />
        </Frame>
        <Frame label="Vendor form (only the name is required; click the map to pick the location)">
          <div className="p-4">
            <VendorForm initial={emptyVendor} onCancel={() => {}} onSubmit={async () => null} />
          </div>
        </Frame>
      </Section>
      <Section title="Places and the map (chunk 03)">
        <Frame label="Pin only / pin with a 200 m geofence / no coordinates">
          <div className="grid gap-3 p-4 md:grid-cols-3">
            <MapView point={riga} className="h-48" />
            <MapView point={riga} radius={200} className="h-48" />
            <MapView point={null} className="h-48" />
          </div>
        </Frame>
        <Frame label="Place form (coordinates required, radius 10–50,000 m)">
          <div className="p-4">
            <PlaceForm initial={emptyPlace} onCancel={() => {}} onSubmit={async (v) => (Number(v.radius_m) < 10 ? "The geofence radius must be between 10 and 50,000 metres" : null)} />
          </div>
        </Frame>
      </Section>
    </>
  );
}
