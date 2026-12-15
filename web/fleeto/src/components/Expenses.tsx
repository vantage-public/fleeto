// Expense rows, the expense form (single or recurring, with the dates it will create) and the
// vehicle's cost card (last 12 months by kind, total, cost per km).
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { date } from "@/lib/format";
import { eur2, eur3, seriesDates } from "@/lib/fuel";
import { cn } from "@/lib/utils";
import type { Option } from "./fleet";
import { Empty, ErrorNote, Loading } from "./fleet";
import { Badge } from "./ui/card";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/input";
import { Table, TBody, TD, TH, THead, TR } from "./ui/table";
import { SortTH } from "./DataTable";
import { RowMenuCell } from "./ui/menu";
import { Pencil, Trash2 } from "lucide-react";

export interface ExpenseRow {
  id: string;
  vehicleId: string | null;
  vehicleName: string | null;
  date: string | null;
  typeName: string | null;
  vendorName: string | null;
  amount: number | null;
  notes: string | null;
  recurring: string | null;
  imported: boolean;
}

export function ExpenseTable({
  rows,
  loading,
  error,
  showVehicle = true,
  onDelete,
  onOpen,
  emptyText = "No expenses match these filters.",
  summary,
}: {
  rows: ExpenseRow[];
  loading?: boolean;
  error?: string | null;
  showVehicle?: boolean;
  onDelete?: (r: ExpenseRow, series: boolean) => void;
  /** Opens the entry (its edit form): a row click, Enter, or "Edit" in the row menu. */
  onOpen?: (r: ExpenseRow) => void;
  emptyText?: string;
  /**
   * What the total row says; else "<n> entries". `null` leaves the total row out: a list that
   * loads as it scrolls passes it until it holds every matching row, so the sum is never partial.
   */
  summary?: string | null;
}) {
  if (error) return <ErrorNote message={error} />;
  if (loading && rows.length === 0) return <Loading label="Loading expenses…" />;
  if (rows.length === 0) return <Empty>{emptyText}</Empty>;
  const total = rows.reduce((s, r) => s + (r.amount ?? 0), 0);
  // Fleetio's row "…" (View, Edit, Delete): Fleeto's entry opens in its edit form.
  const hasMenu = !!(onOpen || onDelete);
  return (
    <Table>
      <THead>
        <TR>
          {showVehicle && <SortTH column="vehicle.name">Vehicle</SortTH>}
          <SortTH column="date">Date</SortTH>
          <SortTH column="expense_type.name">Type</SortTH>
          <SortTH column="vendor.name" className="hidden sm:table-cell">Vendor</SortTH>
          <SortTH column="amount" className="text-right">Amount</SortTH>
          <TH className="hidden md:table-cell">Notes</TH>
          {hasMenu && <TH />}
        </TR>
      </THead>
      <TBody>
        {rows.map((r) => (
          <TR key={r.id} onClick={onOpen ? () => onOpen(r) : undefined} className={cn(onOpen && "cursor-pointer hover:bg-muted/60")}>
            {showVehicle && (
              <TD>
                {r.vehicleId ? (
                  <Link className="font-medium text-brand hover:underline" to={`/vehicles/${encodeURIComponent(r.vehicleId)}`} onClick={(e) => e.stopPropagation()}>
                    {r.vehicleName ?? "—"}
                  </Link>
                ) : (
                  "—"
                )}
              </TD>
            )}
            <TD className="whitespace-nowrap">{date(r.date)}</TD>
            <TD>
              {r.typeName ?? "—"}
              {r.recurring && (
                <Badge tone="info" className="ml-2">
                  {r.recurring === "annually" ? "Yearly" : "Monthly"}
                </Badge>
              )}
              {r.imported && <span className="ml-2 text-[11px] text-muted-foreground">Fleetio</span>}
            </TD>
            <TD className="hidden max-w-40 truncate sm:table-cell">{r.vendorName ?? "—"}</TD>
            <TD className={cn("text-right tabular-nums whitespace-nowrap", (r.amount ?? 0) < 0 && "text-red-700")}>{eur2(r.amount)}</TD>
            <TD className="hidden max-w-72 truncate md:table-cell" title={r.notes ?? undefined}>
              {r.notes ?? ""}
            </TD>
            {hasMenu && (
              <RowMenuCell
                label={`Actions for the ${r.typeName ?? "expense"} of ${date(r.date)}`}
                items={[
                  onOpen && { label: "Edit", icon: Pencil, onSelect: () => onOpen(r) },
                  onDelete && { label: "Delete", icon: Trash2, danger: true, separator: true, onSelect: () => onDelete(r, false) },
                  onDelete && !!r.recurring && { label: "Delete this and later", icon: Trash2, danger: true, onSelect: () => onDelete(r, true) },
                ]}
              />
            )}
          </TR>
        ))}
      </TBody>
      {summary !== null && (
        <tfoot>
          <TR className="bg-muted/40 font-medium">
            {showVehicle && <TD />}
            <TD colSpan={3}>{summary ?? `${rows.length} entries`}</TD>
            <TD className="text-right tabular-nums">{eur2(total)}</TD>
            <TD className="hidden md:table-cell" />
            {hasMenu && <TD />}
          </TR>
        </tfoot>
      )}
    </Table>
  );
}

export interface ExpenseValues {
  vehicle: string;
  expense_type: string;
  vendor: string;
  amount: string;
  recurring: boolean;
  date: string;
  start_date: string;
  end_date: string;
  frequency: "monthly" | "annually";
  notes: string;
}

export const emptyExpense = (vehicle = ""): ExpenseValues => ({
  vehicle,
  expense_type: "",
  vendor: "",
  amount: "",
  recurring: false,
  date: new Date().toISOString().slice(0, 10),
  start_date: "",
  end_date: "",
  frequency: "monthly",
  notes: "",
});

/** The form's id, so the page header's "Save Expense Entry" (Fleetio's place) submits it too. */
export const EXPENSE_FORM = "expense-entry-form";

export function ExpenseForm({
  initial,
  vehicles,
  types,
  vendors,
  editing = false,
  onSubmit,
  onCancel,
}: {
  initial: ExpenseValues;
  vehicles: Option[];
  types: Option[];
  vendors: Option[];
  editing?: boolean;
  onSubmit: (v: ExpenseValues) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [v, setV] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof ExpenseValues>(k: K, value: ExpenseValues[K]) => setV((x) => ({ ...x, [k]: value }));
  const preview = v.recurring ? seriesDates(v.start_date, v.end_date, v.frequency) : [];

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const problem = await onSubmit(v);
    setBusy(false);
    if (problem) setError(problem);
  }

  const select = (id: string, label: string, key: "vehicle" | "expense_type" | "vendor", options: Option[], required = false) => (
    <div className="grid gap-1">
      <Label htmlFor={id}>
        {label}
        {required ? " *" : ""}
      </Label>
      <select id={id} value={v[key]} required={required} onChange={(e) => set(key, e.target.value)} className="h-10 rounded-md border border-border bg-card px-2 md:h-9">
        <option value="">{required ? `Pick ${label.toLowerCase()}` : "—"}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <form id={EXPENSE_FORM} onSubmit={(e) => void submit(e)} className="grid max-w-xl gap-4">
      {select("ex-vehicle", "Vehicle", "vehicle", vehicles, true)}
      {select("ex-type", "Expense type", "expense_type", types, true)}
      {select("ex-vendor", "Vendor", "vendor", vendors)}
      <div className="grid gap-1">
        <Label htmlFor="ex-amount">Amount (€) *</Label>
        <Input id="ex-amount" inputMode="decimal" value={v.amount} onChange={(e) => set("amount", e.target.value)} required />
        <span className="text-xs text-muted-foreground">A refund is a negative amount.</span>
      </div>
      {!editing && (
        <fieldset className="grid gap-2 text-[13px]">
          <legend className="mb-1 text-xs text-muted-foreground">Frequency</legend>
          <label className="flex items-center gap-2">
            <input type="radio" checked={!v.recurring} onChange={() => set("recurring", false)} /> Single expense: a single entry that does not repeat
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={v.recurring} onChange={() => set("recurring", true)} /> Recurring expense: repeats monthly or yearly
          </label>
        </fieldset>
      )}
      {!v.recurring ? (
        <div className="grid gap-1">
          <Label htmlFor="ex-date">Date *</Label>
          <Input id="ex-date" type="date" value={v.date} onChange={(e) => set("date", e.target.value)} required />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="grid gap-1">
            <Label htmlFor="ex-start">Start date *</Label>
            <Input id="ex-start" type="date" value={v.start_date} onChange={(e) => set("start_date", e.target.value)} required />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="ex-end">End date *</Label>
            <Input id="ex-end" type="date" value={v.end_date} onChange={(e) => set("end_date", e.target.value)} required />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="ex-freq">Frequency *</Label>
            <select id="ex-freq" value={v.frequency} onChange={(e) => set("frequency", e.target.value as "monthly" | "annually")} className="h-10 rounded-md border border-border bg-card px-2 md:h-9">
              <option value="monthly">Monthly</option>
              <option value="annually">Yearly</option>
            </select>
          </div>
          <p className="text-xs text-muted-foreground sm:col-span-3" aria-live="polite">
            {typeof preview === "string"
              ? preview
              : preview.length > 0
                ? `${preview.length} ${preview.length === 1 ? "entry" : "entries"}: ${preview.slice(0, 6).map((d) => date(d)).join(", ")}${preview.length > 6 ? ", …" : ""}`
                : "Pick the start and end dates."}
          </p>
        </div>
      )}
      <div className="grid gap-1">
        <Label htmlFor="ex-notes">Notes</Label>
        <textarea id="ex-notes" rows={2} value={v.notes} onChange={(e) => set("notes", e.target.value)} className="rounded-md border border-border bg-card p-2 text-[13px]" />
      </div>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-2 text-red-800">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : v.recurring ? "Create entries" : "Save Expense Entry"}
        </Button>
      </div>
    </form>
  );
}

export interface CostMonth {
  month: string; // YYYY-MM
  fuel: number;
  charging: number;
  expenses: number;
  service: number;
  total: number;
  distance: number;
  cost_per_km: number | null;
}

const KINDS = [
  // the same three slots everywhere (dashboard, reports); validated for colour vision (chunk 12)
  { key: "fuel", label: "Fuel and energy", color: "#0d9488" },
  { key: "expenses", label: "Expenses", color: "#6366f1" },
  { key: "service", label: "Service", color: "#d97706" },
] as const;

/** Bars per month by kind, the total and the cost per km over the shown months. */
export function CostCard({ months, loading, error }: { months: CostMonth[]; loading?: boolean; error?: string | null }) {
  if (error) return <ErrorNote message={error} />;
  if (loading && months.length === 0) return <Loading label="Loading costs…" />;
  if (months.length === 0) return <Empty>No costs recorded.</Empty>;
  const val = (m: CostMonth, k: (typeof KINDS)[number]["key"]) => (k === "fuel" ? m.fuel + m.charging : k === "expenses" ? m.expenses : m.service);
  const max = Math.max(1, ...months.map((m) => Math.max(0, m.total)));
  const total = months.reduce((s, m) => s + m.total, 0);
  const km = months.reduce((s, m) => s + m.distance, 0);
  return (
    <div className="grid gap-3 p-4">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <span>
          <span className="text-xl font-semibold tabular-nums">{eur2(total)}</span>
          <span className="ml-1 text-xs text-muted-foreground">in {months.length} months</span>
        </span>
        <span className="text-[13px] text-muted-foreground">{km >= 1 ? `${eur3(total / km)} / km over ${Math.round(km).toLocaleString("en-GB")} km` : "No distance recorded"}</span>
      </div>
      <div className="flex h-32 items-end gap-1" role="img" aria-label="Cost per month">
        {months.map((m) => (
          <div key={m.month} className="flex h-full flex-1 flex-col justify-end" title={`${m.month}: ${eur2(m.total)}`}>
            {KINDS.map((k) => {
              const h = (Math.max(0, val(m, k.key)) / max) * 100;
              return h > 0 ? <div key={k.key} style={{ height: `${h}%`, background: k.color }} /> : null;
            })}
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-muted-foreground">
        <span>{months[0]!.month}</span>
        <span>{months[months.length - 1]!.month}</span>
      </div>
      <div className="flex flex-wrap gap-4 text-xs">
        {KINDS.map((k) => (
          <span key={k.key} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: k.color }} />
            {k.label} {eur2(months.reduce((s, m) => s + val(m, k.key), 0))}
          </span>
        ))}
      </div>
    </div>
  );
}
