// The vendor form (chunk 03): Fleetio's sections and help texts; only the name is required,
// and "Pick on map" sets the coordinates (no geocoding service).
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input, Label } from "./ui/input";
import { COUNTRIES } from "./ContactForm";
import { MapView } from "./MapView";

export interface VendorValues {
  name: string;
  phone: string;
  website: string;
  street_address: string;
  street_address_2: string;
  city: string;
  region: string;
  postal_code: string;
  country: string;
  latitude: string;
  longitude: string;
  contact_name: string;
  contact_phone: string;
  contact_email: string;
  notes: string;
  is_fuel: boolean;
  is_service: boolean;
  is_vehicle: boolean;
  is_charging: boolean;
  is_parts: boolean;
}

export const emptyVendor: VendorValues = {
  name: "", phone: "", website: "", street_address: "", street_address_2: "", city: "", region: "", postal_code: "",
  country: "", latitude: "", longitude: "", contact_name: "", contact_phone: "", contact_email: "", notes: "",
  is_fuel: false, is_service: false, is_vehicle: false, is_charging: false, is_parts: false,
};

export const VENDOR_KINDS = [
  ["is_charging", "Charging", "Allows vendor to be listed on Charging Entries"],
  ["is_fuel", "Fuel", "Allows vendor to be listed on Fuel Entries"],
  ["is_service", "Service", "Allows vendor to be listed on Service Entries and Work Orders"],
  ["is_vehicle", "Vehicle", "Allows vendor to be listed on Vehicle Acquisitions"],
  ["is_parts", "Parts", "Allows vendor to be listed on Purchase Orders"],
] as const;

const coord = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));

/** The form's id: the page header's Save button submits it. */
export const VENDOR_FORM = "vendor-form";

export function VendorForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: VendorValues;
  onSubmit: (values: VendorValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof VendorValues>(k: K, value: VendorValues[K]) => setV((p) => ({ ...p, [k]: value }));
  const lat = coord(v.latitude);
  const lng = coord(v.longitude);
  const point = useMemo(
    () => (lat != null && lng != null && !Number.isNaN(lat) && !Number.isNaN(lng) ? { lat, lng } : null),
    [lat, lng],
  );
  const text = (k: keyof VendorValues, label: string, opts: { type?: string; help?: string; wide?: boolean } = {}) => (
    <div className={opts.wide ? "grid gap-1 sm:col-span-2" : "grid gap-1"}>
      <Label htmlFor={`v-${k}`}>{label}</Label>
      <Input id={`v-${k}`} type={opts.type ?? "text"} value={v[k] as string} onChange={(e) => set(k, e.target.value as never)} />
      {opts.help && <p className="text-[11px] text-muted-foreground">{opts.help}</p>}
    </div>
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!v.name.trim()) return setError("Enter the vendor's name");
    if ((lat != null && Number.isNaN(lat)) || (lng != null && Number.isNaN(lng))) return setError("Enter coordinates as numbers");
    setBusy(true);
    setError(null);
    const problem = await onSubmit(v);
    setBusy(false);
    if (problem) setError(problem);
  }

  return (
    <form id={VENDOR_FORM} onSubmit={submit} className="grid max-w-3xl gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {text("name", "Name *", { wide: true })}
          {text("phone", "Phone", { type: "tel" })}
          {text("website", "Website")}
          {text("street_address", "Address", { wide: true })}
          {text("street_address_2", "Address Line 2", { wide: true })}
          {text("city", "City")}
          {text("region", "State/Province/Region")}
          {text("postal_code", "Zip/Postal Code")}
          <div className="grid gap-1">
            <Label htmlFor="v-country">Country</Label>
            <select
              id="v-country"
              className="h-8 w-full rounded-md border border-border bg-card px-2 text-[13px]"
              value={v.country}
              onChange={(e) => set("country", e.target.value)}
            >
              <option value="">Please select</option>
              {COUNTRIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1 sm:col-span-2">
            <Label htmlFor="v-notes">Notes</Label>
            <textarea
              id="v-notes"
              rows={3}
              className="w-full rounded-md border border-border bg-card p-2 text-[13px]"
              value={v.notes}
              onChange={(e) => set("notes", e.target.value)}
            />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Location</CardTitle>
          <span className="text-[11px] text-muted-foreground">Pick on map: click where the vendor is</span>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {text("latitude", "Latitude")}
          {text("longitude", "Longitude")}
          <div className="sm:col-span-2">
            <MapView point={point} onPick={(p) => setV((o) => ({ ...o, latitude: String(p.lat), longitude: String(p.lng) }))} />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Contact Person</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {text("contact_name", "Contact Name")}
          {text("contact_phone", "Phone", { type: "tel", help: "Contact person's direct line or mobile number" })}
          {text("contact_email", "Email", { type: "email" })}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Classification</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          {VENDOR_KINDS.map(([k, label, help]) => (
            <label key={k} className="flex items-start gap-2 text-[13px]">
              <input type="checkbox" className="mt-0.5" checked={v[k]} onChange={(e) => set(k, e.target.checked)} />
              <span>
                <span className="font-medium">{label}</span>
                <span className="block text-[11px] text-muted-foreground">{help}</span>
              </span>
            </label>
          ))}
        </CardContent>
      </Card>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 pb-6">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save Vendor"}
        </Button>
      </div>
    </form>
  );
}
