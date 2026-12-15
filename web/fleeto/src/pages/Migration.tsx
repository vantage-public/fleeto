// Import from Fleetio (admins): per-area health, the import buttons and the failures.
import { observer, useCollection, useRun, useShared } from "@vantage-ui/client/react";
import { Download, RotateCcw, Search } from "lucide-react";
import { isAdmin, useUser } from "@/auth";
import { areaRow, useDb } from "@/data";
import { dateTime } from "@/lib/format";
import { Empty, ErrorNote, PageHeader } from "@/components/fleet";
import { ImportAreaTable } from "@/components/ImportAreaTable";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

// A refusal's message ends with the server's code, "(hook_refused: work_order, hook: validate)":
// the admin reads the sentence, the code stays in the tooltip.
const plainMessage = (m: string | null | undefined) => (m ?? "").replace(/\s*\([a-z_]+:[^)]*\)\s*$/, "");

const Failures = observer(({ labels }: { labels: Record<string, string> }) => {
  const db = useDb();
  const { items, error } = useCollection(db.import_errors.sort("created_at", "desc").limit(50));
  if (error) return <ErrorNote message={error} />;
  if (items.length === 0) return <Empty>No failed records. Every imported record landed.</Empty>;
  return (
    <Table>
      <THead>
        <TR>
          <TH>When</TH>
          <TH>Area</TH>
          <TH>Fleetio no.</TH>
          <TH>Message</TH>
        </TR>
      </THead>
      <TBody>
        {items.map((e) => (
          <TR key={e.id}>
            <TD className="whitespace-nowrap">{dateTime(e.created_at)}</TD>
            <TD>{(e.area && labels[e.area]) ?? e.area}</TD>
            <TD className="tabular-nums">{e.fleetio_id}</TD>
            <TD className="text-red-800" title={e.message ?? undefined}>{plainMessage(e.message)}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
});

export const Migration = observer(() => {
  const db = useDb();
  const user = useUser();
  const areas = useCollection(db.import_areas.sort("pos", "asc"));
  const all = useRun(db.run.import_all, { key: "migration" });
  const one = useRun(db.run.import_area, { key: "migration" });
  const check = useRun(db.run.check_fleetio, { key: "migration" });
  const allStatus = useShared(all, "status");
  const checkStatus = useShared(check, "status");
  const oneStatus = useShared(one, "status");
  const running = [all, one, check].some((r) => r.status === "starting" || r.status === "running");
  const failure = [all, one, check].find((r) => r.status === "failed")?.error?.message;

  if (!isAdmin(user)) return <ErrorNote message="Only an admin can import from Fleetio." />;

  const progress = all.status === "running" ? allStatus : check.status === "running" ? checkStatus : one.status === "running" ? oneStatus : "";

  return (
    <div className="pb-6">
      <PageHeader title="Import from Fleetio">
        <Button size="sm" variant="outline" disabled={running} onClick={() => check.start()}>
          <Search /> Check Fleetio
        </Button>
        <Button size="sm" variant="outline" disabled={running} onClick={() => all.start({ full: true })}>
          <RotateCcw /> Full re-import
        </Button>
        <Button size="sm" disabled={running} onClick={() => all.start({})}>
          <Download /> Import all
        </Button>
      </PageHeader>
      <p className="px-4 pb-3 text-xs text-muted-foreground md:px-6">
        Import reads only what changed since an area's last good run; Full re-import reads everything again. Records keep
        their Fleetio number, so importing twice updates instead of duplicating. Check Fleetio counts each area in Fleetio
        (one request per area; Fleetio allows 50 a minute).
      </p>
      {(running || progress) && (
        <p role="status" className="mx-4 mb-3 rounded-md bg-blue-50 p-2 text-blue-900 md:mx-6">
          {progress || "Working…"}
        </p>
      )}
      {failure && !running && <ErrorNote message={failure} />}
      <Card className="rounded-none border-x-0 md:mx-6 md:rounded-lg md:border-x">
        <ImportAreaTable
          rows={areas.items.map(areaRow)}
          loading={areas.loadState === "loading"}
          error={areas.error}
          busy={running}
          onImport={(area, full) => one.start({ area, full })}
        />
      </Card>
      <Card className="mt-4 rounded-none border-x-0 md:mx-6 md:rounded-lg md:border-x">
        <CardHeader>
          <CardTitle>Records that failed to import</CardTitle>
        </CardHeader>
        <Failures labels={Object.fromEntries(areas.items.map(areaRow).map((a) => [a.area, a.label]))} />
      </Card>
    </div>
  );
});
