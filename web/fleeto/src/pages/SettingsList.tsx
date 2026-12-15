// Settings lists (read-only on the web; the admin edits them on the Fleeto desktop).
import type { LazyCollection } from "@vantage-ui/client";
import { observer, useCollection, useCount } from "@vantage-ui/client/react";
import { useDb } from "@/data";
import { Empty, ErrorNote, Loading, PageHeader, StatusDot } from "@/components/fleet";
import { Badge, Card } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

export type SettingsKind = "groups" | "statuses" | "types" | "fuel-types";

const TITLES: Record<SettingsKind, string> = {
  groups: "Groups",
  statuses: "Vehicle Statuses",
  types: "Vehicle Types",
  "fuel-types": "Fuel Types",
};

const VehicleCount = observer(({ column, id }: { column: "group" | "status" | "vehicle_type" | "fuel_type"; id: string }) => {
  const db = useDb();
  const { count } = useCount(db.vehicles.where({ [column]: id }));
  return <span className="tabular-nums">{count ?? "…"}</span>;
});

export const SettingsList = observer(({ kind }: { kind: SettingsKind }) => {
  const db = useDb();
  const coll =
    kind === "groups"
      ? db.vehicle_groups.all
      : kind === "statuses"
        ? db.vehicle_statuses.all
        : kind === "types"
          ? db.vehicle_types.all
          : db.fuel_types.all;
  const { items, loadState, error } = useCollection(coll as LazyCollection<unknown>);
  const column = kind === "groups" ? "group" : kind === "statuses" ? "status" : kind === "types" ? "vehicle_type" : "fuel_type";

  let body;
  if (error) body = <ErrorNote message={error} />;
  else if (loadState === "loading" && items.length === 0) body = <Loading />;
  else if (items.length === 0) body = <Empty>Nothing here yet.</Empty>;
  else
    body = (
      <Table>
        <THead>
          <TR>
            <TH>Name</TH>
            <TH className="text-right">Vehicles</TH>
            <TH>Source</TH>
          </TR>
        </THead>
        <TBody>
          {items.map((raw) => {
            const row = raw as unknown as {
              id: string;
              name: string | null;
              path?: string | null;
              color?: string | null;
              is_default?: boolean | null;
              source: string | null;
            };
            const depth = kind === "groups" ? (row.path ?? "").split(" / ").length - 1 : 0;
            return (
              <TR key={row.id}>
                <TD style={{ paddingLeft: `${0.75 + depth * 1.25}rem` }}>
                  {kind === "statuses" ? <StatusDot name={row.name} color={row.color} /> : row.name}
                  {kind === "groups" && depth > 0 && <span className="ml-2 text-xs text-muted-foreground">{row.path}</span>}
                  {row.is_default && (
                    <Badge tone="info" className="ml-2">
                      Default
                    </Badge>
                  )}
                </TD>
                <TD className="text-right">
                  <VehicleCount column={column} id={row.id} />
                </TD>
                <TD className="text-muted-foreground">{row.source === "fleetio" ? "Imported" : "Fleeto"}</TD>
              </TR>
            );
          })}
        </TBody>
      </Table>
    );

  return (
    <div className="pb-6">
      <PageHeader title={TITLES[kind]}>
        <span className="text-xs text-muted-foreground">Changed by an admin on the Fleeto desktop</span>
      </PageHeader>
      <Card className="rounded-none border-x-0 md:mx-6 md:rounded-lg md:border-x">{body}</Card>
    </div>
  );
});
