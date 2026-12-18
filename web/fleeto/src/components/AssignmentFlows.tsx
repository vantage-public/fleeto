// Wiring for the assignment dialogs (chunk 02): the vehicle and operator choices come from the
// API, and the dialogs call assign_vehicle / unassign_vehicle. Shown only to admins and
// managers; the server refuses anyone else.
import { useMemo, type ReactNode } from "react";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { canManage, useUser } from "@/auth";
import { useDb } from "@/data";
import { AssignVehicleDialog, UnassignDialog, type AssignInput, type VehicleOption } from "./AssignmentDialogs";
import type { AssignmentRow } from "./AssignmentTable";

export const AssignVehicleButton = observer(
  ({
    vehicle,
    contact,
    trigger,
    open,
    onOpenChange,
  }: {
    vehicle?: string;
    contact?: string;
    trigger?: ReactNode;
    /** Controlled (opened from a menu item): no trigger button. */
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
  }) => {
    const db = useDb();
    const user = useUser();
    const vehicles = useCollection(db.vehicles.where({ is_archived: false }).sort("name", "asc").limit(500)).items;
    const contacts = useCollection(
      db.contacts.where({ is_operator: true, is_archived: false }).sort("first_name", "asc").limit(500),
    ).items;
    if (!canManage(user)) return null;
    const vOpts: VehicleOption[] = vehicles.map((v) => ({
      value: v.id,
      label: v.name ?? v.id,
      operator: v.current_operator_name,
      unit: v.meter_unit,
    }));
    const cOpts = contacts.map((c) => ({ value: c.id, label: c.name ?? c.id }));
    return (
      <AssignVehicleDialog
        vehicles={vOpts}
        contacts={cOpts}
        vehicle={vehicle}
        contact={contact}
        trigger={trigger}
        open={open}
        onOpenChange={onOpenChange}
        onSubmit={async (input: AssignInput) => {
          const out = await db.run.assign_vehicle.start(input).done;
          return out.ok ? null : (out.error?.message ?? "The assignment could not be saved");
        }}
      />
    );
  },
);

export const UnassignFlow = observer(
  ({
    row,
    currentMeter,
    onClose,
  }: {
    row: AssignmentRow;
    currentMeter?: number | null;
    onClose: () => void;
  }) => {
    const db = useDb();
    const ref = useMemo(() => db.vehicle_assignments.ref(row.id), [db, row.id]);
    const { value: rec } = useRecord(ref);
    return (
      <UnassignDialog
        vehicleName={row.vehicleName}
        operator={row.contactName}
        start={row.start}
        startMeter={row.startMeter}
        unit={row.unit}
        currentMeter={currentMeter}
        open
        onOpenChange={(o) => !o && onClose()}
        onSubmit={async (input) => {
          if (!rec) return "The assignment is still loading; try again";
          const res = await rec.unassign_vehicle(input);
          return res.ok ? null : res.error.message;
        }}
      />
    );
  },
);
