// The typed client and the mapping from API models to the components' plain rows.
import { useVantage } from "@vantage-ui/client/react";
import type { Contacts, ImportAreas, MeterEntries, Schema, VehicleAssignments, Vehicles } from "./vantage.gen";
import type { VehicleRow } from "./components/VehicleTable";
import type { ContactRow } from "./components/ContactTable";
import type { AssignmentRow } from "./components/AssignmentTable";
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
    operator: v.current_operator_name,
    operatorId: v.current_operator,
  };
}

// chunk 02
export function contactRow(c: Contacts): ContactRow {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    groupPath: c["group.path"],
    operator: c.is_operator === true,
    technician: c.is_technician === true,
    employee: c.is_employee === true,
    userRole: c.user_role,
    vehicles: c.current_vehicles,
    archived: c.is_archived === true,
  };
}

export function assignmentRow(a: VehicleAssignments): AssignmentRow {
  return {
    id: a.id,
    vehicleId: a.vehicle.id ?? null,
    vehicleName: a["vehicle.name"],
    contactId: a.contact.id ?? null,
    contactName: a.contact_name,
    start: a.started_at,
    end: a.ended_at,
    startMeter: a.start_meter,
    endMeter: a.end_meter,
    unit: a["vehicle.meter_unit"],
    current: a.is_current === true,
    comment: a.comment,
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
