// "My vehicles" (chunk 02): a driver's home, the vehicles currently assigned to them. A list
// filter, not a rule: drivers may open every vehicle. It loads as it scrolls like every list.
import { useNavigate } from "react-router";
import { observer } from "@vantage-ui/client/react";
import { useUser } from "@/auth";
import { useDb, vehicleRow } from "@/data";
import { Empty, PageHeader } from "@/components/fleet";
import { VehicleTable } from "@/components/VehicleTable";
import { DataTable, useServerList } from "@/components/DataTable";
import { DueInspections } from "./Inspections";
import { vehicleMenu } from "./VehicleList";

export const MyVehicles = observer(({ onHome = false }: { /** inside the driver's Home, below its three tiles */ onHome?: boolean }) => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const contact = user?.contact ?? "";
  const list = useServerList(db.vehicles.where({ current_operator: contact || "-" }), { column: "name", direction: "asc" }, contact ? undefined : 0);
  const rows = list.rows.map(vehicleRow);
  // The due inspections of every assigned vehicle (a driver has a handful, held whole), else of
  // the ones on screen.
  const ids = (list.all ?? list.rows).map((v) => v.id);
  return (
    <div>
      <PageHeader title="My vehicles" />
      {/* chunk 09: the driver's main task, and what is due today */}
      {contact && <DueInspections vehicles={ids} start={!onHome} />}
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        {contact ? (
          <DataTable list={list} noun="vehicles" onOpen={(v) => navigate(`/vehicles/${encodeURIComponent(v.id)}`)}>
            <VehicleTable
              rows={rows}
              loading={!list.settled}
              error={list.error}
              onOpen={(r) => navigate(`/vehicles/${encodeURIComponent(r.id)}`)}
              menu={vehicleMenu}
              emptyText="No vehicle is assigned to you right now."
            />
          </DataTable>
        ) : (
          <Empty>Your sign-in isn't linked to a contact yet. Ask an admin.</Empty>
        )}
      </div>
    </div>
  );
});
