// Add / edit fuel entry, phone first: one column, numeric keypads, the driver's vehicle preselected.
// Any two of litres, price per litre and total; the server computes the third and checks the
// odometer against the vehicle's readings, and its refusal shows here.
import { useState, type FormEvent } from "react";
import { completeAmounts, eur2, eur3 } from "@/lib/fuel";
import { date, meter as fmtMeter, toLocalInput, fromLocalInput } from "@/lib/format";
import type { Option } from "./fleet";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/input";

export interface VehicleOption extends Option {
  unit: string | null;
  meter: number | null;
  meterDate: string | null;
  fuelType: string | null;
}

export interface FuelValues {
  vehicle: string;
  date: string; // datetime-local
  meter: string;
  meter_void: boolean;
  volume: string;
  price_per_litre: string;
  total: string;
  fuel_type: string;
  vendor: string;
  reference: string;
  is_partial: boolean;
  is_reset: boolean;
  is_personal: boolean;
  comment: string;
}

export const emptyFuel = (vehicle = ""): FuelValues => ({
  vehicle,
  date: toLocalInput(new Date().toISOString()),
  meter: "",
  meter_void: false,
  volume: "",
  price_per_litre: "",
  total: "",
  fuel_type: "",
  vendor: "",
  reference: "",
  is_partial: false,
  is_reset: false,
  is_personal: false,
  comment: "",
});

/** What save_fuel_entry receives. */
export function fuelArgs(v: FuelValues) {
  const n = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(",", ".")));
  const s = (x: string) => (x.trim() === "" ? undefined : x.trim());
  return {
    vehicle: v.vehicle,
    date: fromLocalInput(v.date),
    meter: n(v.meter),
    meter_void: v.meter_void,
    volume: n(v.volume),
    price_per_litre: n(v.price_per_litre),
    total: n(v.total),
    fuel_type: s(v.fuel_type),
    vendor: s(v.vendor),
    reference: s(v.reference),
    is_partial: v.is_partial,
    is_reset: v.is_reset,
    is_personal: v.is_personal,
    comment: s(v.comment),
  };
}

/** The form's id, so the page header's "Save Fuel Entry" (Fleetio's place) submits it too. */
export const FUEL_FORM = "fuel-entry-form";

export function FuelEntryForm({
  initial,
  vehicles,
  fuelTypes,
  vendors,
  editing = false,
  onSubmit,
  onCancel,
}: {
  initial: FuelValues;
  vehicles: VehicleOption[];
  fuelTypes: Option[];
  vendors: Option[];
  editing?: boolean;
  /** resolves to an error message, or null when saved */
  onSubmit: (v: FuelValues, again: boolean) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [v, setV] = useState<FuelValues>(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const set = <K extends keyof FuelValues>(k: K, value: FuelValues[K]) => setV((x) => ({ ...x, [k]: value }));
  const vehicle = vehicles.find((o) => o.value === v.vehicle);
  const unit = vehicle?.unit === "hr" ? "hours" : "km";
  const a = completeAmounts(v.volume, v.price_per_litre, v.total);

  async function submit(e: FormEvent, again = false) {
    e.preventDefault();
    if (!v.vehicle) return setError("Pick a vehicle");
    if (a.error) return setError(a.error);
    setBusy(true);
    setError(null);
    const problem = await onSubmit(v, again);
    setBusy(false);
    if (problem) return setError(problem);
    if (again) {
      setSaved("Saved. Add the next one.");
      setV({ ...emptyFuel(v.vehicle), vendor: v.vendor, fuel_type: v.fuel_type });
    }
  }

  return (
    <form id={FUEL_FORM} onSubmit={(e) => void submit(e)} className="grid max-w-xl gap-4">
      <div className="grid gap-1">
        <Label htmlFor="fe-vehicle">Vehicle *</Label>
        <select
          id="fe-vehicle"
          value={v.vehicle}
          onChange={(e) => set("vehicle", e.target.value)}
          className="h-10 rounded-md border border-border bg-card px-2 md:h-9"
          required
        >
          <option value="">Pick a vehicle</option>
          {vehicles.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1">
        <Label htmlFor="fe-date">Date and time *</Label>
        <Input id="fe-date" type="datetime-local" value={v.date} onChange={(e) => set("date", e.target.value)} required />
      </div>
      <div className="grid gap-1">
        <Label htmlFor="fe-meter">Odometer ({unit})</Label>
        <Input id="fe-meter" inputMode="decimal" value={v.meter} onChange={(e) => set("meter", e.target.value)} />
        {vehicle && (
          <span className="text-xs text-muted-foreground">
            Last: {fmtMeter(vehicle.meter, vehicle.unit)}
            {vehicle.meterDate ? ` (${date(vehicle.meterDate)})` : ""}
          </span>
        )}
        <label className="flex items-center gap-2 text-[13px]">
          <input type="checkbox" checked={v.meter_void} onChange={(e) => set("meter_void", e.target.checked)} />
          The odometer reading is wrong (void)
        </label>
      </div>
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-1 text-xs text-muted-foreground">Any two of these; the third is worked out.</legend>
        <div className="grid gap-1">
          <Label htmlFor="fe-volume">Litres *</Label>
          <Input id="fe-volume" inputMode="decimal" value={v.volume} placeholder={a.volume != null && !v.volume ? String(a.volume) : ""} onChange={(e) => set("volume", e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="fe-price">Price per litre (€)</Label>
          <Input id="fe-price" inputMode="decimal" value={v.price_per_litre} placeholder={a.price != null && !v.price_per_litre ? eur3(a.price) : ""} onChange={(e) => set("price_per_litre", e.target.value)} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="fe-total">Total (€)</Label>
          <Input id="fe-total" inputMode="decimal" value={v.total} placeholder={a.total != null && !v.total ? eur2(a.total) : ""} onChange={(e) => set("total", e.target.value)} />
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1">
          <Label htmlFor="fe-type">Fuel type</Label>
          <select id="fe-type" value={v.fuel_type} onChange={(e) => set("fuel_type", e.target.value)} className="h-10 rounded-md border border-border bg-card px-2 md:h-9">
            <option value="">{vehicle?.fuelType ? "The vehicle's fuel type" : "—"}</option>
            {fuelTypes.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor="fe-vendor">Vendor</Label>
          <select id="fe-vendor" value={v.vendor} onChange={(e) => set("vendor", e.target.value)} className="h-10 rounded-md border border-border bg-card px-2 md:h-9">
            <option value="">—</option>
            {vendors.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid gap-1">
        <Label htmlFor="fe-ref">Reference</Label>
        <Input id="fe-ref" value={v.reference} placeholder="e.g. invoice number, transaction ID" onChange={(e) => set("reference", e.target.value)} />
      </div>
      <fieldset className="grid gap-2 text-[13px]">
        <legend className="mb-1 text-xs text-muted-foreground">
          Flag personal use, a partial fill-up for accurate economy, or reset usage after a missed entry.
        </legend>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={v.is_personal} onChange={(e) => set("is_personal", e.target.checked)} /> Personal
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={v.is_partial} onChange={(e) => set("is_partial", e.target.checked)} /> Partial fill-up (tank not filled up to full)
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={v.is_reset} onChange={(e) => set("is_reset", e.target.checked)} /> Reset usage (an earlier fill-up wasn't recorded)
        </label>
      </fieldset>
      {!editing && (
        <div className="grid gap-1">
          <Label htmlFor="fe-comment">Comment</Label>
          <textarea id="fe-comment" rows={2} value={v.comment} placeholder="Add an optional comment" onChange={(e) => set("comment", e.target.value)} className="rounded-md border border-border bg-card p-2 text-[13px]" />
        </div>
      )}
      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
          {error}
        </p>
      )}
      {saved && !error && <p className="text-xs text-green-700">{saved}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        {!editing && (
          <Button type="button" variant="outline" disabled={busy} onClick={(e) => void submit(e as unknown as FormEvent, true)}>
            Save &amp; add another
          </Button>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save Fuel Entry"}
        </Button>
      </div>
    </form>
  );
}
