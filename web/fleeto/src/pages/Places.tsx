// Places (chunk 03): list (name, address, radius; search), profile with the map and the
// geofence circle or Fleetio's polygon, new and edit through save_place. Location entries
// come with telematics.
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { observer, useRecord } from "@vantage-ui/client/react";
import { ArrowLeft, Eye, MapPin, Pencil, Plus, Search } from "lucide-react";
import { RowMenuCell } from "@/components/ui/menu";
import { canManage, useUser } from "@/auth";
import { cn } from "@/lib/utils";
import { dateTime } from "@/lib/format";
import { useDb } from "@/data";
import type { Places } from "@/vantage.gen";
import { Empty, ErrorNote, Loading, PageHeader } from "@/components/fleet";
import { MapView, polygonPoints } from "@/components/MapView";
import { PLACE_FORM, PlaceForm, emptyPlace, type PlaceValues } from "@/components/PlaceForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { DataTable, SortTH, useServerList } from "@/components/DataTable";

export const PlaceList = observer(() => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const searchBox = useRef<HTMLInputElement>(null);
  const term = q.trim().toLowerCase();
  const list = useServerList(db.places.where(term ? { search_text: { like: term } } : {}), { column: "name", direction: "asc" });
  const rows = list.rows;
  const open = (p: Places) => navigate(`/places/${encodeURIComponent(p.id)}`);
  return (
    <div>
      <PageHeader title="Places">
        {canManage(user) && (
          <Button size="sm" asChild>
            <Link to="/places/new">
              <Plus /> Add Place
            </Link>
          </Button>
        )}
      </PageHeader>
      <div className="px-4 pb-3 md:px-6">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={searchBox}
            type="search"
            aria-label="Search name or address"
            placeholder="Search name or address  ( / )"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-8 w-full rounded-md border border-border bg-card pr-2 pl-8 text-[13px]"
          />
        </div>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="places" search={searchBox} onOpen={open}>
        {list.error ? (
          <ErrorNote message={list.error} />
        ) : !list.settled && rows.length === 0 ? (
          <Loading label="Loading places…" />
        ) : rows.length === 0 ? (
          <Empty>No places yet. A place is a depot, yard or site with a geofence.</Empty>
        ) : (
          <Table>
            <THead>
              <TR>
                <SortTH column="name">Name</SortTH>
                <SortTH column="address" className="hidden sm:table-cell">Address</SortTH>
                <SortTH column="radius_m" className="text-right">Geofence</SortTH>
                <TH className="w-10">
                  <span className="sr-only">Actions</span>
                </TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((p) => (
                <TR key={p.id} className="cursor-pointer hover:bg-muted/60" onClick={() => open(p)}>
                  <TD>
                    <span className="inline-flex items-center gap-2 font-medium text-brand">
                      <MapPin className="size-3.5" /> {p.name}
                    </span>
                    <div className="truncate text-xs text-muted-foreground sm:hidden">{p.address}</div>
                  </TD>
                  <TD className={cn("hidden max-w-96 truncate sm:table-cell")}>{p.address ?? "—"}</TD>
                  <TD className="text-right whitespace-nowrap tabular-nums">{p.polygon ? "Polygon" : `${p.radius_m ?? 200} m`}</TD>
                  {/* Fleetio: View, Edit, Delete (Delete comes with part 2: no delete_place action yet) */}
                  <RowMenuCell
                    label={`Actions for ${p.name ?? "place"}`}
                    items={[
                      { label: "View", icon: Eye, to: `/places/${encodeURIComponent(p.id)}` },
                      canManage(user) && { label: "Edit", icon: Pencil, to: `/places/${encodeURIComponent(p.id)}/edit` },
                    ]}
                  />
                </TR>
              ))}
            </TBody>
          </Table>
        )}
        </DataTable>
      </div>
    </div>
  );
});

export const PlaceProfile = observer(() => {
  const { id = "" } = useParams();
  const db = useDb();
  const user = useUser();
  const ref = useMemo(() => db.places.ref(id), [db, id]);
  const { value: p, status, error } = useRecord(ref);
  const point = useMemo(() => (p?.latitude != null && p?.longitude != null ? { lat: p.latitude, lng: p.longitude } : null), [p?.latitude, p?.longitude]);
  const polygon = useMemo(() => polygonPoints(p?.polygon), [p?.polygon]);
  if (status === "error") return <ErrorNote message={error ?? "This place can't be opened"} />;
  if (status === "missing") return <ErrorNote message={`No place ${id}`} />;
  if (!p) return <Loading label="Loading place…" />;
  return (
    <div className="p-4 md:p-6">
      <Link to="/places" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Places
      </Link>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">{p.name}</h1>
        {canManage(user) && (
          <Button size="sm" variant="outline" asChild>
            <Link to={`/places/${encodeURIComponent(p.id)}/edit`}>
              <Pencil /> Edit
            </Link>
          </Button>
        )}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-[13px]">
            <div>
              <div className="text-xs text-muted-foreground">Address</div>
              {p.address ?? "—"}
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Description</div>
              {p.description ?? "—"}
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Coordinates</div>
              <span className="tabular-nums">
                {p.latitude}, {p.longitude}
              </span>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Geofence</div>
              {polygon ? "Drawn shape (from Fleetio)" : `${p.radius_m ?? 200} meters`}
            </div>
            <p className="pt-2 text-xs text-muted-foreground">
              Location entries and geofence alerts arrive with a telematics provider.
              {p.source === "fleetio" ? ` Imported from Fleetio (no. ${p.fleetio_id}).` : ""} Updated {dateTime(p.updated_at)}.
            </p>
          </CardContent>
        </Card>
        <MapView point={point} radius={p.radius_m} polygon={polygon} className="h-80" />
      </div>
    </div>
  );
});

function PlaceEditor({ id, initial }: { id?: string; initial: PlaceValues }) {
  const db = useDb();
  const navigate = useNavigate();
  const n = (s: string) => Number(s.replace(",", "."));
  return (
    <PlaceForm
      initial={initial}
      onCancel={() => navigate(id ? `/places/${encodeURIComponent(id)}` : "/places")}
      onSubmit={async (v) => {
        const out = await db.run.save_place
          .start({ ...v, id, latitude: n(v.latitude), longitude: n(v.longitude), radius_m: Math.round(n(v.radius_m)) })
          .done;
        if (!out.ok) return out.error?.message ?? "The place could not be saved";
        const saved = (out.value as { id?: string } | null)?.id ?? id;
        navigate(saved ? `/places/${encodeURIComponent(saved)}` : "/places");
        return null;
      }}
    />
  );
}

const EditPlace = observer(({ id }: { id: string }) => {
  const db = useDb();
  const ref = useMemo(() => db.places.ref(id), [db, id]);
  const rec = useRecord(ref);
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This place can't be opened"} />;
  const p = rec.value;
  if (!p) return <Loading label="Loading place…" />;
  return (
    <div>
      <PageHeader title={`Edit ${p.name ?? "place"}`}>
        <SaveButtons back={`/places/${encodeURIComponent(id)}`} />
      </PageHeader>
      <div className="px-4 md:px-6">
        <PlaceEditor
          id={id}
          initial={{
            name: p.name ?? "",
            description: p.description ?? "",
            address: p.address ?? "",
            latitude: p.latitude != null ? String(p.latitude) : "",
            longitude: p.longitude != null ? String(p.longitude) : "",
            radius_m: String(p.radius_m ?? 200),
          }}
        />
      </div>
    </div>
  );
});

// Fleetio's form header: Cancel · Save Place at the top right (the copy under the form stays).
function SaveButtons({ back }: { back: string }) {
  return (
    <>
      <Button size="sm" variant="outline" asChild>
        <Link to={back}>Cancel</Link>
      </Button>
      <Button size="sm" type="submit" form={PLACE_FORM}>
        Save Place
      </Button>
    </>
  );
}

export function PlaceEdit() {
  const { id } = useParams();
  if (id) return <EditPlace id={id} />;
  return (
    <div>
      <PageHeader title="New Place">
        <SaveButtons back="/places" />
      </PageHeader>
      <div className="px-4 md:px-6">
        <PlaceEditor initial={emptyPlace} />
      </div>
    </div>
  );
}
