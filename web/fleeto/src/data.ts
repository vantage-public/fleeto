// The typed client and the mapping from API models to the components' plain rows.
import { useVantage } from "@vantage-ui/client/react";
import type {
  Comments,
  Contacts,
  ExpenseEntries,
  FuelEntries,
  ImportAreas,
  InspectionAnswers,
  InspectionSchedules,
  Inspections,
  Issues,
  Renewals,
  MeterEntries,
  Notifications,
  Schema,
  ServiceEntries,
  ServiceReminders,
  VehicleAssignments,
  Vehicles,
  WorkOrders,
  Parts,
  PartStocks,
  InventoryEntries,
  PurchaseOrders,
  PurchaseOrderLines,
  WorkOrderItems,
} from "./vantage.gen";
import type { EntryRow, PartRow, PartUseRow, StockRow } from "./components/Parts";
import type { PoLineRow, PoRow } from "./components/PurchaseOrders";
import type { ServiceEntryRow, WorkOrderRow } from "./components/Service";
import type { NotificationRow, ReminderRow } from "./components/Reminders";
import type { FuelRow } from "./components/FuelTable";
import type { VehicleOption } from "./components/FuelEntryForm";
import type { ExpenseRow } from "./components/Expenses";
import type { IssueRow } from "./components/Issues";
import type { TimelineItem } from "./components/Timeline";
import type { VehicleRow } from "./components/VehicleTable";
import type { ContactRow } from "./components/ContactTable";
import type { AssignmentRow } from "./components/AssignmentTable";
import type { MeterRow } from "./components/MeterTable";
import type { AreaRow } from "./components/ImportAreaTable";
import type { RenewalRow } from "./components/Renewals";
import type { FailureRow, InspectionRow, ScheduleRow } from "./components/Inspections";

export const useDb = () => useVantage<Schema>();

export function vehicleRow(v: Vehicles): VehicleRow {
  return {
    id: v.id,
    name: v.name,
    year: v.year,
    make: v.make,
    model: v.model,
    vin: v.vin,
    license_plate: v.license_plate,
    statusName: v["status.name"],
    statusColor: v["status.color"],
    typeName: v["vehicle_type.name"],
    groupPath: v["group.path"],
    meter: v.current_meter,
    meterUnit: v.meter_unit,
    archived: v.is_archived === true,
    operator: v.current_operator_name,
    operatorId: v.current_operator,
    photo: v.photo,
  };
}

// chunk 02
export function contactRow(c: Contacts): ContactRow {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    groupPath: c["group.path"],
    operator: c.is_operator === true,
    technician: c.is_technician === true,
    employee: c.is_employee === true,
    userRole: c.user_role,
    vehicles: c.current_vehicles,
    archived: c.is_archived === true,
    photo: c.photo,
  };
}

export function assignmentRow(a: VehicleAssignments): AssignmentRow {
  return {
    id: a.id,
    vehicleId: a.vehicle.id ?? null,
    vehicleName: a["vehicle.name"],
    contactId: a.contact.id ?? null,
    contactName: a.contact_name,
    start: a.started_at,
    end: a.ended_at,
    startMeter: a.start_meter,
    endMeter: a.end_meter,
    unit: a["vehicle.meter_unit"],
    current: a.is_current === true,
    comment: a.comment,
  };
}

export function meterRow(m: MeterEntries): MeterRow {
  return {
    id: m.id,
    vehicleId: m.vehicle.id ?? null,
    vehicleName: m["vehicle.name"],
    date: m.date,
    value: m.value,
    unit: m["vehicle.meter_unit"],
    secondary: m.is_secondary === true,
    void: m.void === true,
    source: m.source,
    note: m.note,
  };
}

// ---------- chunk 04 ----------
export function fuelRow(f: FuelEntries, avg?: number | null): FuelRow {
  return {
    id: f.id,
    vehicleId: f.vehicle.id ?? null,
    vehicleName: f["vehicle.name"],
    unit: f["vehicle.meter_unit"],
    date: f.date,
    vendorName: f["vendor.name"],
    meter: f.meter,
    usage: f.usage,
    volume: f.volume,
    total: f.total,
    price: f.price_per_litre,
    economy: f.economy,
    costPer: f.cost_per_usage,
    econDistance: f.economy_distance,
    note: f.economy_note,
    partial: f.is_partial === true,
    reset: f.is_reset === true,
    personal: f.is_personal === true,
    avg,
  };
}

export function expenseRow(e: ExpenseEntries): ExpenseRow {
  return {
    id: e.id,
    vehicleId: e.vehicle.id ?? null,
    vehicleName: e["vehicle.name"],
    date: e.date,
    typeName: e["expense_type.name"],
    vendorName: e["vendor.name"],
    amount: e.amount,
    notes: e.notes,
    recurring: e.series ? (e.frequency ?? "monthly") : null,
    imported: e.source === "fleetio",
  };
}

export function vehicleOption(v: Vehicles): VehicleOption {
  return {
    value: v.id,
    label: v.name ?? v.id,
    unit: v.meter_unit,
    meter: v.current_meter,
    meterDate: v.current_meter_date,
    fuelType: v.fuel_type.id ?? null,
  };
}

// ---------- chunk 05 ----------
export function issueRow(i: Issues): IssueRow {
  return {
    id: i.id,
    number: i.number,
    priorityName: i["priority.name"],
    priorityColor: i["priority.color"],
    vehicleId: i.vehicle.id ?? null,
    vehicleName: i["vehicle.name"],
    unit: i["vehicle.meter_unit"],
    summary: i.summary,
    status: i.status,
    origin: i.origin,
    reportedAt: i.reported_at,
    reportedBy: i.reported_by_name,
    assigned: i.assignee_names,
    dueDate: i.due_date,
    dueMeter: i.due_meter,
    overdue: i.is_overdue === true,
    labels: i.label_names,
  };
}

export function timelineItem(c: Comments): TimelineItem {
  return {
    id: c.id,
    kind: c.kind === "event" ? "event" : "comment",
    body: c.body ?? "",
    author: c.author_name || null,
    at: c.created_at,
    edited: c.edited_at != null,
  };
}

// ---------- chunks 06 / 07 ----------
export function workOrderRow(w: WorkOrders): WorkOrderRow {
  return {
    id: w.id,
    number: w.number,
    vehicleId: w.vehicle.id ?? null,
    vehicleName: w["vehicle.name"],
    statusName: w["status.name"],
    statusColor: w["status.color"],
    completed: w.is_completed === true,
    priority: w.repair_priority,
    issuedAt: w.issued_at,
    startedAt: w.started_at,
    completedAt: w.completed_at,
    vendorName: w["vendor.name"],
    assignedTo: w.assigned_to_name || null,
    tasks: w.task_names || null,
    total: w.total,
  };
}

export function serviceEntryRow(e: ServiceEntries): ServiceEntryRow {
  return {
    id: e.id,
    vehicleId: e.vehicle.id ?? null,
    vehicleName: e["vehicle.name"],
    completedAt: e.completed_at,
    meter: e.meter,
    unit: e["vehicle.meter_unit"],
    tasks: e.task_names || null,
    issues: e.issue_count,
    vendorName: e["vendor.name"],
    woId: e.work_order.id ?? null,
    woNumber: e["work_order.number"],
    total: e.total,
  };
}

export function reminderRow(r: ServiceReminders): ReminderRow {
  return {
    id: r.id,
    vehicleId: r.vehicle.id ?? null,
    vehicleName: r["vehicle.name"],
    unit: r["vehicle.meter_unit"],
    task: r["service_task.name"],
    status: r.status,
    time_interval: r.time_interval,
    time_unit: r.time_unit,
    meter_interval: r.meter_interval,
    nextDate: r.next_due_date,
    nextMeter: r.next_due_meter,
    vehicleMeter: r.vehicle_meter,
    woId: r.open_work_order || null,
    woNumber: r.open_work_order_number,
    lastDate: r["last_service_entry.completed_at"],
    lastMeter: r["last_service_entry.meter"],
    compliance: r.compliance,
    program: r["program.name"],
    snoozedUntil: r.snooze_until,
  };
}

export function notificationRow(n: Notifications): NotificationRow {
  return {
    id: n.id,
    kind: n.kind,
    title: n.title,
    message: n.message,
    link: n.link,
    at: n.created_at,
    unread: n.read_at == null,
  };
}

// ---------- chunks 08 / 09 ----------
export function renewalRow(r: Renewals, intervalMonths?: number | null): RenewalRow {
  return {
    id: r.id,
    subject: r.subject_name,
    subjectId: r.vehicle.id ?? r.contact.id ?? null,
    type: r["renewal_type.name"],
    status: r.status,
    due: r.next_due_date,
    daysLeft: r.days_left,
    lastRenewed: r.last_renewed_on,
    intervalMonths,
  };
}

export function inspectionRow(i: Inspections): InspectionRow {
  return {
    id: i.id,
    vehicleId: i.vehicle.id ?? null,
    vehicleName: i["vehicle.name"],
    group: i.group_name,
    form: i["form.title"],
    inspector: i.inspector_name || null,
    status: i.status,
    submittedAt: i.submitted_at,
    startedAt: i.started_at,
    durationS: i.duration_s,
    failed: i.failed_count,
    failedLabels: i.failed_labels,
    meter: i.meter,
  };
}

export function failureRow(a: InspectionAnswers): FailureRow {
  return {
    id: a.id,
    submittedAt: a.submitted_at,
    inspectionId: a.inspection.id ?? null,
    vehicleName: a.vehicle_name,
    item: a.label,
    answer: a.kind === "number" || a.kind === "meter" ? (a.value_number == null ? null : String(a.value_number)) : a.value_text,
    remark: a.remark,
    form: a.form_title,
    status: a.failure_status,
    issueId: a.issue.id ?? null,
    issueNumber: a.issue_number,
    ackNote: a.acknowledge_note,
  };
}

export function scheduleRow(s: InspectionSchedules): ScheduleRow {
  return {
    id: s.id,
    vehicleId: s.vehicle.id ?? null,
    vehicleName: s["vehicle.name"],
    formId: s.form.id ?? null,
    form: s["form.title"],
    status: s.status,
    next: s.next_due_date,
    daysLeft: s.days_left,
    last: s.last_inspected_on,
    lastInspectionId: s.last_inspection.id ?? null,
    every: s.every,
    unit: s.unit,
  };
}

export function areaRow(a: ImportAreas): AreaRow {
  return {
    area: a.area ?? a.id,
    label: a.label ?? a.area ?? a.id,
    here: a.here,
    fleetio: a.fleetio_count,
    checkedAt: a.checked_at,
    lastAt: a.last_started_at,
    status: a.last_status,
    fetched: a.last_fetched,
    created: a.last_created,
    updated: a.last_updated,
    failed: a.last_failed,
    message: a.last_message,
  };
}

// ---------- chunk 10 ----------
export function partRow(p: Parts): PartRow {
  return {
    id: p.id,
    number: p.number,
    description: p.description,
    category: p["category.name"],
    manufacturer: p["manufacturer.name"],
    mfrNumber: p.manufacturer_part_number,
    unit: p.unit,
    unitCost: p.unit_cost,
    onHand: p.on_hand,
    value: p.inventory_value,
    photo: p.photo,
    archived: p.is_archived === true,
    lowCount: p.low_count,
  };
}

export function stockRow(s: PartStocks): StockRow {
  return {
    id: s.id,
    partId: s.part.id ?? null,
    partNumber: s["part.number"],
    description: s["part.description"],
    unit: s["part.unit"],
    unitCost: s["part.unit_cost"],
    locationId: s.location.id ?? null,
    location: s["location.name"],
    place: s.place_label,
    onHand: s.on_hand,
    allocated: s.allocated,
    available: s.available,
    reorder: s.reorder_point,
    max: s.max_quantity,
    low: s.needs_reorder === true,
    suggested: s.suggested_order,
    active: s.active !== false,
  };
}

export function entryRow(e: InventoryEntries): EntryRow {
  return {
    id: e.id,
    at: e.occurred_at,
    location: e["location.name"],
    kind: e.kind,
    reason: e["reason.name"],
    quantity: e.quantity,
    balance: e.balance_after,
    unit: e["part.unit"],
    partId: e.part.id ?? null,
    partNumber: e["part.number"],
    woId: e.work_order.id ?? null,
    woNumber: e["work_order.number"],
    poId: e.purchase_order.id ?? null,
    poNumber: e["purchase_order.number"],
    transferWith: e["transfer_location.name"],
    note: e.note,
    by: e.created_by_name || null,
  };
}

export function partUseRow(i: WorkOrderItems): PartUseRow {
  return {
    id: i.id,
    woId: i.work_order.id ?? null,
    woNumber: i["work_order.number"],
    vehicle: i.vehicle_name,
    issuedAt: i["work_order.issued_at"],
    location: i.location_name || null,
    quantity: i.quantity,
    unit: i["part.unit"],
    unitCost: i.unit_cost,
    amount: i.amount,
    consumed: i.consumed === true,
    completed: i.wo_completed === true,
  };
}

export function poRow(p: PurchaseOrders): PoRow {
  return {
    id: p.id,
    number: p.number,
    status: p.status,
    location: p["location.name"],
    vendor: p["vendor.name"],
    parts: p.part_names,
    description: p.description,
    createdBy: p.created_by_name || null,
    createdAt: p.created_at,
    expected: p.expected_at,
    total: p.total,
  };
}

export function poLineRow(l: PurchaseOrderLines): PoLineRow {
  return {
    id: l.id,
    partId: l.part.id ?? null,
    partNumber: l["part.number"],
    description: l["part.description"],
    unit: l["part.unit"],
    quantity: l.quantity,
    received: l.received_quantity,
    open: l.open_quantity,
    unitCost: l.unit_cost,
    amount: l.amount,
  };
}
