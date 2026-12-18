// The shell: left sidebar with Fleetio's sections in Fleetio's order (only the built ones),
// a top bar with global search over vehicles and the user menu.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import { BarChart3, Bell, ChevronDown, CircleAlert, ClipboardCheck, Database, FileText, Fuel, LayoutDashboard, LogOut, MapPin, Menu, Package, Plus, Search, Settings, Store, Truck, Upload, Users, Wrench, X } from "lucide-react";
import { DropdownButton, type MenuItems } from "./ui/menu";
import { BellButton, NotificationList } from "./Reminders";
import { useMyNotifications, useOpenNotification } from "@/pages/Reminders";
import { cn } from "@/lib/utils";
import { dateTime, vehicleLine } from "@/lib/format";
import { canLogFuel, canManage, canService, isAdmin, signOut, useUser, type User } from "@/auth";
import { useDb, vehicleRow } from "@/data";
import { StatusDot } from "./fleet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dialog";

interface NavItem {
  to: string;
  label: string;
  /** chunk 02: shown to this role only */
  role?: string;
  /** chunk 04: shown to these roles only */
  roles?: string[];
}
interface NavSection {
  label: string;
  icon: typeof Truck;
  items: NavItem[];
  adminOnly?: boolean;
}

const SERVICE_ROLES = ["admin", "manager", "technician"];

// Fleetio's sidebar order (UI parity part 1): Dashboard, Vehicles, Inspections, Issues,
// Reminders, Service, Contacts, Vendors, Parts & Inventory, Fuel & Energy, Places, Documents,
// then Reports and Settings at the foot. Migration is ours (admins), above Reports.
export const NAV: NavSection[] = [
  // chunk 12: the role's home
  { label: "Overview", icon: LayoutDashboard, items: [{ to: "/", label: "Home" }] },
  {
    label: "Vehicles",
    icon: Truck,
    items: [
      { to: "/my-vehicles", label: "My Vehicles", role: "driver" },
      { to: "/vehicles", label: "Vehicle List" },
      { to: "/vehicle-assignments", label: "Vehicle Assignments" },
      { to: "/meter-history", label: "Meter History" },
      { to: "/expenses", label: "Expense History", roles: ["admin", "manager"] },
    ],
  },
  // chunks 02–09, in Fleetio's sidebar order
  {
    label: "Inspections",
    icon: ClipboardCheck,
    items: [
      { to: "/inspections", label: "Inspection History" },
      { to: "/inspections/failures", label: "Item Failures", roles: SERVICE_ROLES },
      { to: "/inspections/schedules", label: "Schedules", roles: SERVICE_ROLES },
      { to: "/inspection-forms", label: "Forms", roles: ["admin", "manager"] },
    ],
  },
  {
    label: "Issues",
    icon: CircleAlert,
    items: [
      { to: "/issues", label: "Issues" },
      { to: "/faults", label: "Faults" },
      { to: "/recalls", label: "Recalls" },
    ],
  },
  // chunks 06/07: drivers see none of these
  {
    label: "Reminders",
    icon: Bell,
    items: [
      { to: "/service-reminders", label: "Service Reminders", roles: SERVICE_ROLES },
      // chunk 08: drivers read vehicle renewals and their own contact renewals
      { to: "/vehicle-renewals", label: "Vehicle Renewals" },
      { to: "/contact-renewals", label: "Contact Renewals" },
    ],
  },
  {
    label: "Service",
    icon: Wrench,
    items: [
      { to: "/my-work-orders", label: "My Work Orders", role: "technician" },
      { to: "/service-history", label: "Service History", roles: SERVICE_ROLES },
      { to: "/work-orders", label: "Work Orders", roles: SERVICE_ROLES },
      { to: "/service-tasks", label: "Service Tasks", roles: SERVICE_ROLES },
      { to: "/service-programs", label: "Service Programs", roles: ["admin", "manager"] },
    ],
  },
  { label: "Contacts", icon: Users, items: [{ to: "/contacts", label: "Contacts" }] },
  { label: "Vendors", icon: Store, items: [{ to: "/vendors", label: "Vendors" }] },
  // chunk 10: drivers see no parts at all
  {
    label: "Parts & Inventory",
    icon: Package,
    items: [
      { to: "/parts", label: "Parts List", roles: SERVICE_ROLES },
      { to: "/part-locations", label: "Part Locations", roles: SERVICE_ROLES },
      { to: "/purchase-orders", label: "Purchase Orders", roles: SERVICE_ROLES },
    ],
  },
  { label: "Fuel & Energy", icon: Fuel, items: [{ to: "/fuel", label: "Fuel History" }] },
  { label: "Places", icon: MapPin, items: [{ to: "/places", label: "Places" }] },
  // chunk 11: every file across records
  { label: "Documents", icon: FileText, items: [{ to: "/documents", label: "Documents" }] },
  {
    label: "Migration",
    icon: Database,
    adminOnly: true,
    items: [
      { to: "/migration", label: "Import from Fleetio" },
      { to: "/cutover", label: "Cut-over Check" },
    ],
  },
  // chunk 13: Fleetio's "Reports ▸ Standard Reports", near the foot
  { label: "Reports", icon: BarChart3, items: [{ to: "/reports", label: "Standard Reports", roles: ["admin", "manager"] }] },
  {
    label: "Settings",
    icon: Settings,
    items: [
      { to: "/settings/groups", label: "Groups" },
      { to: "/settings/statuses", label: "Vehicle Statuses" },
      { to: "/settings/types", label: "Vehicle Types" },
      { to: "/settings/fuel-types", label: "Fuel Types" },
      { to: "/settings/part-categories", label: "Part Categories", roles: SERVICE_ROLES },
      { to: "/settings/part-manufacturers", label: "Part Manufacturers", roles: SERVICE_ROLES },
      // Fleetio keeps Part Locations under Settings ▸ Parts & Inventory
      { to: "/part-locations", label: "Part Locations", roles: SERVICE_ROLES },
    ],
  },
];

export function FleetoMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <svg viewBox="0 0 32 32" className="size-6" aria-hidden>
        <rect width="32" height="32" rx="7" fill="#0f766e" />
        <path d="M9 23V9h13v3.5h-8.5v2.5h7v3.5h-7V23z" fill="white" />
      </svg>
      Fleeto
    </span>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const user = useUser();
  return (
    <nav className="flex h-full flex-col gap-4 overflow-y-auto bg-sidebar px-3 py-4 text-sidebar-foreground">
      <Link to="/" className="px-2 text-white" onClick={onNavigate}>
        <FleetoMark />
      </Link>
      {NAV.filter((s) => (!s.adminOnly || isAdmin(user)) && s.items.some((i) => (!i.role || i.role === user?.role) && (!i.roles || i.roles.includes(user?.role ?? "")))).map((s) => (
        <div key={s.label}>
          <div className="mb-1 flex items-center gap-2 px-2 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
            <s.icon className="size-3.5" /> {s.label}
          </div>
          {s.items.filter((i) => (!i.role || i.role === user?.role) && (!i.roles || i.roles.includes(user?.role ?? ""))).map((i) => (
            <NavLink
              key={i.to}
              to={i.to}
              end={i.to === "/inspections" || i.to === "/"}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  "block rounded-md px-2 py-1.5 pl-7 text-[13px] hover:bg-white/5 hover:text-white",
                  isActive && "bg-white/10 font-medium text-white",
                )
              }
            >
              {i.label}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}

// chunk 10: parts by number, description or manufacturer number; drivers read no parts.
const PartResults = observer(({ q, onPick }: { q: string; onPick: (path: string) => void }) => {
  const db = useDb();
  const parts = useCollection(db.parts.where({ search_text: { like: q }, is_archived: false }).limit(5)).items;
  if (parts.length === 0) return null;
  return (
    <ul className="border-t border-border">
      {parts.map((p) => (
        <li key={p.id}>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(`/parts/${encodeURIComponent(p.id)}`)}
            className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-muted"
          >
            <span className="min-w-0">
              <span className="block truncate font-medium">{p.number ?? "—"}</span>
              <span className="block truncate text-xs text-muted-foreground">{[p.description, p.manufacturer_part_number].filter(Boolean).join(" · ")}</span>
            </span>
            <span className="text-[11px] text-muted-foreground">Part</span>
          </button>
        </li>
      ))}
    </ul>
  );
});

// chunk 02/03: contacts and vendors under the vehicles, each by name (and email / city).
const OtherResults = observer(({ q, onPick }: { q: string; onPick: (path: string) => void }) => {
  const db = useDb();
  const contacts = useCollection(db.contacts.where({ search_text: { like: q }, is_archived: false }).limit(5)).items;
  const vendors = useCollection(db.vendors.where({ search_text: { like: q }, is_archived: false }).limit(5)).items;
  // chunk 05: issues by number or summary ("#12", "brake")
  const issues = useCollection(db.issues.where({ search_text: { like: q } }).sort("number", "desc").limit(5)).items;
  // chunk 06: work orders by number, vehicle or invoice ("#103"); drivers read none
  const workOrders = useCollection(db.work_orders.where({ search_text: { like: q } }).sort("number", "desc").limit(5)).items;
  // chunk 09: submitted inspections by vehicle, form or failed item ("bsa104 lights")
  const inspections = useCollection(db.inspections.where({ search_text: { like: q }, status: "submitted" }).sort("submitted_at", "desc").limit(5)).items;
  const item = (key: string, path: string, title: string | null, sub: string | null, kind: string) => (
    <li key={key}>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => onPick(path)}
        className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-muted"
      >
        <span className="min-w-0">
          <span className="block truncate font-medium">{title ?? "—"}</span>
          {sub && <span className="block truncate text-xs text-muted-foreground">{sub}</span>}
        </span>
        <span className="text-[11px] text-muted-foreground">{kind}</span>
      </button>
    </li>
  );
  if (contacts.length + vendors.length + issues.length + workOrders.length + inspections.length === 0) return null;
  return (
    <ul className="border-t border-border">
      {inspections.map((i) => item(i.id, `/inspections/${encodeURIComponent(i.id)}`, `${i["vehicle.name"] ?? ""} · ${i["form.title"] ?? ""}`, `${dateTime(i.submitted_at)}${i.failed_labels ? ` · failed: ${i.failed_labels}` : ""}`, "Inspection"))}
      {workOrders.map((w) => item(w.id, `/work-orders/${encodeURIComponent(w.id)}`, `Work order #${w.number}`, `${w["vehicle.name"] ?? ""} · ${w["status.name"] ?? ""}`, "Work order"))}
      {issues.map((i) => item(i.id, `/issues/${encodeURIComponent(i.id)}`, `#${i.number} ${i.summary ?? ""}`, `${i["vehicle.name"] ?? ""} · ${i.status ?? ""}`, "Issue"))}
      {contacts.map((c) => item(c.id, `/contacts/${encodeURIComponent(c.id)}`, c.name, c.email, "Contact"))}
      {vendors.map((v) => item(v.id, `/vendors/${encodeURIComponent(v.id)}`, v.name, v.full_address, "Vendor"))}
    </ul>
  );
});

const SearchResults = observer(({ q, onPick }: { q: string; onPick: (path: string) => void }) => {
  const db = useDb();
  const role = useUser()?.role;
  const { items, loadState, error } = useCollection(db.vehicles.where({ search_text: { like: q.toLowerCase() } }).limit(8));
  if (error) return <p className="p-3 text-xs text-red-700">{error}</p>;
  if (loadState === "loading" && items.length === 0) return <p className="p-3 text-xs text-muted-foreground">Searching…</p>;
  return (
    <>
    {items.length === 0 && <p className="p-3 text-xs text-muted-foreground">No vehicle matches “{q}”.</p>}
    <ul>
      {items.map((v) => {
        const r = vehicleRow(v);
        return (
          <li key={v.id}>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onPick(`/vehicles/${encodeURIComponent(v.id)}`)}
              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-muted"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{r.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {vehicleLine(r)} · {r.vin ?? "no VIN"} {r.license_plate ? `· ${r.license_plate}` : ""}
                </span>
              </span>
              <StatusDot name={r.statusName} color={r.statusColor} />
            </button>
          </li>
        );
      })}
    </ul>
    {role !== "driver" && <PartResults q={q.toLowerCase()} onPick={onPick} />}
    <OtherResults q={q.toLowerCase()} onPick={onPick} />
    </>
  );
});

function GlobalSearch() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const term = q.trim();
  return (
    <div className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        aria-label="Search vehicles, inspections, work orders, issues, contacts and vendors"
        placeholder="Search vehicles, inspections, issues, contacts…"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => e.key === "Escape" && (e.currentTarget.blur(), setQ(""))}
        className="h-8 w-full rounded-md border border-border bg-muted/50 pr-2 pl-8 text-[13px] focus:bg-card"
      />
      {open && term.length >= 2 && (
        <div className="absolute top-9 right-0 left-0 z-30 max-h-96 overflow-y-auto rounded-md border border-border bg-card shadow-lg">
          <SearchResults
            q={term}
            onPick={(path) => {
              setOpen(false);
              setQ("");
              navigate(path);
            }}
          />
        </div>
      )}
    </div>
  );
}

// chunk 07: the bell. The unread count and the latest 20, live; a click marks one read and opens
// its record.
const NotificationBell = observer(() => {
  const db = useDb();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const latest = useMyNotifications(20);
  const unread = useMyNotifications(100, true).rows.length;
  const openOne = useOpenNotification();
  return (
    <div className="relative">
      <BellButton unread={unread} onClick={() => setOpen(!open)} />
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute top-9 right-0 z-40 w-80 overflow-hidden rounded-md border border-border bg-card shadow-lg">
            <div className="max-h-96 overflow-y-auto">
              <NotificationList
                compact
                rows={latest.rows}
                loading={!latest.settled}
                error={latest.error}
                onOpen={(r) => (setOpen(false), openOne(r))}
                onMarkAll={() => void db.run.mark_notifications_read.start({}).done}
              />
            </div>
            <button type="button" className="block w-full border-t border-border py-2 text-center text-[13px] text-brand hover:bg-muted" onClick={() => (setOpen(false), navigate("/notifications"))}>
              See all
            </button>
          </div>
        </>
      )}
    </div>
  );
});

// Fleetio's top-bar "+" quick add, its items in its order (Add to Work Order, Find a shop,
// Vehicle, Service Entry, Fuel Entry, Issue, Contact, Meter Entry, Import Data), keeping the ones
// Fleeto has a create screen for and the role may use.
export function quickAddItems(user: User | null): MenuItems {
  return [
    canService(user) && { label: "Service Entry", icon: Wrench, to: "/service-history/new" },
    canLogFuel(user) && { label: "Fuel Entry", icon: Fuel, to: "/fuel/new" },
    !!user && { label: "Issue", icon: CircleAlert, to: "/issues/new" },
    canManage(user) && { label: "Contact", icon: Users, to: "/contacts/new" },
    isAdmin(user) && { label: "Import Data", icon: Upload, to: "/migration", separator: true },
  ];
}

function QuickAdd() {
  const user = useUser();
  return <DropdownButton iconOnly icon={Plus} label="Quick add" items={quickAddItems(user)} />;
}

function UserMenu() {
  const user = useUser();
  const db = useDb();
  const navigate = useNavigate();
  if (!user) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-muted">
        <span className="flex size-7 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">
          {user.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="hidden text-[13px] sm:inline">{user.name}</span>
        <ChevronDown className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>
          {user.email}
          <br />
          <span className="capitalize">{user.role}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut(db).then(() => navigate("/"))}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const main = useRef<HTMLElement>(null);
  // Braces: newer browsers return a promise from scrollTo, and an effect must return nothing.
  useEffect(() => {
    main.current?.scrollTo(0, 0);
  }, [children]);
  return (
    <div className="flex h-full">
      <aside className="hidden w-56 shrink-0 md:block print:hidden">
        <Sidebar />
      </aside>
      {drawer && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-64">
            <Sidebar onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border bg-card px-3 md:px-4 print:hidden">
          <button className="rounded p-1.5 hover:bg-muted md:hidden" aria-label="Menu" onClick={() => setDrawer(!drawer)}>
            {drawer ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-1">
            <QuickAdd />
            <NotificationBell />
            <UserMenu />
          </div>
        </header>
        <main ref={main} className="min-h-0 flex-1 overflow-y-auto print:overflow-visible">
          {children}
        </main>
      </div>
    </div>
  );
}
