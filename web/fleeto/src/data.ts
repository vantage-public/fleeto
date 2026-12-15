// The typed client and the mapping from API models to the components' plain rows.
import { useVantage } from "@vantage-ui/client/react";
import type { ImportAreas, MeterEntries, Schema, Vehicles } from "./vantage.gen";
import type { VehicleRow } from "./components/VehicleTable";
import type { MeterRow } from "./components/MeterTable";
import type { AreaRow } from "./components/ImportAreaTable";

export const useDb = () => useVantage<Schema>();

export function vehicleRow(v: Vehicles): VehicleRow {
  return {
    id: v.id,
    name: v.name,
    year: v.year,
    make: v.make,
    model: v.model,
    vin: v.vin,
    license_plate: v.license_plate,
    statusName: v["status.name"],
    statusColor: v["status.color"],
    typeName: v["vehicle_type.name"],
    groupPath: v["group.path"],
    meter: v.current_meter,
    meterUnit: v.meter_unit,
    archived: v.is_archived === true,
  };
}

export function meterRow(m: MeterEntries): MeterRow {
  return {
    id: m.id,
    vehicleId: m.vehicle.id ?? null,
    vehicleName: m["vehicle.name"],
    date: m.date,
    value: m.value,
    unit: m["vehicle.meter_unit"],
    secondary: m.is_secondary === true,
    void: m.void === true,
    source: m.source,
    note: m.note,
  };
}

export function areaRow(a: ImportAreas): AreaRow {
  return {
    area: a.area ?? a.id,
    label: a.label ?? a.area ?? a.id,
    here: a.here,
    fleetio: a.fleetio_count,
    checkedAt: a.checked_at,
    lastAt: a.last_started_at,
    status: a.last_status,
    fetched: a.last_fetched,
    created: a.last_created,
    updated: a.last_updated,
    failed: a.last_failed,
    message: a.last_message,
  };
}
