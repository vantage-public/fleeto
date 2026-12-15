// Small shared pieces: status dot, vehicle mark, list states, quick-filter select.
import { useState, type ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2, Truck } from "lucide-react";
import { cn } from "@/lib/utils";
import { initials, statusColor } from "@/lib/format";
import { Button } from "./ui/button";
import { Dialog, DialogContent } from "./ui/dialog";

export function StatusDot({ name, color }: { name: string | null | undefined; color: string | null | undefined }) {
  if (!name) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span className="size-2 shrink-0 rounded-full" style={{ background: statusColor(color) }} aria-hidden />
      {name}
    </span>
  );
}

// chunk 11: a record's main photo (an attachment id) through the media routes: its thumbnail,
// else the original, else the fallback (no photo, or the file can't be read).
export function RecordPhoto({ photo, className, fallback }: { photo: string | null | undefined; className: string; fallback: ReactNode }) {
  const [failed, setFailed] = useState<{ photo: string | null | undefined; step: number }>({ photo, step: 0 });
  const step = failed.photo === photo ? failed.step : 0;
  if (!photo || step > 1) return <>{fallback}</>;
  const src = (step === 0 ? "/media/thumbs/" : "/media/files/") + photo;
  return <img src={src} alt="" className={cn("shrink-0 object-cover", className)} onError={() => setFailed({ photo, step: step + 1 })} />;
}

// A vehicle's photo, or its initials (Fleeto never loads anything from Fleetio at run time).
export function VehicleMark({ name, size = "sm", photo }: { name: string | null | undefined; size?: "sm" | "lg"; photo?: string | null }) {
  const box = size === "sm" ? "size-8 text-[11px]" : "size-16 text-lg";
  return (
    <RecordPhoto
      photo={photo}
      className={cn("rounded-md bg-muted", box)}
      fallback={
        <span className={cn("inline-flex shrink-0 items-center justify-center rounded-md bg-brand/10 font-semibold text-brand", box)} aria-hidden>
          {name ? initials(name) : <Truck className="size-4" />}
        </span>
      }
    />
  );
}

// chunk 02: a person's photo, or their initials in a round mark.
export function PersonMark({ name, size = "sm", photo }: { name: string | null | undefined; size?: "sm" | "lg"; photo?: string | null }) {
  const box = size === "sm" ? "size-8 text-[11px]" : "size-16 text-lg";
  return (
    <RecordPhoto
      photo={photo}
      className={cn("rounded-full bg-muted", box)}
      fallback={
        <span className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-slate-200 font-semibold text-slate-700", box)} aria-hidden>
          {initials(name)}
        </span>
      }
    />
  );
}

// chunk 02/03: small tag chips (classifications, vendor kinds).
export function Chips({ items }: { items: string[] }) {
  if (items.length === 0) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {items.map((t) => (
        <span key={t} className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
          {t}
        </span>
      ))}
    </span>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 p-6 text-muted-foreground" role="status">
      <Loader2 className="size-4 animate-spin" /> {label}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 p-10 text-center text-muted-foreground">
      <Inbox className="size-6" />
      {children}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div role="alert" className="m-3 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-red-800">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <span className="break-words">{message}</span>
    </div>
  );
}

export interface Option {
  value: string;
  label: string;
}

export function QuickFilter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (v: string) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "h-8 max-w-44 rounded-md border border-border bg-card px-2 text-[13px]",
        value ? "border-brand text-brand" : "text-muted-foreground",
      )}
    >
      <option value="">{label}: all</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

// A destructive step asks first: the title names the record, the confirm button is red and says
// what it does. `onConfirm` returns an error message to show, or null when done.
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  keepLabel = "Cancel",
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  keepLabel?: string;
  onConfirm: () => Promise<string | null>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && (setError(null), onClose())}>
      <DialogContent title={title}>
        {children && <div className="text-[13px] text-muted-foreground">{children}</div>}
        {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => (setError(null), onClose())}>
            {keepLabel}
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const problem = await onConfirm();
              setBusy(false);
              setError(problem);
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-3 md:px-6">
      <h1 className="text-lg font-semibold">{title}</h1>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
