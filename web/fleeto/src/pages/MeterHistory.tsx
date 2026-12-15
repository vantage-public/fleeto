// Meter History for every vehicle, newest first; filters are server-side conditions.
import { useState } from "react";
import { observer, useWindow } from "@vantage-ui/client/react";
import { Button } from "@/components/ui/button";
import { meterRow, useDb } from "@/data";
import { PageHeader, QuickFilter } from "@/components/fleet";
import { MeterTable } from "@/components/MeterTable";
import { Card } from "@/components/ui/card";

const PAGE = 100;

export const MeterHistory = observer(() => {
  const db = useDb();
  const [source, setSource] = useState("");
  const [kind, setKind] = useState("");
  const [count, setCount] = useState(PAGE);
  const where: Record<string, unknown> = {};
  if (source) where.source = source;
  if (kind) where.void = kind === "void";
  const page = useWindow(db.meter_entries.where(where).sort("date", "desc"), 0, count);
  const rows = page.items.flatMap((m) => (m ? [meterRow(m)] : []));
  return (
    <div className="pb-6">
      <PageHeader title="Meter History">
        <QuickFilter
          label="Source"
          value={source}
          onChange={(v) => (setSource(v), setCount(PAGE))}
          options={[
            { value: "fleeto", label: "Fleeto" },
            { value: "fleetio", label: "Imported" },
          ]}
        />
        <QuickFilter
          label="Entries"
          value={kind}
          onChange={(v) => (setKind(v), setCount(PAGE))}
          options={[
            { value: "valid", label: "Counted" },
            { value: "void", label: "Void" },
          ]}
        />
      </PageHeader>
      <Card className="mx-0 rounded-none border-x-0 md:mx-6 md:rounded-lg md:border-x">
        <MeterTable rows={rows} loading={!page.settled} error={page.error} />
      </Card>
      <div className="flex items-center justify-between px-4 pt-3 text-xs text-muted-foreground md:px-6">
        <span>{page.lengthExact ? `${page.length} readings` : `${rows.length} shown`}</span>
        {!page.lengthExact && page.settled && (
          <Button variant="outline" size="sm" onClick={() => setCount((c) => c + PAGE)}>
            Show more
          </Button>
        )}
      </div>
    </div>
  );
});
