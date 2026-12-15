# 06 Service: work orders, service history, service tasks: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Service tasks list: name, category, VMRS codes, standard or custom, archived | /service_tasks | service_tasks | service_task | not yet | | ~400 in sample (Fleetio standard catalogue) |
| Add / edit service task, task groups (a task made of tasks), archive, merge | /service_tasks/new | service_tasks/{id} | service_task, service_task_member | not yet | | `is_group`, `merged_service_task_id` |
| Service task categories | /service_tasks | service_tasks (`service_task_category`) | service_task_category | not yet | | embedded only, no endpoint of its own |
| VMRS codes: reason for repair, repair priority class, system/assembly/component | /vmrs_reason_for_repairs, /vmrs_repair_priority_classes, /vmrs_system_assembly_components | vmrs_reason_for_repairs (others embedded) | vmrs_reason, vmrs_priority_class, vmrs_component | not yet | | ask whether they use VMRS at all |
| Work order list: number, vehicle, status, priority class, issued/scheduled/completed dates, vendor, assignee, total | /work_orders | work_orders | work_order | not yet | | ~95 in sample |
| Work order status tabs and settings (Open, Pending, Completed + custom, colour) | /work_order_statuses | work_order_statuses | work_order_status | not yet | | ~4 in sample |
| Create / edit work order: vehicle, status, priority class, issue date, scheduled/expected dates, start/completion meter, assigned to, vendor, invoice and PO numbers, labels | /work_orders/new | work_orders/{id} | work_order, meter_entry | not yet | | |
| Work order line items: service task, labour (technician, hours, rate), parts (part, qty, unit cost), notes; sub-line items | /work_orders/:id | work_orders/{id}/work_order_line_items | work_order_line, work_order_subline | not yet | | parts link to 10 |
| Labour time entries (clock in/out per technician) | /work_orders/:id | work_orders (`labor_time_entries`) | labor_time_entry | not yet | | |
| Work order totals: labour, parts, subtotal, discount (% or fixed), tax 1/2, warranty credits, markups | /work_orders/:id | work_orders | work_order (computed) | not yet | | decimals, not cents |
| Resolve issues from a work order line; issue closes when the work order completes | /work_orders/:id | work_orders (`issues`) | issue, work_order_line | not yet | | |
| Complete a work order: creates the service entry, resolves issues, updates reminders | /work_orders/:id | service_entries (`work_order_id`) | service_entry | not yet | | reminders part in 07 |
| Print / PDF a work order | /work_orders/:id | none | | not yet | | ask |
| Service history list: date, vehicle, tasks, vendor, meter, total; filters by vehicle, vendor, task, date | /service_entries | service_entries | service_entry | not yet | | ~95 in sample |
| Add / edit service entry directly (without a work order): line items, totals, completed date, meter, vendor, reference | /service_entries/new | service_entries/{id} | service_entry, service_entry_line, meter_entry | not yet | | |
| Service entry line items (task, labour, parts) | /service_entries/:id | service_entries/{id}/service_entry_line_items | service_entry_line | not yet | | |
| Vehicle service history and work orders tabs | /vehicles/:id/service_entries | vehicles/{id}/service_entries | service_entry, work_order | not yet | | |
| Vendor's service entries and work orders tabs | /vendors/:id | | service_entry, work_order | not yet | | |
| Technician's work orders (assigned to me) on the web | (ours) | | work_order | not yet | | for the technician role |
| Comments, labels and watchers on work orders and service entries | /work_orders/:id | comments, watchers | comment, label | not yet | | tables from 05 |
| Service cost per vehicle (feeds the cost summary) | /vehicles/:id | | (query table) | not yet | | |
| Import service tasks, work order statuses, work orders with lines, service entries with lines, VMRS codes | (ours) | service_tasks, work_order_statuses, work_orders, work_orders/{id}/work_order_line_items, service_entries, vmrs_reason_for_repairs | all of the above | not yet | | money as decimals here |
| Pull a vehicle's service entries and work orders with "Pull from Fleetio" | (ours) | vehicles/{id}/service_entries, work_orders?filter[vehicle_id] | service_entry, work_order | not yet | | |
| Auto Integrate repair orders | /work_orders | (`auto_integrate_*` fields) | | not yet | | third-party; likely "won't", ask |
