// Chunk 11 components: the attachments panel (Photos / Documents tabs, drop zone, per-file
// progress, ⋯ menu), the file viewer, file icons and thumbnails, and the documents table.
// Plain rows in, callbacks out; the wiring is in AttachmentsPanel.tsx and pages/Documents.tsx.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Camera, ChevronLeft, ChevronRight, Download, ExternalLink, File, FileImage, FileSpreadsheet, FileText, MoreHorizontal, Paperclip, Pencil, Star, Trash2, Upload } from "lucide-react";
import { dateTime } from "@/lib/format";
import { ACCEPT_ATTR, FAMILY_LABEL, SUBJECT_LABEL, fileFamily, fileSize, fileUrl, subjectPath, thumbUrl } from "@/lib/parts";
import { cn } from "@/lib/utils";
import { Empty, ErrorNote, Loading } from "./fleet";
import { Badge } from "./ui/card";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/input";
import { Dialog, DialogContent, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dialog";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { Tabs, TabsList, TabsTrigger } from "./ui/tabs";
import { SortTH } from "./DataTable";

export interface FileRow {
  id: string;
  name: string | null;
  description: string | null;
  kind: "photo" | "document" | null;
  contentType: string | null;
  size: number | null;
  hasThumb: boolean;
  by: string | null;
  at: string | null;
  isMain?: boolean;
  /** may this sign-in rename / delete it (the server checks again) */
  canChange?: boolean;
  subjectType?: string | null;
  subjectId?: string | null;
  subjectLabel?: string | null;
}

export interface UploadRow {
  key: string;
  name: string;
  size: number;
  /** 0..1 while sending; null before the PUT starts */
  progress: number | null;
  error?: string | null;
}

export type Answer = Promise<string | null>;

// ---------- small pieces ----------

export function FileIcon({ contentType, className }: { contentType: string | null | undefined; className?: string }) {
  const f = fileFamily(contentType);
  const Icon = f === "image" ? FileImage : f === "sheet" ? FileSpreadsheet : f === "pdf" || f === "word" || f === "text" ? FileText : File;
  const tone = f === "pdf" ? "text-red-600" : f === "word" ? "text-blue-600" : f === "sheet" ? "text-green-700" : "text-muted-foreground";
  return <Icon className={cn("size-5", tone, className)} aria-hidden />;
}

/** A photo's thumbnail (the original when it has none), else the file-type icon. */
export function FileThumb({ row, className }: { row: Pick<FileRow, "id" | "contentType" | "hasThumb" | "kind">; className?: string }) {
  const [broken, setBroken] = useState(false);
  const isImage = row.kind === "photo" || fileFamily(row.contentType) === "image";
  if (!isImage || broken)
    return (
      <span className={cn("inline-flex shrink-0 items-center justify-center rounded bg-muted", className)}>
        <FileIcon contentType={row.contentType} />
      </span>
    );
  return <img src={row.hasThumb ? thumbUrl(row.id) : fileUrl(row.id)} alt="" loading="lazy" onError={() => setBroken(true)} className={cn("shrink-0 rounded bg-muted object-cover", className)} />;
}

function Progress({ value }: { value: number | null }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded bg-muted" role="progressbar" aria-valuenow={value == null ? undefined : Math.round(value * 100)}>
      <div className={cn("h-full bg-brand transition-all", value == null && "w-1/4 animate-pulse")} style={value == null ? undefined : { width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}

// ---------- the ⋯ menu with rename and delete ----------

export function FileMenu({
  row,
  canMain,
  onRename,
  onDelete,
  onMain,
}: {
  row: FileRow;
  canMain?: boolean;
  onRename?: (row: FileRow, name: string, description: string) => Answer;
  onDelete?: (row: FileRow) => Answer;
  onMain?: (row: FileRow) => Answer;
}) {
  const [dialog, setDialog] = useState<"rename" | "delete" | "error" | null>(null);
  const [name, setName] = useState(row.name ?? "");
  const [desc, setDesc] = useState(row.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (f: () => Answer) => {
    setBusy(true);
    setError(null);
    const problem = await f();
    setBusy(false);
    if (problem) setError(problem);
    else setDialog(null);
    return problem;
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label={`Actions for ${row.name ?? "file"}`} className="rounded p-1 hover:bg-muted" onClick={(e) => e.stopPropagation()}>
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent onClick={(e) => e.stopPropagation()}>
          {row.canChange !== false && onRename && (
            <DropdownMenuItem onSelect={() => (setName(row.name ?? ""), setDesc(row.description ?? ""), setError(null), setDialog("rename"))}>
              <Pencil /> Rename
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <a href={fileUrl(row.id)} download={row.name ?? "file"}>
              <Download /> Download
            </a>
          </DropdownMenuItem>
          {canMain && onMain && row.kind === "photo" && !row.isMain && row.canChange !== false && (
            <DropdownMenuItem
              onSelect={async () => {
                const problem = await onMain(row);
                if (problem) (setError(problem), setDialog("error"));
              }}
            >
              <Star /> Use as main photo
            </DropdownMenuItem>
          )}
          {row.canChange !== false && onDelete && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-red-700" onSelect={() => (setError(null), setDialog("delete"))}>
                <Trash2 /> Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={dialog === "rename"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent title="Rename file">
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return setError("Enter a name");
              void run(() => onRename!(row, name.trim(), desc.trim()));
            }}
          >
            <div className="grid gap-1">
              <Label htmlFor={`fn-${row.id}`}>Name</Label>
              <Input id={`fn-${row.id}`} value={name} autoFocus onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor={`fd-${row.id}`}>Description</Label>
              <textarea id={`fd-${row.id}`} rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} className="rounded-md border border-border bg-card p-2 text-[13px]" />
            </div>
            {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setDialog(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={dialog === "error"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent title="Use as main photo">
          <p role="alert" className="text-[13px] text-red-700">{error}</p>
          <div className="mt-4 flex justify-end">
            <Button variant="ghost" onClick={() => setDialog(null)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={dialog === "delete"} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent title={`Delete ${row.name ?? "this file"}?`}>
          <p className="text-[13px]">The file goes from this record and from Documents. This can't be undone.</p>
          {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button variant="danger" disabled={busy} onClick={() => void run(() => onDelete!(row))}>
              Delete file
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ---------- the viewer ----------

/** Photos full size with ← → between them; a PDF opens inline in a new tab; others download. */
export function openFile(row: FileRow, showPhoto: (row: FileRow) => void) {
  const f = fileFamily(row.contentType);
  if (row.kind === "photo" || (f === "image" && row.contentType !== "image/heic" && row.contentType !== "image/heif")) return showPhoto(row);
  if (f === "pdf") return void window.open(fileUrl(row.id), "_blank", "noopener");
  const a = document.createElement("a");
  a.href = fileUrl(row.id);
  a.download = row.name ?? "file";
  a.click();
}

export function PhotoViewer({ photos, current, onChange }: { photos: FileRow[]; current: FileRow | null; onChange: (row: FileRow | null) => void }) {
  const i = current ? photos.findIndex((p) => p.id === current.id) : -1;
  const go = (d: number) => {
    if (photos.length === 0 || i < 0) return;
    onChange(photos[(i + d + photos.length) % photos.length]!);
  };
  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <Dialog open={!!current} onOpenChange={(o) => !o && onChange(null)}>
      <DialogContent title={current?.name ?? "Photo"} className="max-w-4xl">
        {current && (
          <div className="grid gap-2">
            <div className="relative flex min-h-64 items-center justify-center rounded bg-black/90">
              <img src={fileUrl(current.id)} alt={current.name ?? ""} className="max-h-[70vh] max-w-full object-contain" />
              {photos.length > 1 && (
                <>
                  <button type="button" aria-label="Previous photo" onClick={() => go(-1)} className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-white/80 p-1.5 hover:bg-white">
                    <ChevronLeft className="size-5" />
                  </button>
                  <button type="button" aria-label="Next photo" onClick={() => go(1)} className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-white/80 p-1.5 hover:bg-white">
                    <ChevronRight className="size-5" />
                  </button>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {i + 1} of {photos.length} · {fileSize(current.size)} · {current.by ? `${current.by}, ` : ""}
                {dateTime(current.at)}
                {current.description && <span className="block text-foreground">{current.description}</span>}
              </span>
              <span className="flex gap-2">
                <a className="inline-flex items-center gap-1 text-brand hover:underline" href={fileUrl(current.id)} target="_blank" rel="noopener">
                  <ExternalLink className="size-3.5" /> Open
                </a>
                <a className="inline-flex items-center gap-1 text-brand hover:underline" href={fileUrl(current.id)} download={current.name ?? "photo"}>
                  <Download className="size-3.5" /> Download
                </a>
              </span>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ---------- the panel ----------

export function AttachmentsView({
  files,
  uploads = [],
  loading,
  error,
  notice,
  canUpload = true,
  canMain = false,
  onFiles,
  onDismiss,
  onRename,
  onDelete,
  onMain,
  title = "Photos & documents",
}: {
  files: FileRow[];
  uploads?: UploadRow[];
  loading?: boolean;
  error?: string | null;
  /** a message for the whole panel: "File storage isn't set up yet: …" */
  notice?: string | null;
  canUpload?: boolean;
  /** photos may become the record's main photo (vehicles, contacts, parts) */
  canMain?: boolean;
  onFiles?: (files: File[]) => void;
  onDismiss?: (key: string) => void;
  onRename?: (row: FileRow, name: string, description: string) => Answer;
  onDelete?: (row: FileRow) => Answer;
  onMain?: (row: FileRow) => Answer;
  title?: string;
}) {
  const photos = files.filter((f) => f.kind === "photo");
  const docs = files.filter((f) => f.kind !== "photo");
  const [tab, setTab] = useState<"photos" | "documents">(photos.length === 0 && docs.length > 0 ? "documents" : "photos");
  const [viewing, setViewing] = useState<FileRow | null>(null);
  const [over, setOver] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const shown = tab === "photos" ? photos : docs;
  const take = (list: FileList | null) => {
    if (list && list.length > 0) onFiles?.(Array.from(list));
  };

  let body: ReactNode;
  if (error) body = <ErrorNote message={error} />;
  else if (loading && files.length === 0) body = <Loading label="Loading files…" />;
  else if (shown.length === 0 && uploads.length === 0) body = <Empty>{tab === "photos" ? "No photos yet." : "No documents yet."}</Empty>;
  else
    body =
      tab === "photos" ? (
        <ul className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-4 xl:grid-cols-6">
          {photos.map((f) => (
            <li key={f.id} className="group relative overflow-hidden rounded-md border border-border">
              <button type="button" className="block w-full" onClick={() => openFile(f, setViewing)} aria-label={`Open ${f.name ?? "photo"}`}>
                <FileThumb row={f} className="aspect-[4/3] w-full rounded-none" />
              </button>
              <div className="flex items-start justify-between gap-1 p-1.5">
                <div className="min-w-0 text-xs">
                  <div className="truncate font-medium" title={f.name ?? undefined}>
                    {f.name ?? "Photo"}
                  </div>
                  <div className="truncate text-muted-foreground">
                    {fileSize(f.size)} · {f.by ?? "Imported"}, {dateTime(f.at)}
                  </div>
                </div>
                <FileMenu row={f} canMain={canMain} onRename={onRename} onDelete={onDelete} onMain={onMain} />
              </div>
              {f.isMain && (
                <Badge tone="info" className="absolute top-1.5 left-1.5">
                  <Star className="mr-1 size-3" /> Main photo
                </Badge>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <ul className="divide-y divide-border">
          {docs.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-3 py-2">
              <button type="button" onClick={() => openFile(f, setViewing)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <FileThumb row={f} className="size-9" />
                <span className="min-w-0">
                  <span className="block truncate font-medium text-brand">{f.name ?? "File"}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {FAMILY_LABEL[fileFamily(f.contentType)]} · {fileSize(f.size)} · {f.by ?? "Imported"}, {dateTime(f.at)}
                    {f.description ? ` · ${f.description}` : ""}
                  </span>
                </span>
              </button>
              <FileMenu row={f} canMain={false} onRename={onRename} onDelete={onDelete} />
            </li>
          ))}
        </ul>
      );

  return (
    <div
      className={cn("relative", over && "ring-2 ring-brand")}
      onDragOver={(e) => {
        if (!canUpload || !onFiles) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        if (!canUpload || !onFiles) return;
        e.preventDefault();
        setOver(false);
        take(e.dataTransfer.files);
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 pt-2.5">
        <Tabs value={tab} onValueChange={(v) => setTab(v as "photos" | "documents")}>
          <TabsList className="border-0">
            <TabsTrigger value="photos">Photos ({photos.length})</TabsTrigger>
            <TabsTrigger value="documents">Documents ({docs.length})</TabsTrigger>
          </TabsList>
        </Tabs>
        {canUpload && onFiles && (
          <div className="flex gap-2 pb-2">
            <input ref={pick} type="file" multiple accept={ACCEPT_ATTR} className="hidden" onChange={(e) => (take(e.target.files), (e.target.value = ""))} />
            <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => (take(e.target.files), (e.target.value = ""))} />
            <Button size="sm" variant="outline" className="sm:hidden" onClick={() => camera.current?.click()}>
              <Camera /> Take photo
            </Button>
            <Button size="sm" variant="outline" onClick={() => pick.current?.click()}>
              <Upload /> Add files
            </Button>
          </div>
        )}
      </div>
      {notice && (
        <p role="alert" className="m-3 rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
          {notice}
        </p>
      )}
      {uploads.length > 0 && (
        <ul className="divide-y divide-border border-b border-border">
          {uploads.map((u) => (
            <li key={u.key} className="grid gap-1 px-3 py-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium">{u.name}</span>
                <span className="flex items-center gap-2 text-muted-foreground">
                  {fileSize(u.size)}
                  {u.error && onDismiss && (
                    <button type="button" className="text-brand hover:underline" onClick={() => onDismiss(u.key)}>
                      Dismiss
                    </button>
                  )}
                </span>
              </div>
              {u.error ? <span role="alert" className="text-red-700">{u.error}</span> : <Progress value={u.progress} />}
            </li>
          ))}
        </ul>
      )}
      {body}
      {canUpload && onFiles && (
        <button
          type="button"
          onClick={() => pick.current?.click()}
          className="m-3 flex w-[calc(100%-1.5rem)] items-center justify-center gap-2 rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground hover:bg-muted/50"
        >
          <Paperclip className="size-3.5" /> Drop files here or click to add (photos, PDF, Office, text; up to 20 MB each)
        </button>
      )}
      <PhotoViewer photos={photos} current={viewing} onChange={setViewing} />
    </div>
  );
}

// ---------- the documents table (/documents) ----------

export function DocumentsTable({
  rows,
  loading,
  error,
  emptyText = "No files match.",
  onOpen,
  onRename,
  onDelete,
}: {
  rows: FileRow[];
  loading?: boolean;
  error?: string | null;
  emptyText?: string;
  onOpen?: (row: FileRow) => void;
  onRename?: (row: FileRow, name: string, description: string) => Answer;
  onDelete?: (row: FileRow) => Answer;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading files…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  return (
    <Table>
      <THead>
        <TR>
          <TH className="w-12" />
          <SortTH column="name">Name</SortTH>
          <SortTH column="kind">Type</SortTH>
          <SortTH column="size" className="text-right">Size</SortTH>
          <SortTH column="subject_label">Attached to</SortTH>
          <SortTH column="uploaded_by_name">Uploaded by</SortTH>
          <SortTH column="uploaded_at">Uploaded</SortTH>
          <TH className="w-10" />
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => {
          const path = subjectPath(r.subjectType, r.subjectId);
          return (
            <TR key={r.id} className="cursor-pointer hover:bg-muted/60" onClick={() => onOpen?.(r)}>
              <TD>
                <FileThumb row={r} className="size-9" />
              </TD>
              <TD className="max-w-72">
                <div className="truncate font-medium text-brand" title={r.name ?? undefined}>
                  {r.name ?? "File"}
                </div>
                {r.description && <div className="truncate text-xs text-muted-foreground">{r.description}</div>}
              </TD>
              <TD className="whitespace-nowrap">{r.kind === "photo" ? "Photo" : FAMILY_LABEL[fileFamily(r.contentType)]}</TD>
              <TD className="text-right whitespace-nowrap tabular-nums">{fileSize(r.size)}</TD>
              <TD className="max-w-64" onClick={(e) => e.stopPropagation()}>
                <div className="text-xs text-muted-foreground">{SUBJECT_LABEL[r.subjectType ?? ""] ?? "—"}</div>
                {path ? (
                  <Link to={path} className="block truncate text-brand hover:underline">
                    {r.subjectLabel ?? "Open"}
                  </Link>
                ) : (
                  <span className="block truncate">{r.subjectLabel ?? "—"}</span>
                )}
              </TD>
              <TD className="whitespace-nowrap">{r.by ?? <span className="text-muted-foreground">Imported</span>}</TD>
              <TD className="whitespace-nowrap">{dateTime(r.at)}</TD>
              <TD onClick={(e) => e.stopPropagation()}>
                <FileMenu row={r} onRename={onRename} onDelete={onDelete} />
              </TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}
