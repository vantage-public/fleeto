// Meter History for every vehicle, newest first; filters, sorting and paging are server-side.
import { useState } from "react";
import { observer } from "@vantage-ui/client/react";
import { meterRow, useDb } from "@/data";
import { PageHeader, QuickFilter } from "@/components/fleet";
import { MeterTable } from "@/components/MeterTable";
import { DataTable, useServerList } from "@/components/DataTable";
import { Card } from "@/components/ui/card";

export const MeterHistory = observer(() => {
  const db = useDb();
  const [source, setSource] = useState("");
  const [kind, setKind] = useState("");
  const where: Record<string, unknown> = {};
  if (source) where.source = source;
  if (kind) where.void = kind === "void";
  const list = useServerList(db.meter_entries.where(where), { column: "date", direction: "desc" });
  return (
    <div className="pb-6">
      <PageHeader title="Meter History">
        <QuickFilter
          label="Source"
          value={source}
          onChange={setSource}
          options={[
            { value: "fleeto", label: "Fleeto" },
            { value: "fleetio", label: "Imported" },
          ]}
        />
        <QuickFilter
          label="Entries"
          value={kind}
          onChange={setKind}
          options={[
            { value: "valid", label: "Counted" },
            { value: "void", label: "Void" },
          ]}
        />
      </PageHeader>
      <Card className="mx-0 rounded-none border-x-0 md:mx-6 md:rounded-lg md:border-x">
        <DataTable list={list} noun="readings">
          <MeterTable rows={list.rows.map(meterRow)} loading={!list.settled} error={list.error} />
        </DataTable>
      </Card>
    </div>
  );
});
