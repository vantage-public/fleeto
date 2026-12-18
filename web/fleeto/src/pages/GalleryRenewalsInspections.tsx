// Gallery sections for chunks 08 and 09: renewals (list, Renew dialog, form), inspections
// (history, failures, schedules, forms, answers), the phone's item cards and the builder's item
// editor, each in its states (empty, loading, error, long text, many rows).
import type { ReactNode } from "react";
import { RenewForm, RenewalForm, RenewalTable, type RenewalRow } from "@/components/Renewals";
import {
  AcknowledgeForm,
  AnswersTable,
  FailureTable,
  FormTable,
  InspectionTable,
  ItemCard,
  ItemEditor,
  KindPalette,
  ScheduleTable,
  type AnswerRow,
  type FailureRow,
  type InspectionRow,
  type ScheduleRow,
} from "@/components/Inspections";
import type { AnswerState } from "@/lib/inspection";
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
const ok = async () => null;
const refuse = (m: string) => async () => m;
const noop = () => undefined;

const renewals: RenewalRow[] = [
  { id: "renewal:1", subject: "BSA104TRNS", subjectId: "vehicle:1", type: "Insurance", status: "due_soon", due: "2026-12-29", daysLeft: 14, lastRenewed: null, intervalMonths: 12 },
  { id: "renewal:2", subject: "MV107TRNS", subjectId: "vehicle:2", type: "Registration", status: "overdue", due: "2026-12-10", daysLeft: -5, lastRenewed: "2025-12-10", intervalMonths: 12 },
  { id: "renewal:3", subject: "A very long vehicle name for the trailer fleet 2026", subjectId: "vehicle:3", type: "Emission Test", status: "ok", due: "2027-08-06", daysLeft: 234, lastRenewed: null, intervalMonths: 24 },
  { id: "renewal:4", subject: "VAN-01", subjectId: "vehicle:4", type: "Inspection", status: "inactive", due: "2026-11-07", daysLeft: -38, lastRenewed: null },
];

const insp = (i: number, over: Partial<InspectionRow> = {}): InspectionRow => ({
  id: `inspection:s${i}`,
  vehicleId: "vehicle:1",
  vehicleName: ["BSA104TRNS", "MV101TRNS", "VAN-01"][i % 3]!,
  group: ["Georgia / Atlanta", "Tennessee / Nashville", "Alabama"][i % 3]!,
  form: "Daily vehicle check",
  inspector: ["Dana Driver", "Jacob Silva", "Fleeto Admin"][i % 3]!,
  status: "submitted",
  submittedAt: `2026-12-${String(15 - (i % 14)).padStart(2, "0")}T07:${String(10 + i).padStart(2, "0")}:00Z`,
  startedAt: "2026-12-15T07:00:00Z",
  durationS: [11, 240, 3900][i % 3]!,
  failed: i % 2,
  failedLabels: i % 2 ? (i % 3 === 1 ? "Lights, Tyre tread depth (mm), Fuel level" : "Mirrors") : null,
  meter: 7724.9 + i,
  ...over,
});

const failures: FailureRow[] = [
  { id: "a:1", submittedAt: "2026-12-15T14:02:00Z", inspectionId: "inspection:1", vehicleName: "BSA104TRNS", item: "Lights", answer: "Fail", remark: "Left brake light out", form: "Fleeto Test Daily Check", status: "open_issue", issueId: "issue:31", issueNumber: 31, ackNote: null },
  { id: "a:2", submittedAt: "2026-12-15T14:05:00Z", inspectionId: "inspection:2", vehicleName: "BSA104TRNS", item: "Tyres", answer: "Fail", remark: null, form: "Fleeto Test Daily Check", status: "needs_action", issueId: null, issueNumber: null, ackNote: null },
  { id: "a:3", submittedAt: "2026-12-14T08:00:00Z", inspectionId: "inspection:3", vehicleName: "VAN-01", item: "Bodywork", answer: "Damaged", remark: "Scratch on the left door, about 20 cm long, paint gone down to the metal near the handle", form: "Van walk-around", status: "acknowledged", issueId: null, issueNumber: null, ackNote: "Cosmetic, leave it" },
  { id: "a:4", submittedAt: "2026-12-13T08:00:00Z", inspectionId: "inspection:4", vehicleName: "MV101TRNS", item: "Mirrors", answer: "Fail", remark: "Right mirror cracked", form: "Daily vehicle check", status: "resolved", issueId: "issue:10001", issueNumber: 10001, ackNote: null },
];

const schedules: ScheduleRow[] = [
  { id: "s:1", vehicleId: "v:1", vehicleName: "BSA104TRNS", formId: "f:1", form: "Daily vehicle check", status: "due_soon", next: "2026-12-15", daysLeft: 0, last: "2026-12-14", lastInspectionId: "inspection:1", every: 1, unit: "days" },
  { id: "s:2", vehicleId: "v:2", vehicleName: "MV101TRNS", formId: "f:1", form: "Daily vehicle check", status: "overdue", next: "2026-12-12", daysLeft: -3, last: "2026-12-11", lastInspectionId: null, every: 1, unit: "days" },
  { id: "s:3", vehicleId: "v:3", vehicleName: "VAN-01", formId: "f:2", form: "Van walk-around", status: "ok", next: "2026-12-22", daysLeft: 7, last: null, lastInspectionId: null, every: 2, unit: "weeks" },
];

const answers: AnswerRow[] = [
  { id: "x:1", label: "Odometer", kind: "meter", result: "pass", text: null, number: 7724.9, dateValue: null, remark: null, hasFile: false, fileUrl: null, issueId: null, issueNumber: null, status: null },
  { id: "x:2", label: "Tyres", kind: "pass_fail", result: "pass", text: "Pass", number: null, dateValue: null, remark: null, hasFile: false, fileUrl: null, issueId: null, issueNumber: null, status: null },
  { id: "x:3", label: "Lights", kind: "pass_fail", result: "fail", text: "Fail", number: null, dateValue: null, remark: "Left brake light out", hasFile: false, fileUrl: null, issueId: "issue:31", issueNumber: 31, status: "open_issue" },
  { id: "x:4", label: "Tyre tread depth (mm)", kind: "number", result: "fail", text: null, number: 2, dateValue: null, remark: null, hasFile: false, fileUrl: null, issueId: null, issueNumber: null, status: "needs_action" },
  { id: "x:5", label: "Fuel level", kind: "dropdown", result: "pass", text: "Full", number: null, dateValue: null, remark: null, hasFile: false, fileUrl: null, issueId: null, issueNumber: null, status: null },
  { id: "x:6", label: "Damage photo", kind: "photo", result: null, text: null, number: null, dateValue: null, remark: null, hasFile: false, fileUrl: null, issueId: null, issueNumber: null, status: null },
  { id: "x:7", label: "Driver signature", kind: "signature", result: "pass", text: "Dana Driver", number: null, dateValue: null, remark: null, hasFile: false, fileUrl: null, issueId: null, issueNumber: null, status: null },
];

const empty: AnswerState = { result: null, value_text: null, value_number: null, value_date: null, remark: null, has_file: false };

export function GalleryRenewalsInspections() {
  return (
    <>
      <Section title="Renewals (chunk 08)">
        <Frame label="Vehicle renewals: due soon, overdue, upcoming, inactive, long name; Renew buttons">
          <RenewalTable rows={renewals} subjectLabel="Vehicle" onOpen={noop} onRenew={noop} />
        </Frame>
        <Frame label="Contact renewals, read-only (driver)">
          <RenewalTable rows={[{ ...renewals[1]!, subject: "Jacob Silva", type: "Medical Card" }]} subjectLabel="Contact" />
        </Frame>
        <Frame label="Empty, loading, error">
          <RenewalTable rows={[]} subjectLabel="Vehicle" emptyText="Nothing overdue." />
          <RenewalTable rows={[]} subjectLabel="Vehicle" loading />
          <RenewalTable rows={[]} subjectLabel="Vehicle" error="Your role (driver) can't change renewals" />
        </Frame>
        <Frame label="Renew dialog: vehicle (cost, vendor; next due suggested +12 months)">
          <div className="p-4">
            <RenewForm row={renewals[0]!} vehicle vendors={[{ value: "vendor:1", label: "Baltic Insurance" }]} onSubmit={ok} onCancel={noop} />
          </div>
        </Frame>
        <Frame label="Renew dialog: contact, refused">
          <div className="p-4">
            <RenewForm row={{ ...renewals[1]!, subject: "Jacob Silva", type: "Medical Card", intervalMonths: 24 }} vehicle={false} vendors={[]} onSubmit={refuse("The next due date must be after the renewal date")} onCancel={noop} />
          </div>
        </Frame>
        <Frame label="Add renewal: a type the vehicle already has is greyed out">
          <div className="p-4">
            <RenewalForm
              initial={{ subject: "vehicle:1", renewal_type: "", next_due_date: "", due_soon: "3", due_soon_unit: "weeks", notify: true, active: true }}
              editing={false}
              subjectLabel="Vehicle"
              subjects={[{ value: "vehicle:1", label: "BSA104TRNS" }]}
              types={[
                { value: "t:1", label: "Insurance", intervalMonths: 12 },
                { value: "t:2", label: "Registration", intervalMonths: 12 },
              ]}
              taken={() => ["t:2"]}
              onSubmit={ok}
              onCancel={noop}
            />
          </div>
        </Frame>
      </Section>

      <Section title="Inspections (chunk 09)">
        <Frame label="History: drafts, failures (+N more), long durations">
          <InspectionTable
            rows={[insp(0, { status: "draft" }), ...Array.from({ length: 6 }, (_, i) => insp(i + 1))]}
            onOpen={noop}
            menu={() => [{ label: "View", onSelect: noop }, { label: "Print", onSelect: noop }, { label: "Delete", danger: true, separator: true, onSelect: noop }]}
          />
        </Frame>
        <Frame label="History: empty, loading, error">
          <InspectionTable rows={[]} emptyText="No inspections in this period." />
          <InspectionTable rows={[]} loading />
          <InspectionTable rows={[]} error="This inspection can't be opened" />
        </Frame>
        <Frame label="Item failures: open issue, needs action (row … Acknowledge, Create Issue), acknowledged, resolved">
          <FailureTable
            rows={failures}
            menu={(r) => [{ label: "View Inspection", onSelect: noop }, r.status === "needs_action" && { label: "Acknowledge", separator: true, onSelect: noop }, r.status === "needs_action" && { label: "Create Issue", onSelect: noop }]}
          />
        </Frame>
        <Frame label="Acknowledge form, refused">
          <div className="p-4">
            <AcknowledgeForm item="Tyres" onSubmit={refuse("Your role (driver) can't act on item failures")} onCancel={noop} />
          </div>
        </Frame>
        <Frame label="Schedules: due today, overdue, upcoming">
          <ScheduleTable rows={schedules} menu={() => [{ label: "Start Inspection", onSelect: noop }]} />
        </Frame>
        <Frame label="Forms">
          <FormTable
            rows={[
              { id: "f:1", title: "Daily vehicle check", description: "Walk round the vehicle before the first trip of the day.", color: "blue", items: 11, submissions: 1, schedules: 3, appliesTo: "All vehicles", archived: false },
              { id: "f:2", title: "Van walk-around", description: null, color: "teal", items: 4, submissions: 0, schedules: 0, appliesTo: "Van", archived: true },
            ]}
          />
          <FormTable rows={[]} />
        </Frame>
        <Frame label="Submission answers (failed rows red, issue links)">
          <AnswersTable rows={answers} unit="km" />
        </Frame>
      </Section>

      <Section title="Inspection on the phone (390 px)">
        <div className="grid max-w-[390px] gap-3">
          <ItemCard index={0} item={{ kind: "meter", label: "Odometer" }} answer={{ ...empty, value_number: 7805 }} saved meterHint="Last reading 7,724.9 km (15 Dec 2026)" />
          <ItemCard index={1} item={{ kind: "pass_fail", label: "Lights", pass_label: "Pass", fail_label: "Fail", remark_on_fail: true }} answer={{ ...empty, result: "fail" }} problem="Lights failed: add a remark or a photo" />
          <ItemCard index={2} item={{ kind: "pass_fail", label: "Fluid leaks", pass_label: "None", fail_label: "Leaking", allow_na: true }} answer={{ ...empty, result: "pass" }} saving />
          <ItemCard index={3} item={{ kind: "number", label: "Tyre tread depth (mm)", min: 3, unit: "mm" }} answer={{ ...empty, value_number: 2, result: "fail" }} />
          <ItemCard index={4} item={{ kind: "dropdown", label: "Fuel level", choices: "Full\nHalf\nLow", fail_choices: "Low" }} answer={{ ...empty, value_text: "Low", result: "fail" }} />
          <ItemCard index={5} item={{ kind: "text", label: "Notes", required: false }} answer={empty} />
          <ItemCard index={6} item={{ kind: "photo", label: "Damage photo", required: false, short_description: "Only if there is new damage" }} answer={empty} uploadNote="The photo wasn't stored: file URLs are off on this server." />
          <ItemCard index={7} item={{ kind: "signature", label: "Driver signature" }} answer={empty} problem="Sign the inspection" />
        </div>
      </Section>

      <Section title="Form builder">
        <KindPalette onAdd={noop} />
        <ItemEditor item={{ id: "i:1", position: 3, active: true, kind: "dropdown", label: "Fuel level", choices: "Full\nHalf\nLow", fail_choices: "Low", required: true }} first={false} last={false} onSave={ok} onMove={noop} onRemove={noop} />
        <ItemEditor item={{ id: "i:2", position: 9, active: false, kind: "pass_fail", label: "Horn", pass_label: "Pass", fail_label: "Fail" }} first last onSave={refuse("Horn has answers; switch it off instead")} />
      </Section>
    </>
  );
}
