// Faults (from telematics; tabs All / Open / Pending / Resolved / Ignored) and Recalls (recorded
// by hand; tabs Needs action / Open / Resolved / Acknowledged), each with "Create issue" and the
// status actions the server offers this person.
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { observer, useAction } from "@vantage-ui/client/react";
import { useDb } from "@/data";
import { date, dateTime } from "@/lib/format";
import { fullId } from "@/lib/fuel";
import type { Faults, Recalls } from "@/vantage.gen";
import { Empty, ErrorNote, Loading, PageHeader } from "@/components/fleet";
import { Badge } from "@/components/ui/card";
import { RowMenu } from "@/components/ui/menu";
import { Check, CircleAlert, Eye, EyeOff, RotateCcw } from "lucide-react";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, SortTH, useServerList } from "@/components/DataTable";

const FAULT_TONE: Record<string, "danger" | "warning" | "success" | "neutral"> = { open: "danger", pending: "warning", resolved: "success", ignored: "neutral" };
const RECALL: Record<string, { label: string; tone: "danger" | "warning" | "success" | "neutral" }> = {
  needs_action: { label: "Needs action", tone: "danger" },
  open: { label: "Open", tone: "warning" },
  resolved: { label: "Resolved", tone: "success" },
  acknowledged: { label: "Acknowledged", tone: "neutral" },
};
const cap = (s: string | null | undefined) => (s ? s[0]!.toUpperCase() + s.slice(1) : "—");

function useTab(values: string[], fallback: string) {
  const [params, setParams] = useSearchParams();
  const t = params.get("tab") ?? fallback;
  const tab = values.includes(t) ? t : fallback;
  return [tab, (v: string) => setParams(v === fallback ? {} : { tab: v }, { replace: true })] as const;
}

/** Fleetio's row "…" on a fault: View Issue (+ ours: Create Issue, Ignore / Open again). */
const FaultRowActions = observer(({ f }: { f: Faults }) => {
  const navigate = useNavigate();
  const create = useAction(() => f.create_issue_from_fault());
  const ignore = useAction(() => f.set_fault_status({ status: f.status === "open" ? "ignored" : "open" }));
  const [err, setErr] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center justify-end gap-2">
      {err && <span className="text-xs text-red-700">{err}</span>}
      <RowMenu
        label={`Actions for fault ${f.code ?? ""}`}
        items={[
          f.issue.id != null && { label: "View Issue", icon: Eye, to: `/issues/${encodeURIComponent(f.issue.id)}` },
          f.$actions.includes("create_issue_from_fault") &&
            f.issue.id == null && {
              label: "Create Issue",
              icon: CircleAlert,
              disabled: create.pending,
              onSelect: async () => {
                const r = await create.run();
                if (!r.ok) return setErr(r.error.message);
                const id = (r.value as unknown as { issue?: string } | null)?.issue;
                if (id) navigate(`/issues/${encodeURIComponent(fullId("issue", id))}`);
              },
            },
          f.$actions.includes("set_fault_status") &&
            f.status !== "pending" && {
              label: f.status === "open" ? "Ignore" : "Open Again",
              icon: f.status === "open" ? EyeOff : RotateCcw,
              disabled: ignore.pending,
              onSelect: async () => {
                const r = await ignore.run();
                setErr(r.ok ? null : r.error.message);
              },
            },
        ]}
      />
    </span>
  );
});

export const FaultList = observer(() => {
  const db = useDb();
  const [tab, setTab] = useTab(["all", "open", "pending", "resolved", "ignored"], "open");
  const list = useServerList(db.faults.where(tab === "all" ? {} : { status: tab }), { column: "last_occurred_at", direction: "desc" });
  const rows = list.rows;
  return (
    <div>
      <PageHeader title="Faults" />
      <div className="px-4 pb-3 md:px-6">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            {["all", "open", "pending", "resolved", "ignored"].map((t) => (
              <TabsTrigger key={t} value={t}>
                {cap(t)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="faults">
        {list.error ? (
          <ErrorNote message={list.error} />
        ) : !list.settled && rows.length === 0 ? (
          <Loading label="Loading faults…" />
        ) : rows.length === 0 ? (
          <Empty>No faults here. Faults come from the vehicles' telematics devices.</Empty>
        ) : (
          <Table>
            <THead>
              <TR>
                <SortTH column="vehicle.name">Vehicle</SortTH>
                <SortTH column="code">Code</SortTH>
                <SortTH column="name">Name</SortTH>
                <TH className="hidden lg:table-cell">Description</TH>
                <SortTH column="last_occurred_at">Last occurred</SortTH>
                <SortTH column="status">Status</SortTH>
                <TH>Issue</TH>
                <TH />
              </TR>
            </THead>
            <TBody>
              {rows.map((f) => (
                <TR key={f.id}>
                  <TD>
                    {f.vehicle.id ? (
                      <Link className="font-medium text-brand hover:underline" to={`/vehicles/${encodeURIComponent(f.vehicle.id)}`}>
                        {f["vehicle.name"]}
                      </Link>
                    ) : "—"}
                  </TD>
                  <TD className="font-mono text-xs whitespace-nowrap">
                    {f.code}
                    {f.is_critical && (
                      <Badge tone="danger" className="ml-1">
                        Critical
                      </Badge>
                    )}
                  </TD>
                  <TD className="max-w-56 truncate" title={f.name ?? undefined}>{f.name}</TD>
                  <TD className="hidden max-w-72 truncate lg:table-cell" title={f.description ?? undefined}>{f.description}</TD>
                  <TD className="whitespace-nowrap">{dateTime(f.last_occurred_at)}</TD>
                  <TD><Badge tone={FAULT_TONE[f.status ?? ""] ?? "neutral"}>{cap(f.status)}</Badge></TD>
                  <TD>
                    {f.issue.id ? (
                      <Link className="text-brand hover:underline" to={`/issues/${encodeURIComponent(f.issue.id)}`}>#{f["issue.number"]}</Link>
                    ) : "—"}
                  </TD>
                  <TD className="text-right"><FaultRowActions f={f} /></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
        </DataTable>
      </div>
    </div>
  );
});

const RecallRowActions = observer(({ r }: { r: Recalls }) => {
  const navigate = useNavigate();
  const create = useAction(() => r.create_issue_from_recall());
  const ack = useAction(() => r.acknowledge_recall());
  const [err, setErr] = useState<string | null>(null);
  // Fleetio's row "…": Acknowledge, Create Issue (Check VIN: no recall feed here)
  return (
    <span className="inline-flex items-center justify-end gap-2">
      {err && <span className="text-xs text-red-700">{err}</span>}
      <RowMenu
        label={`Actions for recall ${r.campaign_number ?? ""}`}
        items={[
          r.$actions.includes("acknowledge_recall") && {
            label: "Acknowledge",
            icon: Check,
            disabled: ack.pending,
            onSelect: async () => {
              const out = await ack.run();
              setErr(out.ok ? null : out.error.message);
            },
          },
          r.$actions.includes("create_issue_from_recall") && {
            label: "Create Issue",
            icon: CircleAlert,
            disabled: create.pending,
            onSelect: async () => {
              const out = await create.run();
              if (!out.ok) return setErr(out.error.message);
              const id = (out.value as unknown as { issue?: string } | null)?.issue;
              if (id) navigate(`/issues/${encodeURIComponent(fullId("issue", id))}`);
            },
          },
          r.issue.id != null && { label: "View Issue", icon: Eye, to: `/issues/${encodeURIComponent(r.issue.id)}` },
        ]}
      />
    </span>
  );
});

export const RecallList = observer(() => {
  const db = useDb();
  const [tab, setTab] = useTab(["all", "needs_action", "open", "resolved", "acknowledged"], "needs_action");
  const list = useServerList(db.recalls.where(tab === "all" ? {} : { status: tab }), { column: "issued_at", direction: "desc" });
  const rows = list.rows;
  return (
    <div>
      <PageHeader title="Recalls" />
      <div className="px-4 pb-3 md:px-6">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            {Object.entries(RECALL).map(([k, v]) => (
              <TabsTrigger key={k} value={k}>{v.label}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <p className="pt-2 text-xs text-muted-foreground">
          Recalls are recorded from the manufacturer's letter or the dealer (on the desktop); there is no EU recall feed by VIN.
        </p>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="recalls">
        {list.error ? (
          <ErrorNote message={list.error} />
        ) : !list.settled && rows.length === 0 ? (
          <Loading label="Loading recalls…" />
        ) : rows.length === 0 ? (
          <Empty>No recalls here.</Empty>
        ) : (
          <Table>
            <THead>
              <TR>
                <SortTH column="vehicle.name">Vehicle</SortTH>
                <SortTH column="issued_at">Issued</SortTH>
                <TH>Summary</TH>
                <SortTH column="status">Status</SortTH>
                <TH>Issue</TH>
                <SortTH column="campaign_number">Campaign</SortTH>
                <TH />
              </TR>
            </THead>
            <TBody>
              {rows.map((r) => (
                <TR key={r.id}>
                  <TD className="font-medium">{r["vehicle.name"]}</TD>
                  <TD className="whitespace-nowrap">{date(r.issued_at)}</TD>
                  <TD className="max-w-80 truncate" title={r.summary ?? undefined}>{r.summary}</TD>
                  <TD><Badge tone={RECALL[r.status ?? ""]?.tone ?? "neutral"}>{RECALL[r.status ?? ""]?.label ?? r.status}</Badge></TD>
                  <TD>{r.issue.id ? <Link className="text-brand hover:underline" to={`/issues/${encodeURIComponent(r.issue.id)}`}>#{r["issue.number"]}</Link> : "—"}</TD>
                  <TD className="text-xs whitespace-nowrap">{r.campaign_number}{r.authority_number ? ` · ${r.authority_number}` : ""}</TD>
                  <TD className="text-right"><RecallRowActions r={r} /></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
        </DataTable>
      </div>
    </div>
  );
});
