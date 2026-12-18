// Documents (chunk 11): every file the sign-in may read, across records. Tabs All / Photos /
// Documents, quick filters (attached to, uploaded by), search over name and description. A row
// opens the viewer; ⋯ Download, Rename, Delete. No upload here: files always belong to a record.
import { useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import { DataTable, useServerList } from "@/components/DataTable";
import { Search } from "lucide-react";
import { useUser } from "@/auth";
import { useDb } from "@/data";
import { SUBJECT_LABEL } from "@/lib/parts";
import { PageHeader, QuickFilter } from "@/components/fleet";
import { DocumentsTable, PhotoViewer, openFile, type FileRow } from "@/components/Attachments";
import { fileRow } from "@/components/AttachmentsPanel";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const DocumentList = observer(() => {
  const db = useDb();
  const user = useUser();
  const [params, setParams] = useSearchParams();
  const tab = params.get("kind") ?? "";
  const subject = params.get("subject") ?? "";
  const by = params.get("by") ?? "";
  const [q, setQ] = useState("");
  const [viewing, setViewing] = useState<FileRow | null>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  const where: Record<string, unknown> = { state: "ready" };
  if (tab) where.kind = tab;
  if (subject) where.subject_type = subject;
  if (by) where.uploaded_by = by;
  const term = q.trim().toLowerCase();
  if (term) where.search_text = { like: term };
  const list = useServerList(db.attachments.where(where), { column: "uploaded_at", direction: "desc" });
  const models = list.rows;
  const rows = models.map((a) => fileRow(a, user));
  const people = useCollection(db.contacts.where({ is_archived: false }).sort("first_name", "asc")).items;
  const find = (id: string) => models.find((a) => a.id === id);
  return (
    <div>
      <PageHeader title="Documents" />
      <div className="px-4 md:px-6">
        <Tabs value={tab || "all"} onValueChange={(v) => set("kind", v === "all" ? "" : v)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="photo">Photos</TabsTrigger>
            <TabsTrigger value="document">Documents</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2 py-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={searchBox}
              type="search"
              aria-label="Search file name and description"
              placeholder="Search name, description  ( / )"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-8 w-full rounded-md border border-border bg-card pr-2 pl-8 text-[13px]"
            />
          </div>
          <QuickFilter label="Attached to" value={subject} onChange={(v) => set("subject", v)} options={Object.entries(SUBJECT_LABEL).map(([value, label]) => ({ value, label }))} />
          <QuickFilter label="Uploaded by" value={by} onChange={(v) => set("by", v)} options={people.map((p) => ({ value: p.id, label: p.name ?? p.id }))} />
        </div>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="files" search={searchBox} onOpen={(a) => openFile(fileRow(a, user), setViewing)}>
        <DocumentsTable
          rows={rows}
          loading={!list.settled}
          error={list.error}
          emptyText={tab || subject || by || term ? "No files match these filters." : "No files yet. Add them on a vehicle, issue, work order or any other record."}
          onOpen={(r) => openFile(r, setViewing)}
          onRename={async (r, name, description) => {
            const a = find(r.id);
            if (!a) return "This file is gone";
            const out = await a.rename_attachment({ name, description });
            return out.ok ? null : out.error.message;
          }}
          onDelete={async (r) => {
            const a = find(r.id);
            if (!a) return "This file is gone";
            const out = await a.delete_attachment();
            return out.ok ? null : out.error.message;
          }}
        />
        </DataTable>
      </div>
      <p className="px-6 py-3 text-xs text-muted-foreground">Files are added on the record they belong to.</p>
      <PhotoViewer photos={rows.filter((r) => r.kind === "photo")} current={viewing} onChange={setViewing} />
    </div>
  );
});
