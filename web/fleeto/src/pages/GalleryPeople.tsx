// Gallery sections for chunk 02: contacts and vehicle assignments with sample data, every state.
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ContactTable, type ContactRow } from "@/components/ContactTable";
import { AssignmentTable, type AssignmentRow } from "@/components/AssignmentTable";
import { AssignmentTimeline, windowOf } from "@/components/AssignmentTimeline";
import { AssignVehicleDialog, UnassignDialog } from "@/components/AssignmentDialogs";
import { ContactForm, emptyContact } from "@/components/ContactForm";
import { Chips, PersonMark } from "@/components/fleet";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";

const contact = (i: number, over: Partial<ContactRow> = {}): ContactRow => ({
  id: `contact:s${i}`,
  name: ["Jacob Silva", "Carlos Garcia", "Alice Rolfson", "Dana Driver", "Ieva Ozola"][i % 5]!,
  email: ["jsilva@example.com", "cgarcia@example.com", null, "driver@fleeto.local", "ieva@example.lv"][i % 5]!,
  groupPath: ["Alabama / Birmingham", "Tennessee / Nashville", null, "Latvia / Riga"][i % 4]!,
  operator: i % 3 !== 2,
  technician: i % 3 === 2,
  employee: i % 2 === 0,
  userRole: [null, "manager", "technician", "driver", null][i % 5]!,
  vehicles: ["BSA101TRNS", "", "", "BSA102TRNS, MV104TRNS", ""][i % 5]!,
  archived: false,
  ...over,
});
const contacts = Array.from({ length: 5 }, (_, i) => contact(i));
const longContacts = [
  contact(0, {
    name: "Anna-Maria Konstantinopolska-Vītoliņa de la Fuente",
    email: "anna-maria.konstantinopolska-vitolina@a-very-long-company-domain.example.com",
    groupPath: "Northern Europe / Baltic states / Latvia / Riga region / Riga / Port of Riga",
    vehicles: "BSA100TRNS, BSA101TRNS, BSA102TRNS, BSA103TRNS, MV104TRNS",
  }),
  contact(3, { archived: true, userRole: null, vehicles: "" }),
];

const now = new Date();
const h = (n: number) => new Date(now.getTime() + n * 3600000).toISOString();
const assignments: AssignmentRow[] = [
  { id: "a1", vehicleId: "vehicle:s1", vehicleName: "BSA101TRNS", contactId: "contact:s0", contactName: "Jacob Silva", start: null, end: null, startMeter: null, endMeter: null, unit: "km", current: true, comment: null },
  { id: "a2", vehicleId: "vehicle:s2", vehicleName: "BSA102TRNS", contactId: "contact:s3", contactName: "Dana Driver", start: h(-50), end: null, startMeter: 12040.5, endMeter: null, unit: "km", current: true, comment: null },
  { id: "a3", vehicleId: "vehicle:s0", vehicleName: "BSA100TRNS", contactId: "contact:s0", contactName: "Jacob Silva", start: h(-30), end: h(-17), startMeter: 6400, endMeter: 6437.4, unit: "km", current: false, comment: "Swapped after brake check" },
  { id: "a4", vehicleId: "vehicle:s0", vehicleName: "BSA100TRNS", contactId: "contact:s1", contactName: "Carlos Garcia", start: h(-16), end: null, startMeter: 6437.4, endMeter: null, unit: "km", current: true, comment: null },
  { id: "a5", vehicleId: "vehicle:s8", vehicleName: "GEN-8", contactId: "contact:s4", contactName: "Ieva Ozola", start: h(30), end: h(80), startMeter: null, endMeter: null, unit: "hr", current: false, comment: null },
];
const week = windowOf(now, "week");
const month = windowOf(now, "month");

const vehicleOptions = [
  { value: "vehicle:s0", label: "BSA100TRNS", operator: "Carlos Garcia", unit: "km" },
  { value: "vehicle:s3", label: "BSA103TRNS", operator: null, unit: "km" },
  { value: "vehicle:s8", label: "GEN-8", operator: null, unit: "hr" },
];
const contactOptions = contacts.filter((c) => c.operator).map((c) => ({ value: c.id, label: c.name ?? c.id }));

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

export function GalleryPeople() {
  return (
    <>
      <Section title="Contacts (chunk 02)">
        <Frame label="Person marks and classification chips">
          <div className="flex flex-wrap items-center gap-4 p-4">
            <PersonMark name="Jacob Silva" />
            <PersonMark name={null} />
            <PersonMark name="Dana Driver" size="lg" />
            <Chips items={["Employee", "Operator"]} />
            <Chips items={[]} />
          </div>
        </Frame>
        <Frame label="Contact table, second row selected">
          <ContactTable rows={contacts} selected={1} />
        </Frame>
        <Frame label="Long text, archived">
          <ContactTable rows={longContacts} />
        </Frame>
        <Frame label="Loading / empty / error">
          <ContactTable rows={[]} loading />
          <ContactTable rows={[]} emptyText="No archived contacts." />
          <ContactTable rows={[]} error="column `employee_number` isn't in the filter of `contacts`" />
        </Frame>
        <Frame label="Contact form (new)">
          <div className="p-4">
            <ContactForm
              initial={emptyContact}
              groups={[{ value: "g1", label: "Latvia / Riga" }]}
              onCancel={() => {}}
              onSubmit={async (v) => (v.email.includes("@") || !v.email ? null : "Enter a valid email")}
            />
          </div>
        </Frame>
      </Section>
      <Section title="Vehicle assignments (chunk 02)">
        <Frame label="All columns, current badge, since always, future, with Unassign">
          <AssignmentTable rows={assignments} onUnassign={() => {}} />
        </Frame>
        <Frame label="On a vehicle profile (no vehicle column) / contact profile (no operator column)">
          <AssignmentTable rows={assignments.slice(2, 4)} show="contact" />
          <AssignmentTable rows={assignments.slice(0, 2)} show="vehicle" />
        </Frame>
        <Frame label="Loading / empty / error">
          <AssignmentTable rows={[]} loading />
          <AssignmentTable rows={[]} emptyText="No currently active vehicle assignments" />
          <AssignmentTable rows={[]} error="Your role (driver) can't change vehicle assignments" />
        </Frame>
        <Frame label="Scheduler: this week (red line = now)">
          <AssignmentTimeline rows={assignments} from={week.from} to={week.to} days={week.days} />
        </Frame>
        <Frame label="Scheduler: this month / empty period">
          <AssignmentTimeline rows={assignments} from={month.from} to={month.to} days={month.days} />
          <AssignmentTimeline rows={[]} from={week.from} to={week.to} days={week.days} />
        </Frame>
        <Frame label="Add Assignment (BSA100TRNS has an operator: the dialog offers to end it); the server's refusal shows inside">
          <div className="flex gap-2 p-4">
            <AssignVehicleDialog
              vehicles={vehicleOptions}
              contacts={contactOptions}
              onSubmit={async (i) =>
                i.contact === "contact:s1" ? "BSA103TRNS is already assigned to Carlos Garcia from always to now on" : null
              }
            />
            <UnassignDemo />
          </div>
        </Frame>
      </Section>
    </>
  );
}

function UnassignDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Unassign dialog
      </Button>
      <UnassignDialog
        vehicleName="BSA100TRNS"
        operator="Carlos Garcia"
        start={h(-16)}
        startMeter={6437.4}
        unit="km"
        currentMeter={6569.4}
        open={open}
        onOpenChange={setOpen}
        onSubmit={async (i) =>
          i.end_meter != null && i.end_meter < 6569.4
            ? `The reading ${i.end_meter} is lower than 6569.4 recorded on 2026-12-15. Enter a higher reading, or mark this one void.`
            : null
        }
      />
    </>
  );
}
