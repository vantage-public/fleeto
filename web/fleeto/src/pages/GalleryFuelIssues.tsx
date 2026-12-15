// Gallery sections for chunks 04 and 05: fuel, expenses, costs, issues and the timeline with
// sample data, every state (empty, loading, error, long text, many rows).
import type { ReactNode } from "react";
import { FuelTable, type FuelRow } from "@/components/FuelTable";
import { FuelEntryForm, emptyFuel, type VehicleOption } from "@/components/FuelEntryForm";
import { CostCard, ExpenseForm, ExpenseTable, emptyExpense, type CostMonth, type ExpenseRow } from "@/components/Expenses";
import { IssueForm, IssueTable, emptyIssue, type IssueRow } from "@/components/Issues";
import { Timeline, type TimelineItem } from "@/components/Timeline";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

const fuel = (i: number, over: Partial<FuelRow> = {}): FuelRow => ({
  id: `fuel_entry:s${i}`,
  vehicleId: "vehicle:s1",
  vehicleName: "VAN-01",
  unit: "km",
  date: `2026-11-${String(8 + i * 7).padStart(2, "0")}T08:00:00Z`,
  vendorName: "Shell Riga",
  meter: 10500 + i * 300,
  usage: 300,
  volume: 40,
  total: 64,
  price: 1.6,
  economy: 8,
  costPer: 0.128,
  econDistance: 500,
  note: null,
  partial: false,
  reset: false,
  personal: false,
  avg: 8.2,
  ...over,
});
const fuels: FuelRow[] = [
  fuel(0),
  fuel(1, { partial: true, economy: null, costPer: null, note: "Partial fill-up", volume: 15, total: 24 }),
  fuel(2, { economy: 11.4, costPer: 0.18 }),
  fuel(3, { reset: true, economy: null, costPer: null, usage: null, note: "Usage reset", personal: true }),
  fuel(4, { unit: "hr", vehicleName: "DIG-01", meter: 1210, usage: 10, volume: 60, total: 90, economy: 6, costPer: 9 }),
];
const manyFuel = Array.from({ length: 40 }, (_, i) => fuel(i % 3, { id: `fuel_entry:m${i}` }));
const longFuel = [
  fuel(9, {
    vehicleName: "Refrigerated delivery truck with an unusually long fleet name 0042",
    vendorName: "Baltic Commercial Vehicle Dealership and Charging Network Ltd.",
    economy: null,
    note: "More than 2,000 km since the last full tank",
  }),
];

const vehicles: VehicleOption[] = [
  { value: "vehicle:s1", label: "VAN-01 (mine)", unit: "km", meter: 12000, meterDate: "2026-12-01", fuelType: "fuel_type:diesel" },
  { value: "vehicle:s2", label: "DIG-01", unit: "hr", meter: 1210, meterDate: "2026-11-08", fuelType: null },
];
const opts = (xs: string[]) => xs.map((x, i) => ({ value: `x:${i}`, label: x }));

const expenses: ExpenseRow[] = [
  { id: "e1", vehicleId: "vehicle:s1", vehicleName: "VAN-01", date: "2026-12-01", typeName: "Insurance", vendorName: "If Insurance", amount: 100, notes: "Policy 123", recurring: "monthly", imported: false },
  { id: "e2", vehicleId: "vehicle:s1", vehicleName: "VAN-01", date: "2026-12-06", typeName: "Tolls", vendorName: null, amount: 65.61, notes: "I-PASS toll road payment", recurring: null, imported: true },
  { id: "e3", vehicleId: "vehicle:s2", vehicleName: "DIG-01", date: "2026-11-20", typeName: "Fines", vendorName: null, amount: -40, notes: "Refund of a parking fine paid twice, with a very long note that should be cut off in the table", recurring: null, imported: false },
];

const months: CostMonth[] = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, "0")}`,
  fuel: 400 + ((i * 97) % 300),
  charging: 0,
  expenses: i % 3 === 0 ? 300 : 65,
  service: 0,
  total: 0,
  distance: 1800 + ((i * 131) % 900),
  cost_per_km: null,
})).map((m) => ({ ...m, total: m.fuel + m.charging + m.expenses + m.service }));

const issue = (i: number, over: Partial<IssueRow> = {}): IssueRow => ({
  id: `issue:s${i}`,
  number: 30 - i,
  priorityName: ["High", "Critical", "Medium", "No Priority"][i % 4]!,
  priorityColor: ["orange", "red", "yellow", "grey"][i % 4]!,
  vehicleId: "vehicle:s1",
  vehicleName: "VAN-01",
  unit: "km",
  summary: ["Wipers smearing", "Brake light out", "Dead battery", "Coolant leak"][i % 4]!,
  status: ["open", "open", "resolved", "closed"][i % 4]!,
  origin: ["manual", "fault", "manual", "recall"][i % 4]!,
  reportedAt: "2026-12-05T09:00:00Z",
  reportedBy: "Jacob Silva",
  assigned: i % 2 ? "Alice Rolfson" : null,
  dueDate: i === 0 ? "2026-12-10" : null,
  dueMeter: i === 1 ? 20500 : null,
  overdue: i === 1,
  labels: i === 0 ? "Electrical, Safety" : null,
  ...over,
});
const issues = Array.from({ length: 4 }, (_, i) => issue(i));
const manyIssues = Array.from({ length: 40 }, (_, i) => issue(i % 4, { id: `issue:m${i}`, number: 100 - i }));

const timeline: TimelineItem[] = [
  { id: "c3", kind: "comment", body: "Still out this morning.\nThe left one flickers too.", author: "Jacob Silva", at: new Date(Date.now() - 3600000).toISOString(), edited: false },
  { id: "c2", kind: "event", body: "resolved this issue: Replaced the bulb", author: "Alice Rolfson", at: new Date(Date.now() - 86400000).toISOString(), edited: false },
  { id: "c1", kind: "event", body: "reported this issue", author: "Jacob Silva", at: new Date(Date.now() - 3 * 86400000).toISOString(), edited: false },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h2>
      <div className="grid gap-3">{children}</div>
    </section>
  );
}

function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xs text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      {children}
    </Card>
  );
}

export function GalleryFuelIssues() {
  return (
    <>
      <Section title="Fuel (chunk 04)">
        <Frame label="Full, partial, outlier (amber), reset + personal, hour meter; second row selected">
          <FuelTable rows={fuels} selected={1} />
        </Frame>
        <Frame label="Long text, no economy">
          <FuelTable rows={longFuel} />
        </Frame>
        <Frame label="Many rows (40)">
          <div className="max-h-80 overflow-y-auto">
            <FuelTable rows={manyFuel} />
          </div>
        </Frame>
        <Frame label="Loading / empty / error">
          <FuelTable rows={[]} loading />
          <FuelTable rows={[]} />
          <FuelTable rows={[]} error="Your role (technician) can't add fuel or charging entries" />
        </Frame>
        <Frame label="Fuel entry form (any two of litres, price and total; the server's refusal shows)">
          <div className="p-4">
            <FuelEntryForm
              initial={emptyFuel("vehicle:s1")}
              vehicles={vehicles}
              fuelTypes={opts(["Diesel", "Petrol"])}
              vendors={opts(["Shell Riga", "Circle K"])}
              onCancel={() => {}}
              onSubmit={async (v) =>
                Number(v.meter) < 12000 ? "The reading 9500 is lower than 12000 recorded on 2026-12-01. Enter a higher reading, or mark this one void." : null
              }
            />
          </div>
        </Frame>
      </Section>
      <Section title="Expenses and costs (chunk 04)">
        <Frame label="Recurring, imported, refund (negative), with delete">
          <ExpenseTable rows={expenses} onDelete={() => {}} />
        </Frame>
        <Frame label="Loading / empty / error">
          <ExpenseTable rows={[]} loading />
          <ExpenseTable rows={[]} emptyText="No future expenses. A recurring expense creates them." />
          <ExpenseTable rows={[]} error="Only an admin or a fleet manager can add expenses" />
        </Frame>
        <Frame label="Expense form: single or recurring with the dates it will create">
          <div className="p-4">
            <ExpenseForm
              initial={{ ...emptyExpense("vehicle:s1"), recurring: true, start_date: "2027-01-31", end_date: "2027-04-30" }}
              vehicles={vehicles}
              types={opts(["Insurance", "Tolls"])}
              vendors={opts(["If Insurance"])}
              onCancel={() => {}}
              onSubmit={async () => null}
            />
          </div>
        </Frame>
        <Frame label="Cost card: 12 months / loading / no costs / error">
          <CostCard months={months} />
          <CostCard months={[]} loading />
          <CostCard months={[]} />
          <CostCard months={[]} error="Only an admin or a fleet manager can see vehicle costs" />
        </Frame>
      </Section>
      <Section title="Issues (chunk 05)">
        <Frame label="Priorities, statuses, sources, overdue by date and by meter, labels; first row selected">
          <IssueTable rows={issues} selected={0} />
        </Frame>
        <Frame label="Many rows (40)">
          <div className="max-h-80 overflow-y-auto">
            <IssueTable rows={manyIssues} />
          </div>
        </Frame>
        <Frame label="Loading / empty / error">
          <IssueTable rows={[]} loading />
          <IssueTable rows={[]} emptyText="Nothing overdue." />
          <IssueTable rows={[]} error="You can only change issues you reported" />
        </Frame>
        <Frame label="Report issue (phone first: assignees and due fields under More)">
          <div className="p-4">
            <IssueForm
              initial={emptyIssue("vehicle:s1")}
              vehicles={vehicles}
              priorities={opts(["Low — Minor impact", "High — Major functionality impaired", "Critical — Out of service or safety issue"])}
              people={opts(["Alice Rolfson", "Jacob Silva", "Taylor Technician"])}
              labels={opts(["Electrical", "Safety"])}
              onCancel={() => {}}
              onSubmit={async (v) => (v.meter && Number(v.meter) < 20000 ? "The reading 19000 is lower than 20000 recorded on 2026-12-01." : null)}
            />
          </div>
        </Frame>
        <Frame label="Timeline: comment, events; add a comment (refused when blank)">
          <Timeline items={timeline} onAdd={async (b) => (b.length < 2 ? "Write a comment" : null)} />
        </Frame>
        <Frame label="Timeline loading / empty / error">
          <Timeline items={[]} loading />
          <Timeline items={[]} />
          <Timeline items={[]} error="sign in first" />
        </Frame>
      </Section>
    </>
  );
}
