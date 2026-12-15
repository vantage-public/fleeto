// Gallery sections for chunks 06 and 07: work orders, line items, cost summary, the work order,
// completion and service entry forms, reminders, history and notifications, every state.
import type { ReactNode } from "react";
import {
  CompleteForm,
  CostSummary,
  LineItems,
  ServiceEntryForm,
  ServiceEntryTable,
  WorkOrderForm,
  WorkOrderTable,
  emptyServiceEntry,
  emptyWorkOrder,
  type LineView,
  type ServiceEntryRow,
  type WorkOrderRow,
} from "@/components/Service";
import {
  BellButton,
  NotificationList,
  ReminderForm,
  ReminderHistory,
  ReminderTable,
  SnoozeForm,
  emptyReminder,
  type NotificationRow,
  type ReminderRow,
} from "@/components/Reminders";
import type { VehicleOption } from "@/components/FuelEntryForm";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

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

const STATUS = [
  ["Open", "teal"],
  ["Pending", "orange"],
  ["Completed", "olive"],
] as const;
const wo = (i: number, over: Partial<WorkOrderRow> = {}): WorkOrderRow => {
  const [statusName, statusColor] = STATUS[i % 3]!;
  return {
    id: `work_order:s${i}`,
    number: 104 - i,
    vehicleId: "vehicle:s1",
    vehicleName: ["TRUCK-01", "VAN-01", "BSA103TRNS"][i % 3]!,
    statusName,
    statusColor,
    completed: i % 3 === 2,
    priority: ["scheduled", "non_scheduled", "emergency"][i % 3]!,
    issuedAt: "2026-12-15T09:00:00Z",
    startedAt: "2026-12-15T10:00:00Z",
    completedAt: i % 3 === 2 ? "2026-12-15T14:00:00Z" : null,
    vendorName: i % 2 ? "Riga Truck Service" : null,
    assignedTo: "Alice Rolfson",
    tasks: "Diesel Emissions Fluid Fill, Tire Rotation",
    total: 86.03 + i * 12.5,
    ...over,
  };
};
const wos = [wo(0), wo(1), wo(2)];
const manyWo = Array.from({ length: 40 }, (_, i) => wo(i, { id: `work_order:m${i}` }));
const longWo = [wo(4, { vehicleName: "Refrigerated delivery truck with an unusually long fleet name 0042", tasks: "Engine Oil & Filter Replacement, Diesel Particulate Filter Regeneration, Brake Inspection, Tire Rotation, Wiper Blade Replacement", vendorName: null, assignedTo: null, total: null, statusName: null })];

const lines: LineView[] = [
  {
    id: "l1",
    task: "Diesel Emissions Fluid Fill",
    description: "Topped up AdBlue, checked the dosing pump.",
    labor: 59,
    parts: 20,
    items: [
      { id: "i1", kind: "labor", who: "Alice Rolfson", description: null, quantity: 1, unitCost: 59, amount: 59 },
      { id: "i2", kind: "part", who: null, description: "AdBlue 10 L", quantity: 1, unitCost: 20, amount: 20 },
    ],
  },
  { id: "l2", task: "Tire Rotation", description: null, labor: 40, parts: 0, items: [], onTime: false },
  { id: "l3", task: "Engine Oil & Filter Replacement", description: null, labor: 30, parts: 45, items: [], onTime: true },
];

const entries: ServiceEntryRow[] = [
  { id: "se1", vehicleId: "vehicle:s1", vehicleName: "TRUCK-01", completedAt: "2026-12-15T13:00:00Z", meter: 50100, unit: "km", tasks: "Diesel Emissions Fluid Fill", issues: 1, vendorName: null, woId: "work_order:s0", woNumber: 104, total: 86.03 },
  { id: "se2", vehicleId: "vehicle:s1", vehicleName: "TRUCK-01", completedAt: "2026-12-16T09:00:00Z", meter: 50200, unit: "km", tasks: "Tire Rotation", issues: 0, vendorName: "Riga Tyres", woId: null, woNumber: null, total: 40 },
  { id: "se3", vehicleId: "vehicle:s2", vehicleName: "DIG-01", completedAt: "2026-10-17T12:00:00Z", meter: 1210, unit: "hr", tasks: "Engine Oil & Filter Replacement, Engine Air Filter Replacement, Hydraulic Fluid Check", issues: 0, vendorName: null, woId: null, woNumber: null, total: 427.74 },
];

const vehicles: VehicleOption[] = [
  { value: "vehicle:s1", label: "TRUCK-01", unit: "km", meter: 50000, meterDate: "2026-12-01", fuelType: null },
  { value: "vehicle:s2", label: "DIG-01", unit: "hr", meter: 1210, meterDate: "2026-11-08", fuelType: null },
];
const tasks = ["Diesel Emissions Fluid Fill", "Engine Oil & Filter Replacement", "Tire Rotation", "Brake Inspection"].map((x, i) => ({ value: `service_task:${i}`, label: x }));
const people = [
  { value: "contact:alice", label: "Alice Rolfson" },
  { value: "contact:mira", label: "Mira Berzina" },
];
const technicians = [{ value: "contact:alice", label: "Alice Rolfson", rate: 59 }];
const reminderPicks = [
  { id: "r1", task: "service_task:0", taskName: "Diesel Emissions Fluid Fill", status: "due_soon", next: "2026-12-24" },
  { id: "r2", task: "service_task:2", taskName: "Tire Rotation", status: "overdue", next: null },
];
const filled = {
  ...emptyWorkOrder("vehicle:s1"),
  assigned_to: "contact:alice",
  started_at: "2026-12-15T08:00",
  start_meter: "50100",
  discount_value: "10",
  issues: ["issue:4"],
  lines: [
    {
      service_task: "service_task:0",
      description: "",
      service_reminder: "r1",
      items: [
        { kind: "labor" as const, contact: "contact:alice", description: "", quantity: "1", unit_cost: "59" },
        { kind: "part" as const, contact: "", description: "AdBlue 10 L", quantity: "1", unit_cost: "20" },
      ],
    },
  ],
};

const rem = (i: number, over: Partial<ReminderRow> = {}): ReminderRow => ({
  id: `service_reminder:s${i}`,
  vehicleId: "vehicle:s1",
  vehicleName: "TRUCK-01",
  unit: "km",
  task: ["Diesel Emissions Fluid Fill", "Tire Rotation", "Engine Oil & Filter Replacement", "Brake Inspection", "Engine Air Filter Replacement"][i % 5]!,
  status: ["due_soon", "overdue", "ok", "snoozed", "inactive"][i % 5]!,
  time_interval: [1, null, 5, 3, 24][i % 5],
  time_unit: "months",
  meter_interval: [6400, 20000, 15000, null, 700000][i % 5],
  nextDate: ["2026-12-24", null, "2027-03-17", "2027-03-15", "2028-01-01"][i % 5]!,
  nextMeter: [52400, 50000, 60000, null, 750000][i % 5]!,
  vehicleMeter: 50000,
  woId: i === 0 ? "work_order:s0" : null,
  woNumber: i === 0 ? 104 : null,
  lastDate: i === 2 ? "2026-10-17" : null,
  lastMeter: i === 2 ? 45000 : null,
  compliance: i === 2 ? 50 : null,
  program: i === 2 ? "Light service" : null,
  snoozedUntil: i === 3 ? "2026-12-22T13:38:00Z" : null,
  ...over,
});
const reminders = Array.from({ length: 5 }, (_, i) => rem(i));

const notes: NotificationRow[] = [
  { id: "n1", kind: "reminder_overdue", title: "Tire Rotation overdue on TRUCK-01", message: "due at 50000 km; now at 50000 km.", link: "/service-reminders/x", at: new Date(Date.now() - 5 * 60000).toISOString(), unread: true },
  { id: "n2", kind: "work_order_assigned", title: "Work order #104 on TRUCK-01 assigned to you", message: null, link: "/work-orders/x", at: new Date(Date.now() - 3 * 3600000).toISOString(), unread: true },
  { id: "n3", kind: "issue_resolved", title: "Issue #4 resolved: Brake light — with a long summary that runs on past the panel's width", message: "Resolved by work order #104", link: "/issues/x", at: "2026-12-10T08:00:00Z", unread: false },
];

const ok = async () => null;
const refuse = (m: string) => async () => m;

export function GalleryService() {
  return (
    <>
      <Section title="Work orders (06)">
        <Frame label="Open, pending, completed; priorities; with and without a vendor">
          <WorkOrderTable rows={wos} selected={0} />
        </Frame>
        <Frame label="Long text, missing values">
          <WorkOrderTable rows={longWo} />
        </Frame>
        <Frame label="On a vehicle profile (no vehicle column)">
          <WorkOrderTable rows={wos} showVehicle={false} />
        </Frame>
        <Frame label="Loading / empty / error">
          <WorkOrderTable rows={[]} loading />
          <WorkOrderTable rows={[]} emptyText="No open work orders." />
          <WorkOrderTable rows={[]} error="Your role (driver) can't see work orders or service history" />
        </Frame>
        <Frame label="Many rows (40)">
          <div className="max-h-80 overflow-y-auto">
            <WorkOrderTable rows={manyWo} />
          </div>
        </Frame>
        <Frame label="Line items with labour and parts; On time / Late chips (service entry)">
          <LineItems lines={lines} />
        </Frame>
        <Frame label="Line items: loading / none">
          <LineItems lines={[]} loading />
          <LineItems lines={[]} />
        </Frame>
        <Frame label="Cost summary (Fleetio's #103: 79 → 86.03)">
          <div className="max-w-xs p-4">
            <CostSummary c={{ labor: 59, parts: 20, subtotal: 79, discount: 7.9, tax: 14.93, total: 86.03, discountLabel: "10%", taxLabel: "21%" }} />
          </div>
        </Frame>
        <Frame label="Work order form: new (empty)">
          <div className="p-4">
            <WorkOrderForm initial={emptyWorkOrder()} vehicles={vehicles} people={people} technicians={technicians} vendors={[]} tasks={tasks} issues={[]} reminders={[]} onSubmit={ok} onCancel={() => {}} />
          </div>
        </Frame>
        <Frame label="Work order form: filled, reminders to add, an issue; the server's refusal shows">
          <div className="p-4">
            <WorkOrderForm
              initial={filled}
              editing
              vehicles={vehicles}
              people={people}
              technicians={technicians}
              vendors={[{ value: "vendor:1", label: "Riga Truck Service, Riga" }]}
              tasks={tasks}
              issues={[{ value: "issue:4", label: "#4 Brake light" }]}
              reminders={reminderPicks}
              onSubmit={refuse("Issue #12 is on another vehicle")}
              onCancel={() => {}}
            />
          </div>
        </Frame>
        <Frame label="Complete work order dialog (refusal: reading lower than the last)">
          <div className="max-w-md p-4">
            <CompleteForm number={104} startMeter={50100} unit="km" onSubmit={refuse("The reading 50000 is lower than 50100 recorded on 2026-12-15. Enter a higher reading, or mark this one void.")} onCancel={() => {}} />
          </div>
        </Frame>
      </Section>
      <Section title="Service history (06)">
        <Frame label="Entries with a work order, typed in, hours meter; totals line">
          <ServiceEntryTable rows={entries} />
        </Frame>
        <Frame label="Loading / empty / error">
          <ServiceEntryTable rows={[]} loading />
          <ServiceEntryTable rows={[]} />
          <ServiceEntryTable rows={[]} error="sign in first" />
        </Frame>
        <Frame label="Service entry form">
          <div className="p-4">
            <ServiceEntryForm
              initial={{ ...emptyServiceEntry("vehicle:s1", "2026-12-16T09:00"), meter: "50200", lines: [{ service_task: "service_task:2", service_reminder: "r2", labor_cost: "40", parts_cost: "" }] }}
              vehicles={vehicles}
              vendors={[]}
              tasks={tasks}
              issues={[{ value: "issue:4", label: "#4 Brake light" }]}
              reminders={reminderPicks}
              onSubmit={ok}
              onCancel={() => {}}
            />
          </div>
        </Frame>
      </Section>
      <Section title="Service reminders (07)">
        <Frame label="Due soon, overdue by meter, upcoming, snoozed, inactive">
          <ReminderTable rows={reminders} />
        </Frame>
        <Frame label="Loading / empty / error">
          <ReminderTable rows={[]} loading />
          <ReminderTable rows={[]} emptyText="Nothing overdue." />
          <ReminderTable rows={[]} error="Your role (driver) can't see work orders or service history" />
        </Frame>
        <Frame label="History: on time, late, imported (no due point)">
          <ReminderHistory
            unit="km"
            rows={[
              { id: "o1", dueDate: "2026-12-24", dueMeter: 52400, doneAt: "2026-12-15T13:00:00Z", doneMeter: 50100, onTime: true, entryId: "se1" },
              { id: "o2", dueDate: "2026-11-17", dueMeter: 46000, doneAt: "2026-11-22T12:00:00Z", doneMeter: 46016, onTime: false, entryId: null },
              { id: "o3", dueDate: null, dueMeter: null, doneAt: "2026-10-17T12:00:00Z", doneMeter: 45000, onTime: null, entryId: null },
            ]}
          />
          <ReminderHistory unit="km" rows={[]} />
        </Frame>
        <Frame label="Reminder form: new, with the schedule preview">
          <div className="p-4">
            <ReminderForm initial={{ ...emptyReminder("vehicle:s1"), service_task: "service_task:3", time_interval: "3", meter_interval: "10000" }} vehicles={vehicles} tasks={tasks} onSubmit={refuse("TRUCK-01 already has a reminder for Brake Inspection")} onCancel={() => {}} />
          </div>
        </Frame>
        <Frame label="Reminder form: from a program (intervals read-only)">
          <div className="p-4">
            <ReminderForm initial={{ ...emptyReminder("vehicle:s1"), service_task: "service_task:1", time_interval: "6", meter_interval: "15000" }} editing program="Light service" base={{ date: "2026-10-17", meter: 45000 }} vehicles={vehicles} tasks={tasks} onSubmit={ok} onCancel={() => {}} />
          </div>
        </Frame>
        <Frame label="Snooze">
          <div className="max-w-md p-4">
            <SnoozeForm task="Diesel Emissions Fluid Fill" onSubmit={refuse("Pick a time in the future")} onCancel={() => {}} />
          </div>
        </Frame>
      </Section>
      <Section title="Notifications (07)">
        <Frame label="Bell: none, some, many unread">
          <div className="flex gap-4 p-4">
            <BellButton unread={0} />
            <BellButton unread={2} />
            <BellButton unread={140} />
          </div>
        </Frame>
        <Frame label="Bell panel (compact) and the page list">
          <div className="grid gap-4 p-4 md:grid-cols-2">
            <div className="w-80 rounded-md border border-border">
              <NotificationList rows={notes} compact onMarkAll={() => {}} />
            </div>
            <NotificationList rows={notes} />
          </div>
        </Frame>
        <Frame label="Loading / empty / error">
          <NotificationList rows={[]} loading />
          <NotificationList rows={[]} onMarkAll={() => {}} />
          <NotificationList rows={[]} error="sign in first" />
        </Frame>
      </Section>
    </>
  );
}
