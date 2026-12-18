// "Add meter entry": a small form; the server checks the reading and answers in plain words.
import { useState, type FormEvent } from "react";
import { Gauge } from "lucide-react";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { Input, Label } from "./ui/input";

export interface MeterInput {
  date: string;
  value: number;
  void?: boolean;
  note?: string;
}

const today = () => new Date().toISOString().slice(0, 10);

export function AddMeterEntryDialog({
  unit,
  current,
  onSubmit,
  open: openProp,
  onOpenChange,
}: {
  unit: string | null;
  current: number | null;
  onSubmit: (input: MeterInput) => Promise<string | null>;
  /** Controlled from outside (the vehicle's "Add ▾" menu): no trigger button is drawn. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = (o: boolean) => (onOpenChange ? onOpenChange(o) : setOwnOpen(o));
  const [when, setWhen] = useState(today());
  const [value, setValue] = useState("");
  const [isVoid, setVoid] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n = Number(value.replace(",", "."));
    if (!value || Number.isNaN(n)) return setError("Enter the reading as a number");
    setBusy(true);
    setError(null);
    const problem = await onSubmit({ date: when, value: n, void: isVoid, note: note || undefined });
    setBusy(false);
    if (problem) return setError(problem);
    setOpen(false);
    setValue("");
    setNote("");
    setVoid(false);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (setOpen(o), setError(null))}>
      {openProp === undefined && (
        <DialogTrigger asChild>
          <Button size="sm">
            <Gauge /> Add meter entry
          </Button>
        </DialogTrigger>
      )}
      <DialogContent title="Add Meter Entry">
        <form onSubmit={submit} className="grid gap-3">
          <div className="grid gap-1">
            <Label htmlFor="me-date">Date</Label>
            <Input id="me-date" type="date" value={when} max={today()} onChange={(e) => setWhen(e.target.value)} required />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="me-value">Reading ({unit === "hr" ? "hours" : "km"})</Label>
            <Input
              id="me-value"
              inputMode="decimal"
              autoFocus
              placeholder={current != null ? `Last: ${current}` : undefined}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="me-note">Note</Label>
            <Input id="me-note" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={isVoid} onChange={(e) => setVoid(e.target.checked)} />
            Void (keep it for the record, don't count it)
          </label>
          {error && (
            <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save reading"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
