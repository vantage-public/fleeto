// "My vehicles" (chunk 02): a driver's home, the vehicles currently assigned to them. A list
// filter, not a rule: drivers may open every vehicle.
import { useNavigate } from "react-router";
import { observer, useWindow } from "@vantage-ui/client/react";
import { useUser } from "@/auth";
import { useDb, vehicleRow } from "@/data";
import { Empty, PageHeader } from "@/components/fleet";
import { VehicleTable } from "@/components/VehicleTable";
import { DueInspections } from "./Inspections";

export const MyVehicles = observer(() => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const contact = user?.contact ?? "";
  const page = useWindow(db.vehicles.where({ current_operator: contact || "-" }).sort("name", "asc"), 0, 50);
  const rows = page.items.flatMap((v) => (v ? [vehicleRow(v)] : []));
  return (
    <div>
      <PageHeader title="My vehicles" />
      {/* chunk 09: the driver's main task, and what is due today */}
      {contact && <DueInspections vehicles={rows.map((r) => r.id)} />}
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        {contact ? (
          <VehicleTable
            rows={rows}
            loading={!page.settled}
            error={page.error}
            onOpen={(r) => navigate(`/vehicles/${encodeURIComponent(r.id)}`)}
            emptyText="No vehicle is assigned to you right now."
          />
        ) : (
          <Empty>Your sign-in isn't linked to a contact yet. Ask an admin.</Empty>
        )}
      </div>
    </div>
  );
});
