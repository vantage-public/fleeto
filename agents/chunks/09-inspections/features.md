# 09 Inspections: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

The sample account has no inspection data (forms, submissions and schedules all count 0). The
analyst needs the user to create a form and submit one in the original before speccing.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Inspection forms list: title, items count, vehicles/groups it applies to, submissions | /inspection_forms | inspection_forms (also `/api/v2/`) | inspection_form | not yet | | 0 in sample |
| Form builder: items of each kind (pass/fail, text, number, meter, photo, signature, dropdown, date, section) with required flags | /inspection_forms/:id/edit | inspection_forms/{id} | inspection_item | not yet | | item kinds to confirm in the UI |
| Form settings: who may submit, location check, photo requirements, which failures create issues | /inspection_forms/:id/edit | inspection_forms/{id} | inspection_form | not yet | | |
| Start an inspection on the web/phone: pick vehicle and form, answer items, sign | (mobile app) | submitted_inspection_forms | inspection_submission, inspection_answer | not yet | | the driver's main task; phone layout |
| Inspection history list: date, vehicle, form, submitted by, failed items count, duration | /submitted_inspection_forms | submitted_inspection_forms | inspection_submission | not yet | | 0 in sample |
| Submission detail: every answer, photos, signature, meter | /submitted_inspection_forms/:id | submitted_inspection_forms/{id} | inspection_answer | not yet | | |
| Failed item creates an issue automatically (per form setting) | /submitted_inspection_forms/:id | issues (`submitted_inspection_form_id`) | issue | not yet | | depends on 05 |
| Item failures list: Needs action, Resolved, Acknowledged | /failed_inspection_items/state/needs_action | none (inside submitted forms) | inspection_answer | not yet | | |
| Acknowledge or resolve a failed item (link to issue) | /failed_inspection_items | none | inspection_answer, issue | not yet | | |
| Meter reading from an inspection writes a meter entry | /submitted_inspection_forms/:id | meter_entries | meter_entry | not yet | | |
| Inspection schedules: form, vehicles, every N days/meter, due/overdue | /inspection_schedules | inspection_schedules | inspection_schedule | not yet | | 0 in sample |
| Overdue / missed inspections list | /inspection_schedules | inspection_schedules | (query table) | not yet | | |
| Vehicle inspections tab | /vehicles/:id | submitted_inspection_forms?filter[vehicle_id] | inspection_submission | not yet | | |
| Inspection settings (account-wide defaults) | /account/inspection_settings/edit | none | (application variable) | not yet | | |
| Printable inspection report (PDF) | /submitted_inspection_forms/:id | none | | not yet | | ask |
| Import inspection forms with items | (ours) | inspection_forms, inspection_forms/{id} | inspection_form, inspection_item | not yet | | |
| Import submissions and schedules | (ours) | submitted_inspection_forms, inspection_schedules | inspection_submission, inspection_answer, inspection_schedule | not yet | | |
| Pull a vehicle's inspections with "Pull from Fleetio" | (ours) | submitted_inspection_forms?filter[vehicle_id] | inspection_submission | not yet | | |
