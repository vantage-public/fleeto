// Chunk 12: the cut-over check (admin). Runs check_cutover on open and after the final full
// re-sync; each area that isn't ready says why, in words (notes/cutover-check.md).
import { useEffect, useState } from "react";
import { observer, useCollection, useRun, useShared } from "@vantage-ui/client/react";
import { ClipboardCheck, RefreshCw } from "lucide-react";
import { isAdmin, useUser } from "@/auth";
import { useDb } from "@/data";
import { dateTime } from "@/lib/format";
import { ErrorNote, PageHeader } from "@/components/fleet";
import { AreaVerdictList, CutoverBanner, type Verdict } from "@/components/Dashboard";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";

/** Minutes for a full re-read: Σ last full `fetched` / 100 per page / 50 requests a minute. */
export function resyncMinutes(fetched: number[]): string {
  const total = fetched.reduce((s, x) => s + x, 0);
  if (total === 0) return "a few minutes";
  const m = Math.max(1, Math.ceil(total / 100 / 50));
  return `about ${m} minute${m === 1 ? "" : "s"}`;
}

export const Cutover = observer(() => {
  const db = useDb();
  const user = useUser();
  const sync = useRun(db.run.import_all, { key: "cutover-sync" });
  const syncStatus = useShared(sync, "status");
  const areas = useCollection(db.import_areas.sort("pos", "asc")).items;
  const [confirm, setConfirm] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | undefined>();
  const [checkError, setCheckError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const syncing = sync.status === "starting" || sync.status === "running";

  const runCheck = async () => {
    setChecking(true);
    setCheckError(null);
    const out = await db.run.check_cutover.start({}).done;
    setChecking(false);
    if (out.ok) setVerdict(out.value as unknown as Verdict);
    else setCheckError(out.error?.message ?? "The check failed");
  };

  // check on open, and again when a re-sync finishes
  useEffect(() => {
    if (isAdmin(user)) void runCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (sync.status === "done" || sync.status === "failed") void runCheck();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sync.status]);

  if (!isAdmin(user)) return <ErrorNote message="Only an admin can check the cut-over." />;
  const lastFull = verdict?.areas.map((a) => a.last_full_at).filter(Boolean).sort().pop();

  return (
    <div className="pb-8">
      <PageHeader title="Cut-over check">
        <Button size="sm" variant="outline" disabled={checking || syncing} onClick={() => void runCheck()}>
          <ClipboardCheck /> Check again
        </Button>
        <Button size="sm" disabled={checking || syncing} onClick={() => setConfirm(true)}>
          <RefreshCw /> Final full re-sync
        </Button>
      </PageHeader>
      {/* the same indent as every other page: the header carries its own padding */}
      <div className="grid gap-4 px-4 md:px-6">
      <p className="text-[13px] text-muted-foreground">
        Ready means every area had a full re-import in the last 24 hours, with no failures and nothing missing. Nothing here
        switches Fleetio off.
      </p>
      {syncing && (
        <p role="status" className="rounded-md bg-blue-50 p-2 text-blue-900">
          {syncStatus || "Re-reading every area from Fleetio…"}
        </p>
      )}
      {sync.status === "failed" && <ErrorNote message={sync.error?.message ?? "The re-sync failed"} />}
      {checkError && <ErrorNote message={checkError} />}
      {verdict && <CutoverBanner verdict={verdict} lastFull={lastFull ? dateTime(lastFull) : undefined} />}
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Areas</CardTitle>
        </CardHeader>
        <AreaVerdictList areas={verdict?.areas ?? []} loading={checking && !verdict} />
      </Card>
      {verdict && (
        <Card className="p-4">
          <h2 className="mb-1 text-[13px] font-semibold">Not imported</h2>
          <ul className="grid gap-1 text-[13px]">
            {verdict.manual.map((m) => (
              <li key={m.label}>
                <span className="font-medium">{m.label}</span> <span className="text-muted-foreground">· {m.note}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent title="Final full re-sync from Fleetio?">
          <p className="text-[13px]">
            Ask everyone to stop entering data in Fleetio first. This re-reads every area from Fleetio,{" "}
            {resyncMinutes(areas.map((a) => a.last_full_fetched ?? 0))} at 50 requests a minute.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              onClick={() => {
                setConfirm(false);
                sync.start({ full: true });
              }}
            >
              Re-sync everything
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  );
});
