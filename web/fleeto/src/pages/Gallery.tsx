// /gallery: every component with sample data in every state (empty, loading, error, long
// text, many rows). No API reads here, so it opens without signing in.
import type { ReactNode } from "react";
import { VehicleTable, type VehicleRow } from "@/components/VehicleTable";
import { MeterTable, type MeterRow } from "@/components/MeterTable";
import { ImportAreaTable, type AreaRow } from "@/components/ImportAreaTable";
import { AddMeterEntryDialog } from "@/components/AddMeterEntryDialog";
import { QuickFilter, StatusDot, VehicleMark } from "@/components/fleet";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { GalleryPeople } from "./GalleryPeople";
import { GalleryVendors } from "./GalleryVendors";
import { GalleryFuelIssues } from "./GalleryFuelIssues";
import { GalleryService } from "./GalleryService";
import { GalleryRenewalsInspections } from "./GalleryRenewalsInspections";
import { GalleryParts } from "./GalleryParts";
import { GalleryDashboard } from "./GalleryDashboard";

const STATUSES = [
  ["Active", "green"],
  ["In Shop", "orange"],
  ["Out of Service", "red"],
  ["Inactive", "blue"],
  ["Sold", "gray"],
] as const;

const vehicle = (i: number, over: Partial<VehicleRow> = {}): VehicleRow => {
  const [statusName, statusColor] = STATUSES[i % STATUSES.length]!;
  return {
    id: `vehicle:s${i}`,
    name: `TRK-${100 + i}`,
    year: 2018 + (i % 7),
    make: ["Ford", "International", "Freightliner", "Toyota"][i % 4]!,
    model: ["F-150", "MV607", "Cascadia", "Hilux"][i % 4]!,
    vin: `1HTMMMM17KH${String(100000 + i * 7919).slice(0, 6)}`,
    license_plate: `RX ${1200 + i}`,
    statusName,
    statusColor,
    typeName: ["Pickup", "Box Truck", "Semi Truck", "Van"][i % 4]!,
    groupPath: ["Latvia / Riga", "Latvia / Riga / North depot", "Estonia / Tallinn"][i % 3]!,
    meter: 12000 + i * 1543.7,
    meterUnit: i % 9 === 8 ? "hr" : "km",
    archived: false,
    ...over,
  };
};

const vehicles = Array.from({ length: 6 }, (_, i) => vehicle(i));
const many = Array.from({ length: 60 }, (_, i) => vehicle(i));
const long = [
  vehicle(1, {
    name: "Refrigerated delivery truck with an unusually long fleet name 0042",
    groupPath: "Northern Europe / Baltic states / Latvia / Riga region / Riga / Port of Riga / Cold store depot",
    vin: null,
    license_plate: null,
    meter: null,
    statusName: null,
  }),
  vehicle(2, { archived: true }),
];

const meters: MeterRow[] = [
  { id: "m1", vehicleId: "vehicle:s1", vehicleName: "TRK-101", date: "2026-12-14", value: 6569.3, unit: "km", secondary: false, void: false, source: "fleetio", note: null },
  { id: "m2", vehicleId: "vehicle:s1", vehicleName: "TRK-101", date: "2026-12-10", value: 6400, unit: "km", secondary: false, void: false, source: "fleeto", note: "Weekly check" },
  { id: "m3", vehicleId: "vehicle:s1", vehicleName: "TRK-101", date: "2026-12-09", value: 640, unit: "km", secondary: false, void: true, source: "fleeto", note: "Typo, one digit missing; kept for the record and not counted" },
  { id: "m4", vehicleId: "vehicle:s8", vehicleName: "GEN-8", date: "2026-12-09", value: 1210.5, unit: "hr", secondary: true, void: false, source: "fleeto", note: null },
];

const areas: AreaRow[] = [
  { area: "vehicle_groups", label: "Groups", here: 10, fleetio: 10, checkedAt: "2026-12-15T13:09:16Z", lastAt: "2026-12-15T13:07:23Z", status: "ok", fetched: 10, created: 0, updated: 10, failed: 0, message: null },
  { area: "vehicles", label: "Vehicles", here: 20, fleetio: 21, checkedAt: "2026-12-15T13:09:18Z", lastAt: "2026-12-15T13:07:41Z", status: "partial", fetched: 21, created: 1, updated: 19, failed: 1, message: null },
  { area: "meter_entries", label: "Meter entries", here: 0, fleetio: null, checkedAt: null, lastAt: "2026-12-15T13:07:37Z", status: "failed", fetched: 0, created: 0, updated: 0, failed: 0, message: "fleetio: HTTP 429 on GET meter_entries: rate limit reached, try again in a minute" },
  { area: "fuel_types", label: "Fuel types", here: 0, fleetio: null, checkedAt: null, lastAt: null, status: null, fetched: null, created: null, updated: null, failed: null, message: null },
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

export function Gallery() {
  return (
    <div className="mx-auto max-w-6xl p-4 md:p-6">
      <h1 className="mb-6 text-lg font-semibold">Fleeto components</h1>
      <Section title="Status dot, vehicle mark, quick filter">
        <Frame label="Every status colour, no status, marks">
          <div className="flex flex-wrap items-center gap-4 p-4">
            {STATUSES.map(([n, c]) => (
              <StatusDot key={n} name={n} color={c} />
            ))}
            <StatusDot name={null} color={null} />
            <VehicleMark name="TRK-101" />
            <VehicleMark name={null} />
            <VehicleMark name="Ford Transit" size="lg" />
            <QuickFilter label="Status" value="" onChange={() => {}} options={STATUSES.map(([n]) => ({ value: n, label: n }))} />
            <QuickFilter label="Type" value="Pickup" onChange={() => {}} options={[{ value: "Pickup", label: "Pickup" }]} />
          </div>
        </Frame>
      </Section>
      <Section title="Vehicle table (cards below 768 px)">
        <Frame label="Rows, second one selected">
          <VehicleTable rows={vehicles} selected={1} />
        </Frame>
        <Frame label="Long text, missing values, archived">
          <VehicleTable rows={long} />
        </Frame>
        <Frame label="Loading">
          <VehicleTable rows={[]} loading />
        </Frame>
        <Frame label="Empty">
          <VehicleTable rows={[]} emptyText="No vehicles match these filters." />
        </Frame>
        <Frame label="Error">
          <VehicleTable rows={[]} error="column `secret` isn't in the filter of `vehicles`" />
        </Frame>
        <Frame label="Many rows (60)">
          <div className="max-h-80 overflow-y-auto">
            <VehicleTable rows={many} />
          </div>
        </Frame>
      </Section>
      <Section title="Meter table">
        <Frame label="Primary, secondary, void, imported">
          <MeterTable rows={meters} />
        </Frame>
        <Frame label="On a vehicle profile (no vehicle column)">
          <MeterTable rows={meters} showVehicle={false} />
        </Frame>
        <Frame label="Loading / empty / error">
          <MeterTable rows={[]} loading />
          <MeterTable rows={[]} />
          <MeterTable rows={[]} error="sign in first" />
        </Frame>
        <Frame label="Add meter entry (the server's refusal shows in the dialog)">
          <div className="p-4">
            <AddMeterEntryDialog
              unit="km"
              current={6569.3}
              onSubmit={async (i) =>
                i.value < 6569.3 && !i.void
                  ? `The reading ${i.value} is lower than 6569.3 recorded on 2026-12-14. Enter a higher reading, or mark this one void.`
                  : null
              }
            />
          </div>
        </Frame>
      </Section>
      <Section title="Import health">
        <Frame label="OK, partial, failed with a long message, never run">
          <ImportAreaTable rows={areas} />
        </Frame>
        <Frame label="Busy (buttons disabled)">
          <ImportAreaTable rows={areas.slice(0, 2)} busy />
        </Frame>
        <Frame label="Loading / empty / error">
          <ImportAreaTable rows={[]} loading />
          <ImportAreaTable rows={[]} />
          <ImportAreaTable rows={[]} error="Only an admin can import from Fleetio" />
        </Frame>
      </Section>
      <GalleryPeople />
      <GalleryVendors />
      <GalleryFuelIssues />
      <GalleryService />
      <GalleryRenewalsInspections />
      <GalleryParts />
      <GalleryDashboard />
    </div>
  );
}
