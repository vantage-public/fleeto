// Expense History (Past / Future tabs, filters, totals) and the add form (single or recurring).
// Admin and manager only; the server's role rule hides expenses from everyone else.
import { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { DataTable, countLabel, sumNote, useServerList } from "@/components/DataTable";
import { Plus } from "lucide-react";
import { canSeeExpenses, useUser } from "@/auth";
import { expenseRow, useDb } from "@/data";
import { vendorLabel } from "@/lib/fuel";
import type { ExpenseEntries } from "@/vantage.gen";
import { date, money } from "@/lib/format";
import { ConfirmDialog, ErrorNote, Loading, PageHeader, QuickFilter } from "@/components/fleet";
import { EXPENSE_FORM, ExpenseForm, ExpenseTable, emptyExpense, type ExpenseRow, type ExpenseValues } from "@/components/Expenses";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useVehicleOptions } from "./Fuel";

/** An expense entry opens in its edit form (Fleeto has no separate expense page). */
export const expensePath = (id: string) => `/expenses/${encodeURIComponent(id)}/edit`;

/** Delete one entry, or it and the later entries of its series: `run` asks in `dialog` first. */
export function useExpenseDelete() {
  const db = useDb();
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ r: ExpenseRow; series: boolean } | null>(null);
  const run = (r: ExpenseRow, series: boolean) => {
    setProblem(null);
    setAsking({ r, series });
  };
  const what = asking ? `${asking.r.typeName ?? "expense"} of ${money(asking.r.amount)} on ${asking.r.vehicleName ?? "this vehicle"} (${date(asking.r.date)})` : "";
  const dialog = (
    <ConfirmDialog
      open={asking != null}
      title={asking?.series ? "Delete the rest of this recurring expense?" : `Delete the ${what}?`}
      confirmLabel={asking?.series ? "Delete entries" : "Delete entry"}
      onClose={() => setAsking(null)}
      onConfirm={async () => {
        if (!asking) return null;
        const rec = await db.expense_entries.ref(asking.r.id).load();
        const out = asking.series ? await rec?.delete_expense_series() : await rec?.delete_expense_entry();
        if (out && !out.ok) return out.error.message;
        setAsking(null);
        return null;
      }}
    >
      {asking?.series ? `The ${what} and the later entries of its series go.` : "The entry goes from Expense History and the vehicle's costs."}
    </ConfirmDialog>
  );
  return { run, problem, dialog };
}

export const ExpenseList = observer(() => {
  const db = useDb();
  const user = useUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "future" ? "future" : "past";
  const vehicle = params.get("vehicle") ?? "";
  const group = params.get("group") ?? "";
  const type = params.get("type") ?? "";
  const vendor = params.get("vendor") ?? "";
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  const where: Record<string, unknown> = { is_future: tab === "future" };
  if (vehicle) where.vehicle = vehicle;
  if (group) where["vehicle.group"] = group;
  if (type) where.expense_type = type;
  if (vendor) where.vendor = vendor;
  const list = useServerList(db.expense_entries.where(where), { column: "date", direction: tab === "future" ? "asc" : "desc" });
  const rows = list.rows.map(expenseRow);
  const vehicles = useVehicleOptions();
  const groups = useCollection(db.vehicle_groups.all).items;
  const types = useCollection(db.expense_types.all).items;
  const vendors = useCollection(db.vendors.where({ is_archived: false }).sort("name", "asc")).items;
  const del = useExpenseDelete();
  if (!canSeeExpenses(user)) return <ErrorNote message="Expenses are for admins and fleet managers." />;
  return (
    <div>
      <PageHeader title="Expense History">
        <Button size="sm" onClick={() => navigate("/expenses/new")}>
          <Plus /> Add expense entry
        </Button>
      </PageHeader>
      <div className="px-4 md:px-6">
        <Tabs value={tab} onValueChange={(v) => set("tab", v === "past" ? "" : v)}>
          <TabsList>
            <TabsTrigger value="past">Past</TabsTrigger>
            <TabsTrigger value="future">Future</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-2 py-3">
          <QuickFilter label="Vehicle" value={vehicle} onChange={(v) => set("vehicle", v)} options={vehicles} />
          <QuickFilter label="Group" value={group} onChange={(v) => set("group", v)} options={groups.map((g) => ({ value: g.id, label: g.path ?? g.name ?? g.id }))} />
          <QuickFilter label="Type" value={type} onChange={(v) => set("type", v)} options={types.map((t) => ({ value: t.id, label: t.name ?? t.id }))} />
          <QuickFilter label="Vendor" value={vendor} onChange={(v) => set("vendor", v)} options={vendors.map((v) => ({ value: v.id, label: vendorLabel(v) }))} />
        </div>
      </div>
      {del.problem && <ErrorNote message={del.problem} />}
      {del.dialog}
      <div className="border-y border-border bg-card md:mx-6 md:rounded-lg md:border">
        <DataTable list={list} noun="expense entries" onOpen={(e) => navigate(expensePath(e.id))}>
          <ExpenseTable
            rows={rows}
            loading={!list.settled}
            error={list.error}
            onDelete={(r, s) => del.run(r, s)}
            onOpen={(r) => navigate(expensePath(r.id))}
            emptyText={tab === "future" ? "No future expenses. A recurring expense creates them." : "No expenses match these filters."}
            summary={list.all ? countLabel(list, "entries") : null}
          />
        </DataTable>
      </div>
      {!list.all && list.settled && list.total > 0 && <p className="px-4 py-2 text-xs text-muted-foreground md:px-6">{sumNote(list, "entries")}</p>}
    </div>
  );
});

function valuesOf(e: ExpenseEntries): ExpenseValues {
  return {
    ...emptyExpense(e.vehicle.id ?? ""),
    expense_type: e.expense_type.id ?? "",
    vendor: e.vendor.id ?? "",
    amount: e.amount != null ? String(e.amount) : "",
    date: (e.date ?? "").slice(0, 10),
    notes: e.notes ?? "",
  };
}

const Editor = observer(({ id, initial }: { id?: string; initial: ExpenseValues }) => {
  const db = useDb();
  const navigate = useNavigate();
  const vehicles = useVehicleOptions();
  const types = useCollection(db.expense_types.all).items.map((t) => ({ value: t.id, label: t.name ?? t.id }));
  const vendors = useCollection(db.vendors.where({ is_archived: false }).sort("name", "asc")).items.map((v) => ({ value: v.id, label: vendorLabel(v) }));
  return (
    <ExpenseForm
      initial={initial}
      editing={!!id}
      vehicles={vehicles}
      types={types}
      vendors={vendors}
      onCancel={() => navigate("/expenses")}
      onSubmit={async (v) => {
        const amount = Number(v.amount.replace(",", "."));
        const base = { vehicle: v.vehicle, expense_type: v.expense_type, vendor: v.vendor || undefined, amount, notes: v.notes || undefined };
        const out = v.recurring
          ? await db.run.add_recurring_expense.start({ ...base, start_date: v.start_date, end_date: v.end_date, frequency: v.frequency }).done
          : await db.run.save_expense_entry.start({ ...base, id, date: v.date }).done;
        if (!out.ok) return out.error?.message ?? "The expense could not be saved";
        navigate(v.recurring ? "/expenses?tab=future" : "/expenses");
        return null;
      }}
    />
  );
});

const EditExpense = observer(({ id }: { id: string }) => {
  const db = useDb();
  const rec = useRecord(useMemo(() => db.expense_entries.ref(id), [db, id]));
  if (rec.status === "error") return <ErrorNote message={rec.error ?? "This expense can't be opened"} />;
  if (!rec.value) return <Loading label="Loading expense…" />;
  return (
    <div>
      <PageHeader title="Edit Expense Entry">
        <HeaderButtons />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <Editor id={id} initial={valuesOf(rec.value)} />
      </div>
    </div>
  );
});

// Fleetio's form header: Cancel · Save Expense Entry at the top right (the form keeps its copy at
// the bottom; a recurring expense's bottom button says "Create entries").
function HeaderButtons() {
  const navigate = useNavigate();
  return (
    <>
      <Button type="button" variant="outline" className="max-md:h-11" onClick={() => navigate("/expenses")}>
        Cancel
      </Button>
      <Button type="submit" form={EXPENSE_FORM} className="max-md:h-11">
        Save Expense Entry
      </Button>
    </>
  );
}

export function ExpenseEdit() {
  const { id } = useParams();
  const [params] = useSearchParams();
  if (id) return <EditExpense id={id} />;
  return (
    <div>
      <PageHeader title="New Expense Entry">
        <HeaderButtons />
      </PageHeader>
      <div className="px-4 pb-6 md:px-6">
        <Editor initial={emptyExpense(params.get("vehicle") ?? "")} />
      </div>
    </div>
  );
}
