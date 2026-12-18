// Contacts (chunk 02): tabs All / Users / No User Access / Archived, quick filters
// Classification and Group, search on name and email; all server-side conditions.
// Keyboard as on the vehicle list: ↑ ↓ move, Enter opens, `/` focuses the search.
import { useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import { Plus, Search } from "lucide-react";
import { canManage, useUser } from "@/auth";
import { contactRow, useDb } from "@/data";
import { PageHeader, QuickFilter } from "@/components/fleet";
import { ContactTable } from "@/components/ContactTable";
import { DataTable, useListKeys, useServerList } from "@/components/DataTable";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const CLASSES = [
  { value: "is_employee", label: "Employee" },
  { value: "is_operator", label: "Operator" },
  { value: "is_technician", label: "Technician" },
];

export const ContactList = observer(() => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const t = params.get("tab");
  const tab = t === "users" || t === "no-access" || t === "archived" ? t : "all";
  const klass = params.get("class") ?? "";
  const group = params.get("group") ?? "";
  const [q, setQ] = useState(params.get("q") ?? "");
  const [selected, setSelected] = useState(0);
  const searchBox = useRef<HTMLInputElement>(null);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
    setSelected(0);
  };

  const where: Record<string, unknown> = { is_archived: tab === "archived" };
  if (tab === "users") where.has_access = true;
  if (tab === "no-access") where.has_access = false;
  if (klass) where[klass] = true;
  if (group) where.group = group;
  const term = q.trim().toLowerCase();
  if (term) where.search_text = { like: term };
  const list = useServerList(db.contacts.where(where), { column: "name", direction: "asc" });
  const rows = list.rows.map(contactRow);
  const groups = useCollection(db.vehicle_groups.all).items;

  useListKeys({
    list,
    count: rows.length,
    selected,
    setSelected,
    search: searchBox,
    onOpen: (i) => navigate(`/contacts/${encodeURIComponent(rows[i]!.id)}`),
  });

  return (
    <div>
      <PageHeader title="Contacts">
        <span className="text-xs text-muted-foreground">{list.exact ? `${list.total} contacts` : ""}</span>
        {canManage(user) && (
          <Button size="sm" asChild>
            <Link to="/contacts/new">
              <Plus /> Add Contact
            </Link>
          </Button>
        )}
      </PageHeader>
      <div className="px-4 md:px-6">
        <Tabs value={tab} onValueChange={(v) => set("tab", v === "all" ? "" : v)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="no-access">No User Access</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2 py-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={searchBox}
              type="search"
              aria-label="Search name or email"
              placeholder="Search name or email  ( / )"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setSelected(0);
              }}
              className="h-8 w-full rounded-md border border-border bg-card pr-2 pl-8 text-[13px]"
            />
          </div>
          <QuickFilter label="Classification" value={klass} onChange={(v) => set("class", v)} options={CLASSES} />
          <QuickFilter
            label="Group"
            value={group}
            onChange={(v) => set("group", v)}
            options={groups.map((g) => ({ value: g.id, label: g.path ?? g.name ?? g.id }))}
          />
        </div>
      </div>
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="contacts">
          <ContactTable
            rows={rows}
            loading={!list.settled}
            error={list.error}
            selected={selected}
            onSelect={setSelected}
            onOpen={(r) => navigate(`/contacts/${encodeURIComponent(r.id)}`)}
            emptyText={tab === "archived" ? "No archived contacts." : "No contacts match these filters."}
          />
        </DataTable>
      </div>
      <p className="hidden px-6 py-3 text-xs text-muted-foreground md:block">↑ ↓ to move, Enter to open, / to search, PgUp / PgDn to turn the page</p>
    </div>
  );
});
