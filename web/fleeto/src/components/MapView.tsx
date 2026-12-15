// A small map (chunk 03): Leaflet with OpenStreetMap tiles, no key and no account (Q-03-1).
// Shows a pin, an optional geofence circle or Fleetio polygon, and with `onPick` a click sets
// the pin ("Pick on map"). No geocoding: coordinates are typed, imported or picked.
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface LatLng {
  lat: number;
  lng: number;
}

const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const EUROPE: LatLng = { lat: 54.5, lng: 15 };

/** Fleetio's polygon_coordinates as kept on import (JSON text), as Leaflet points. */
export function polygonPoints(json: string | null | undefined): [number, number][] | null {
  if (!json) return null;
  try {
    const raw = JSON.parse(json) as unknown;
    const list = Array.isArray(raw) ? raw : [];
    const pts = list.flatMap((p): [number, number][] => {
      if (Array.isArray(p) && p.length >= 2) return [[Number(p[0]), Number(p[1])]];
      if (p && typeof p === "object" && "lat" in p) {
        const o = p as { lat: number; lng?: number; lon?: number };
        return [[Number(o.lat), Number(o.lng ?? o.lon)]];
      }
      return [];
    });
    return pts.length >= 3 ? pts : null;
  } catch {
    return null;
  }
}

export function MapView({
  point,
  radius,
  polygon,
  onPick,
  className = "h-64",
}: {
  point: LatLng | null;
  radius?: number | null;
  polygon?: [number, number][] | null;
  onPick?: (p: LatLng) => void;
  className?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { scrollWheelZoom: false, attributionControl: true });
    L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) => pick.current?.({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }));
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const brand = "#0f766e";
    if (polygon) {
      const poly = L.polygon(polygon, { color: brand, weight: 2, fillOpacity: 0.15 }).addTo(g);
      m.fitBounds(poly.getBounds(), { maxZoom: 17 });
    }
    if (point) {
      L.circleMarker([point.lat, point.lng], { radius: 7, color: "white", weight: 2, fillColor: brand, fillOpacity: 1 }).addTo(g);
      if (radius && !polygon) {
        L.circle([point.lat, point.lng], { radius, color: brand, weight: 2, fillOpacity: 0.12 }).addTo(g);
        // bounds from the centre and radius: a circle's own getBounds needs a map with a view
        m.fitBounds(L.latLng(point.lat, point.lng).toBounds(radius * 2), { maxZoom: 17 });
      } else if (!polygon) m.setView([point.lat, point.lng], 15);
    } else if (!polygon) m.setView([EUROPE.lat, EUROPE.lng], 4);
  }, [point?.lat, point?.lng, radius, polygon]);

  return (
    <div
      ref={el}
      className={`${className} w-full overflow-hidden rounded-md border border-border ${onPick ? "cursor-crosshair" : ""}`}
      role="img"
      aria-label={point ? `Map at ${point.lat}, ${point.lng}` : "Map"}
    />
  );
}
