// Chunk 11: the attachments panel wired to the API. One component for every record page: it reads
// the record's ready files, uploads new ones (start_attachment_upload → PUT with progress →
// confirm_attachment_upload) and runs rename / delete / main photo. The server checks every role.
import { useState } from "react";
import { observer, useCollection } from "@vantage-ui/client/react";
import type { Attachments } from "@/vantage.gen";
import { canManage, useUser, type User } from "@/auth";
import { useDb } from "@/data";
import { fileProblem, fileType } from "@/lib/parts";
import { AttachmentsView, type FileRow, type UploadRow } from "./Attachments";
import { Card, CardHeader, CardTitle } from "./ui/card";

export type SubjectType =
  | "vehicle"
  | "contact"
  | "vendor"
  | "issue"
  | "work_order"
  | "service_entry"
  | "fuel_entry"
  | "charging_entry"
  | "inspection"
  | "part"
  | "purchase_order";

export function fileRow(a: Attachments, user: User | null): FileRow {
  return {
    id: a.id,
    name: a.name,
    description: a.description,
    kind: a.kind,
    contentType: a.content_type,
    size: a.size,
    hasThumb: a.has_thumb === true,
    by: a.uploaded_by_name || null,
    at: a.uploaded_at ?? a.created_at,
    isMain: a.is_main === true,
    canChange: canManage(user) || (!!user?.contact && a.uploaded_by.id === user.contact),
    subjectType: a.subject_type,
    subjectId: a.subject_id,
    subjectLabel: a.subject_label,
  };
}

/** Who may add files where (start_attachment_upload's own rule, mirrored for the buttons). */
export function mayUpload(user: User | null, subject: SubjectType): boolean {
  if (!user) return false;
  if (user.role === "driver") return ["vehicle", "issue", "fuel_entry", "charging_entry", "inspection"].includes(subject);
  if (user.role === "technician") return subject !== "contact";
  return true;
}

/** PUT the bytes to the signed URL (on this origin) with progress. */
function put(url: string, method: string, headers: Record<string, string>, file: Blob, onProgress: (p: number) => void): Promise<number> {
  return new Promise((resolve) => {
    const u = new URL(url, location.origin);
    const xhr = new XMLHttpRequest();
    xhr.open(method || "PUT", u.pathname + u.search);
    for (const [k, v] of Object.entries(headers ?? {})) {
      // the browser sets these itself
      if (!["content-length", "host"].includes(k.toLowerCase())) xhr.setRequestHeader(k, v);
    }
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => resolve(xhr.status);
    xhr.onerror = () => resolve(0);
    xhr.send(file);
  });
}

export const AttachmentsPanel = observer(
  ({ subject, id, title = "Photos & documents", bare = false }: { subject: SubjectType; id: string; title?: string; bare?: boolean }) => {
    const db = useDb();
    const user = useUser();
    const coll = useCollection(db.attachments.where({ [subject]: id, state: "ready" }).sort("uploaded_at", "desc"));
    const [uploads, setUploads] = useState<UploadRow[]>([]);
    const [notice, setNotice] = useState<string | null>(null);
    const patch = (key: string, p: Partial<UploadRow>) => setUploads((list) => list.map((u) => (u.key === key ? { ...u, ...p } : u)));
    const drop = (key: string) => setUploads((list) => list.filter((u) => u.key !== key));
    const byId = new Map(coll.items.map((a) => [a.id, a]));

    async function send(file: File) {
      const key = `${Date.now()}-${Math.random()}`;
      const type = fileType(file.name, file.type);
      setUploads((list) => [...list, { key, name: file.name, size: file.size, progress: null }]);
      const problem = fileProblem(file.name, file.type, file.size);
      if (problem) return patch(key, { error: problem });
      const started = await db.run.start_attachment_upload.start({ subject: id, name: file.name, content_type: type, size: file.size }).done;
      if (!started.ok) {
        const msg = started.error?.message ?? "The upload couldn't start";
        if (/isn't set up|not set up/i.test(msg)) {
          setNotice(msg);
          return drop(key);
        }
        return patch(key, { error: msg });
      }
      const s = started.value as unknown as { id: string; put_url: string; method?: string; headers?: Record<string, string> };
      const status = await put(s.put_url, s.method ?? "PUT", s.headers ?? {}, file, (p) => patch(key, { progress: p }));
      if (status < 200 || status >= 300) return patch(key, { error: `The upload failed (${status || "network"}); try again.` });
      patch(key, { progress: 1 });
      const done = await db.run.confirm_attachment_upload.start({ id: s.id }).done;
      if (!done.ok) return patch(key, { error: done.error?.message ?? "The upload wasn't confirmed" });
      drop(key);
    }

    const view = (
      <AttachmentsView
        title={title}
        files={coll.items.map((a) => fileRow(a, user))}
        uploads={uploads}
        loading={coll.loadState === "loading"}
        error={coll.error}
        notice={notice}
        canUpload={mayUpload(user, subject)}
        canMain={subject === "vehicle" || subject === "contact" || subject === "part"}
        onFiles={(files) => files.forEach((f) => void send(f))}
        onDismiss={drop}
        onRename={async (r, name, description) => {
          const a = byId.get(r.id);
          if (!a) return "This file is gone";
          const out = await a.rename_attachment({ name, description });
          return out.ok ? null : out.error.message;
        }}
        onDelete={async (r) => {
          const a = byId.get(r.id);
          if (!a) return "This file is gone";
          const out = await a.delete_attachment();
          return out.ok ? null : out.error.message;
        }}
        onMain={async (r) => {
          const a = byId.get(r.id);
          if (!a) return "This file is gone";
          const out = await a.set_default_photo();
          return out.ok ? null : out.error.message;
        }}
      />
    );
    if (bare) return view;
    return (
      <Card className="print:hidden">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        {view}
      </Card>
    );
  },
);
