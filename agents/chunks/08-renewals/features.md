# 08 Renewals: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Vehicle renewal reminder list: vehicle, renewal type, status (overdue, due soon, ok), due date | /vehicle_renewal_reminders | vehicle_renewal_reminders | renewal | built | renewal.yaml#status | notes/renewals.md; ~21 in sample |
| Add / edit vehicle renewal: vehicle, type, due date, due-soon threshold, watchers, comments | /vehicle_renewal_reminders/new | vehicle_renewal_reminders/{id} | renewal | built | renewal.yaml#add | notes/renewals.md |
| Renew: record the renewal and roll the due date forward (cost recorded as an expense?) | /vehicle_renewal_reminders/:id | | renewal, expense_entry | built | renewal.yaml#renew | notes/renewals.md; Fleetio has no Renew: it edits the due date; ours is an action |
| Vehicle renewal types settings (registration, insurance, emissions, …) | /vehicles/renewal_types | vehicle_renewal_types | renewal_type | built | | notes/renewals.md; ~5 in sample |
| Vehicle renewals tab on vehicle profile | /vehicles/:id | vehicle_renewal_reminders?filter[vehicle_id] | renewal | built | | notes/renewals.md |
| Contact renewal reminder list: contact, type, status, due date | /contact_renewal_reminders | contact_renewal_reminders | renewal | built | renewal.yaml#status | notes/renewals.md; ~81 in sample |
| Add / edit contact renewal | /contact_renewal_reminders/new | contact_renewal_reminders/{id} | renewal | built | renewal.yaml#add | notes/renewals.md |
| Contact renewal types settings (licence, medical card, training) | /contacts/renewal_types | contact_renewal_types | renewal_type | built | | notes/renewals.md; ~3 in sample |
| Contact renewals tab on contact profile | /contacts/:id | contact_renewal_reminders?filter[contact_id] | renewal | built | | notes/renewals.md |
| Status computed from due date and threshold | /vehicle_renewal_reminders | (`vehicle_renewal_reminder_status`) | renewal | built | renewal.yaml#status | notes/renewals.md |
| Import vehicle and contact renewals and their types | (ours) | vehicle_renewal_reminders, vehicle_renewal_types, contact_renewal_reminders, contact_renewal_types | renewal_type, renewal | built | | notes/renewals.md |
| Due soon / overdue notices for renewals (Fleetio: "Vehicle / Contact Renewal Reminder Due Soon / Overdue") | notification settings | none | notification | built | renewal.yaml#notices | notes/renewals.md; reuses 07's notification flow |
