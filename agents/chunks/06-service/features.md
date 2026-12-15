# 06 Service: work orders, service history, service tasks: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our SurrealDB table. Notes in `notes/`, questions in
`questions.md`.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Service tasks list: name, category, VMRS codes, standard or custom, archived | /service_tasks | service_tasks | service_task | built | | service-tasks.md |
| Add / edit service task, task groups (a task made of tasks), archive, merge | /service_tasks/new | service_tasks/{id} | service_task | partly | | service-tasks.md; add (inline on the web) and archive built; groups and merge not built (Q-06-2) |
| Service task categories | /service_tasks | service_tasks (`service_task_category`) | service_task_category | built | | service-tasks.md |
| VMRS codes: reason for repair, repair priority class, system/assembly/component | Settings → Service | vmrs_reason_for_repairs (others embedded) | vmrs_code, `repair_priority` enum | built | | service-tasks.md; flat table (Q-06-1); the web form uses the task's codes (no VMRS picker yet) |
| Work order list: number, vehicle, status, priority class, issued/scheduled/completed dates, vendor, assignee, total | /work_orders | work_orders | work_order | built | | work-orders.md |
| Work order status tabs and settings (Open, Pending, Completed + custom, colour) | /work_order_statuses | work_order_statuses | work_order_status | built | | work-orders.md; statuses are edited on the desktop |
| Create / edit work order: vehicle, status, priority class, issue date, scheduled/expected dates, start/completion meter, assigned to, vendor, invoice and PO numbers, labels | /work_orders/new | work_orders/{id} | work_order, meter_entry | built | work_order.yaml#work-order | work-orders.md; labels not built |
| Work order line items: service task, labour (technician, hours, rate), parts (part, qty, unit cost), notes; sub-line items | /work_orders/:number | work_orders (`work_order_line_items`, sub-lines) | work_order_line, work_order_item | built | work_order.yaml#work-order | work-orders.md |
| Labour time entries (clock in/out per technician) | /work_orders/:number | work_orders (`labor_time_entries`) | (hours on work_order_item) | partly | | not built: hours typed (Q-06-3) |
| Work order totals: labour, parts, subtotal, discount (% or fixed), tax, warranty credits, markups | /work_orders/:number | work_orders | work_order (rollups, expr) | built | work_order.yaml#work-order | work-orders.md; one discount + one tax (Q-06-5) |
| Resolve issues from a work order; issues resolve when the work order completes | /work_orders/:number, /issues/:number Resolve ▾ | work_orders (`issues`) | work_order_issue, issue | built | work_order.yaml#work-order | work-orders.md, work-order-completion.md; the issue page's "Add to work order" not built (link from the work order form) |
| Complete a work order: creates the service entry, resolves issues, updates reminders | /work_orders/:number status menu | service_entries (`work_order_id`) | service_entry, issue, service_reminder | built | work_order.yaml#work-order | work-order-completion.md; dialog for date and odometer (Q-06-7) |
| Print / PDF a work order | /work_orders/:number | none | | built | | browser print (Q-06-6) |
| Service history list: date, vehicle, tasks, vendor, meter, total; filters by vehicle, vendor, task, date | /service_entries | service_entries | service_entry | built | | service-entries.md |
| Add / edit service entry directly (without a work order): line items, totals, completed date, meter, vendor, reference | /service_entries/new | service_entries/{id} | service_entry, service_entry_line, meter_entry | built | work_order.yaml#service-entry | service-entries.md; discount and tax are kept but not on the web entry form |
| Service entry line items (task, labour, parts) | /service_entries/:id | service_entries (`service_entry_line_items`) | service_entry_line | built | work_order.yaml#service-entry | service-entries.md |
| Vehicle service history and work orders tabs | /vehicles/:id/service_entries | vehicles/{id}/service_entries | service_entry, work_order | built | | service-entries.md (relation tabs) |
| Vendor's service entries and work orders tabs | /vendors/:id | | service_entry, work_order | partly | | desktop relation tabs; not on the web vendor page yet |
| Technician's work orders (assigned to me) on the web | (ours) | | work_order | built | | work-orders.md "My work orders" (/my-work-orders) |
| Comments, labels and watchers on work orders and service entries | /work_orders/:number | comments, watchers | comment, work_order_label, service_entry_label | partly | | comments and timeline built; labels and watchers not built |
| Service cost per vehicle (feeds the cost summary) | /vehicles/:id | | vehicle_cost_month (04) | built | | service-entries.md: `service_cost` = sum of service entry totals |
| Import service tasks, work order statuses, work orders with lines, service entries with lines, VMRS codes | (ours) | service_tasks, work_order_statuses, work_orders, service_entries, vmrs_reason_for_repairs | all of the above | built | | each note's Import section |
| Pull a vehicle's service entries and work orders with "Pull from Fleetio" | (ours) | vehicles/{id}/service_entries, work_orders?filter[vehicle_id] | service_entry, work_order | built | | work-orders.md, service-entries.md |
| Auto Integrate repair orders | /work_orders | (`auto_integrate_*` fields) | | won't | | left out, "Around the request" (Q-06-9) |
