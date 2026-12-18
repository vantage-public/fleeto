// "Add Assignment" and "Unassign" (chunk 02). Fleetio's fields and help texts; the server
// checks the overlap, operator and meter rules and answers in plain words, shown in the dialog.
import { useState, type FormEvent, type ReactNode } from "react";
import { UserMinus, UserPlus } from "lucide-react";
import { dateTime, fromLocalInput, meter, toLocalInput } from "@/lib/format";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { Input, Label } from "./ui/input";
import type { Option } from "./fleet";

export interface AssignInput {
  vehicle: string;
  contact: string;
  started_at?: string;
  start_meter?: number;
  ended_at?: string;
  end_meter?: number;
  comment?: string;
  end_current?: boolean;
}

/** The vehicle's current operator, for the "End … at this start" offer. */
export interface VehicleOption extends Option {
  operator?: string | null;
  unit?: string | null;
}

function Field({ id, label, help, children }: { id: string; label: string; help?: string; children: ReactNode }) {
  return (
    <div className="grid gap-1">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {help && <p className="text-[11px] text-muted-foreground">{help}</p>}
    </div>
  );
}

const num = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")));

export function AssignVehicleDialog({
  vehicles,
  contacts,
  vehicle: fixedVehicle,
  contact: fixedContact,
  onSubmit,
  trigger,
  open: openProp,
  onOpenChange,
}: {
  vehicles: VehicleOption[];
  contacts: Option[];
  vehicle?: string;
  contact?: string;
  onSubmit: (input: AssignInput) => Promise<string | null>;
  trigger?: ReactNode;
  /** Controlled from outside (a menu item opens it): no trigger button is drawn. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  const setOpen = (o: boolean) => (onOpenChange ? onOpenChange(o) : setOwnOpen(o));
  const [vehicle, setVehicle] = useState(fixedVehicle ?? "");
  const [contact, setContact] = useState(fixedContact ?? "");
  const [start, setStart] = useState("");
  const [startMeter, setStartMeter] = useState("");
  const [end, setEnd] = useState("");
  const [endMeter, setEndMeter] = useState("");
  const [comment, setComment] = useState("");
  const [endCurrent, setEndCurrent] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const picked = vehicles.find((v) => v.value === vehicle);
  const unit = picked?.unit === "hr" ? "hours" : "km";

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!vehicle || !contact) return setError("Pick the vehicle and the operator");
    const sm = num(startMeter);
    const em = num(endMeter);
    if ((sm != null && Number.isNaN(sm)) || (em != null && Number.isNaN(em))) return setError("Enter odometer readings as numbers");
    setBusy(true);
    setError(null);
    const problem = await onSubmit({
      vehicle,
      contact,
      started_at: fromLocalInput(start),
      start_meter: sm,
      ended_at: fromLocalInput(end),
      end_meter: em,
      comment: comment.trim() || undefined,
      end_current: picked?.operator ? endCurrent : undefined,
    });
    setBusy(false);
    if (problem) return setError(problem);
    setOpen(false);
    setStart("");
    setEnd("");
    setStartMeter("");
    setEndMeter("");
    setComment("");
    if (!fixedVehicle) setVehicle("");
    if (!fixedContact) setContact("");
  }

  const select = "h-8 w-full rounded-md border border-border bg-card px-2 text-[13px]";
  return (
    <Dialog open={open} onOpenChange={(o) => (setOpen(o), setError(null))}>
      {openProp === undefined && (
        <DialogTrigger asChild>
          {trigger ?? (
            <Button size="sm">
              <UserPlus /> Add Assignment
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent title="Add Vehicle Assignment" className="max-h-[90vh] max-w-lg overflow-y-auto">
        <form onSubmit={submit} className="grid gap-3">
          <Field id="as-vehicle" label="Assigned Vehicle *">
            <select id="as-vehicle" className={select} value={vehicle} disabled={!!fixedVehicle} onChange={(e) => setVehicle(e.target.value)}>
              <option value="">Please select</option>
              {vehicles.map((v) => (
                <option key={v.value} value={v.value}>
                  {v.label}
                  {v.operator ? ` (now: ${v.operator})` : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field id="as-contact" label="Operator *">
            <select id="as-contact" className={select} value={contact} disabled={!!fixedContact} onChange={(e) => setContact(e.target.value)}>
              <option value="">Please select</option>
              {contacts.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          {picked?.operator && (
            <label className="flex items-start gap-2 rounded-md bg-amber-50 p-2 text-[13px] text-amber-900">
              <input type="checkbox" className="mt-0.5" checked={endCurrent} onChange={(e) => setEndCurrent(e.target.checked)} />
              <span>
                {picked.label} is assigned to {picked.operator}. End {picked.operator}'s assignment at this start.
              </span>
            </label>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="as-start" label="Start Date/Time" help="When assignment starts. Leave blank if assignment has always existed.">
              <Input id="as-start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            {vehicle && (
              <Field id="as-sm" label={`Starting Odometer (${unit})`} help="Odometer reading when assignment started.">
                <Input id="as-sm" inputMode="decimal" value={startMeter} onChange={(e) => setStartMeter(e.target.value)} />
              </Field>
            )}
            <Field id="as-end" label="End Date/Time" help="When does this assignment end? Can be past or future.">
              <Input id="as-end" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
            </Field>
            {vehicle && (
              <Field id="as-em" label={`Ending Odometer (${unit})`}>
                <Input id="as-em" inputMode="decimal" value={endMeter} onChange={(e) => setEndMeter(e.target.value)} />
              </Field>
            )}
          </div>
          <Field id="as-comment" label="Comment">
            <textarea
              id="as-comment"
              rows={2}
              className="w-full rounded-md border border-border bg-card p-2 text-[13px]"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </Field>
          {error && (
            <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || !vehicle || !contact}>
              {busy ? "Saving…" : "Save Assignment"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export interface UnassignInput {
  ended_at?: string;
  end_meter?: number;
  comment?: string;
}

export function UnassignDialog({
  vehicleName,
  operator,
  start,
  startMeter,
  unit,
  currentMeter,
  open,
  onOpenChange,
  onSubmit,
}: {
  vehicleName: string | null;
  operator: string | null;
  start: string | null;
  startMeter: number | null;
  unit: string | null;
  currentMeter?: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: UnassignInput) => Promise<string | null>;
}) {
  const [end, setEnd] = useState(toLocalInput(new Date()));
  const [endMeter, setEndMeter] = useState("");
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const em = num(endMeter);
    if (em != null && Number.isNaN(em)) return setError("Enter the odometer reading as a number");
    setBusy(true);
    setError(null);
    const problem = await onSubmit({ ended_at: fromLocalInput(end), end_meter: em, comment: comment.trim() || undefined });
    setBusy(false);
    if (problem) return setError(problem);
    onOpenChange(false);
    setEndMeter("");
    setComment("");
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (onOpenChange(o), setError(null), o && setEnd(toLocalInput(new Date())))}>
      <DialogContent title={`Unassign Operator From ${vehicleName ?? "vehicle"}`}>
        <form onSubmit={submit} className="grid gap-3">
          <p className="text-[13px] text-muted-foreground">This will immediately end the current vehicle assignment.</p>
          <dl className="grid grid-cols-[8rem_1fr] gap-1 text-[13px]">
            <dt className="text-muted-foreground">Operator</dt>
            <dd>{operator ?? "—"}</dd>
            <dt className="text-muted-foreground">Start</dt>
            <dd>{start ? dateTime(start) : "Since always"}</dd>
            <dt className="text-muted-foreground">Starting odometer</dt>
            <dd>{startMeter != null ? meter(startMeter, unit) : "No starting odometer entered"}</dd>
          </dl>
          <Field id="un-end" label="End Date/Time">
            <Input id="un-end" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
          <Field id="un-em" label={`Ending Odometer (${unit === "hr" ? "hours" : "km"})`}>
            <Input
              id="un-em"
              inputMode="decimal"
              placeholder={currentMeter != null ? String(currentMeter) : undefined}
              value={endMeter}
              onChange={(e) => setEndMeter(e.target.value)}
            />
          </Field>
          <Field id="un-comment" label="Comment">
            <textarea
              id="un-comment"
              rows={2}
              className="w-full rounded-md border border-border bg-card p-2 text-[13px]"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </Field>
          {error && (
            <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={busy}>
              <UserMinus /> {busy ? "Unassigning…" : "Unassign"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
