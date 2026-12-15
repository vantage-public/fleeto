// The place form (chunk 03): name, description, address text, coordinates typed or picked on
// the map, and the geofence radius (100 / 200 / 500 / 1000 m or any value).
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { Input, Label } from "./ui/input";
import { MapView } from "./MapView";

export interface PlaceValues {
  name: string;
  description: string;
  address: string;
  latitude: string;
  longitude: string;
  radius_m: string;
}

export const emptyPlace: PlaceValues = { name: "", description: "", address: "", latitude: "", longitude: "", radius_m: "200" };

const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));

/** The form's id: the page header's Save button submits it. */
export const PLACE_FORM = "place-form";

export function PlaceForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial: PlaceValues;
  onSubmit: (values: PlaceValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof PlaceValues, value: string) => setV((p) => ({ ...p, [k]: value }));
  const lat = num(v.latitude);
  const lng = num(v.longitude);
  const radius = num(v.radius_m);
  const point = useMemo(
    () => (lat != null && lng != null && !Number.isNaN(lat) && !Number.isNaN(lng) ? { lat, lng } : null),
    [lat, lng],
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!v.name.trim()) return setError("Enter the place's name");
    if (!point) return setError("Enter the place's latitude and longitude, or pick it on the map");
    if (radius == null || Number.isNaN(radius)) return setError("Enter the geofence radius in metres");
    setBusy(true);
    setError(null);
    const problem = await onSubmit(v);
    setBusy(false);
    if (problem) setError(problem);
  }

  return (
    <form id={PLACE_FORM} onSubmit={submit} className="grid max-w-3xl gap-4">
      <Card>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1 sm:col-span-2">
            <Label htmlFor="p-name">Name *</Label>
            <Input id="p-name" value={v.name} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div className="grid gap-1 sm:col-span-2">
            <Label htmlFor="p-desc">Description</Label>
            <Input id="p-desc" value={v.description} onChange={(e) => set("description", e.target.value)} />
          </div>
          <p className="text-[11px] text-muted-foreground sm:col-span-2">
            Adding a location: type the latitude and longitude, or click the map to place the pin.
          </p>
          <div className="grid gap-1 sm:col-span-2">
            <Label htmlFor="p-address">Address</Label>
            <Input id="p-address" value={v.address} onChange={(e) => set("address", e.target.value)} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="p-lat">Latitude *</Label>
            <Input id="p-lat" value={v.latitude} onChange={(e) => set("latitude", e.target.value)} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="p-lng">Longitude *</Label>
            <Input id="p-lng" value={v.longitude} onChange={(e) => set("longitude", e.target.value)} />
          </div>
          <div className="grid gap-1 sm:col-span-2">
            <Label htmlFor="p-radius">Geofence Radius (metres) *</Label>
            <Input id="p-radius" list="p-radius-options" inputMode="numeric" value={v.radius_m} onChange={(e) => set("radius_m", e.target.value)} />
            <datalist id="p-radius-options">
              {[100, 200, 500, 1000].map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
            <p className="text-[11px] text-muted-foreground">
              The geofence radius decides which location entries belong to this place (with telematics).
            </p>
          </div>
          <div className="sm:col-span-2">
            <MapView
              point={point}
              radius={radius != null && !Number.isNaN(radius) ? radius : null}
              onPick={(p) => setV((o) => ({ ...o, latitude: String(p.lat), longitude: String(p.lng) }))}
            />
          </div>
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
          {busy ? "Saving…" : "Save Place"}
        </Button>
      </div>
    </form>
  );
}
