# 09 Inspections: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our SurrealDB table.

The sample account had no inspection data; the analyst built form 738308 and submitted three
inspections in the trial on 2026-12-15 (agents/README.md, Test records). Fleetio's web app
submits inspections, so the mobile app was not needed.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Inspection forms list: title, items count, vehicles/groups it applies to, submissions | /inspection_forms | inspection_forms (v1 lists nothing; items only in v2) | inspection_form | built | | notes/inspection-forms.md |
| Form builder: items of each kind (pass/fail, text, number, meter, photo, signature, dropdown, date, section) with required flags | /inspection_forms/:id/inspection_items/edit | none in v1 (copies inside submissions) | inspection_item | built | inspection.yaml#item-rules | notes/inspection-forms.md |
| Form settings: who may submit, location check, photo requirements, which failures create issues | /inspection_forms/:id/edit, …/inspection_workflows | inspection_forms/{id} | inspection_form | built | inspection.yaml#failures | notes/inspection-forms.md; workflow → one "create issues" switch; location check not built (Q-09-2) |
| Duplicate a form (ours, instead of Fleetio's templates) | /inspection_forms/new "Copy from Template" | none | inspection_form, inspection_item | built | inspection.yaml#copy-form | notes/inspection-forms.md; Q-09-1 |
| Start an inspection on the web/phone: pick vehicle and form, answer items, sign | /inspection_forms/:id/submitted_inspection_forms/new | submitted_inspection_forms | inspection, inspection_answer | partly | inspection.yaml#submit | notes/inspections.md; the driver's main task; phone layout. Photo and drawn-signature uploads wait for the profile secret FILES_ROUTE_KEY (files_route); without it the typed name signs |
| Inspection history list: date, vehicle, form, submitted by, failed items count, duration | /submitted_inspection_forms | submitted_inspection_forms | inspection | built | | notes/inspections.md |
| Submission detail: every answer, photos, signature, meter, failure timeline | /submitted_inspection_forms/:id | submitted_inspection_forms/{id} | inspection_answer | partly | | notes/inspections.md |
| Failed item creates an issue automatically (per form setting) | /submitted_inspection_forms/:id | issues (`submitted_inspection_form_id`) | issue | built | inspection.yaml#submit | notes/inspections.md |
| Item failures list: Needs Action, Open Issue, Acknowledged, Resolved | /failed_inspection_items | none | inspection_answer | built | inspection.yaml#failure-to-issue | notes/inspections.md |
| Acknowledge a failed item, or create an issue from it | /failed_inspection_items row ⋯ | none | inspection_answer, issue | built | inspection.yaml#failures, #failure-to-issue | notes/inspections.md |
| Meter reading from an inspection writes a meter entry | /submitted_inspection_forms/:id | meter_entries (meterable SubmittedInspectionItem) | meter_entry | built | inspection.yaml#submit | notes/inspections.md |
| Inspection schedules: form, vehicles, every N days/weeks/months/years, due/overdue | /inspection_schedules, form → Vehicles & Schedules | inspection_schedules | inspection_schedule | built | inspection.yaml#schedule, #schedule-many | notes/inspection-schedules.md; time only, as Fleetio (Q-09-5) |
| Overdue / missed inspections list | /inspection_schedules (Due Soon, Overdue, Skipped) | inspection_schedules | inspection_schedule | built | inspection.yaml#schedule | notes/inspection-schedules.md; "Skipped" → "N days overdue" |
| Due / overdue inspection notices (ours, Fleetio's "Enable Reminder Notification") | form → Set Schedule | none | notification | built | inspection.yaml#inspection-notices | notes/inspection-schedules.md |
| Vehicle inspections tab | /vehicles/:id | submitted_inspection_forms?filter[vehicle_id] | inspection | built | | notes/inspections.md |
| Inspection settings (account-wide defaults) | /account/inspection_settings/edit | none | | postponed | | only location-exception thresholds; Q-09-2 |
| Printable inspection report (PDF) | /submitted_inspection_forms/:id "Print" | none | inspection (print stylesheet) | built | | notes/inspections.md; browser print of the detail page; Q-09-7 |
| Import inspection forms with items | (ours) | inspection_forms (empty in v1); item copies in submissions | inspection_form, inspection_item | built | | notes/inspection-forms.md; forms without submissions can't be imported (Q-09-6) |
| Import submissions and schedules | (ours) | submitted_inspection_forms, inspection_schedules | inspection, inspection_answer, inspection_schedule | built | | notes/inspections.md, notes/inspection-schedules.md |
| Pull a vehicle's inspections with "Pull from Fleetio" | (ours) | submitted_inspection_forms?filter[vehicle_id] | inspection | built | | notes/inspections.md |
