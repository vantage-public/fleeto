# 08 Renewals: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Vehicle renewal reminder list: vehicle, renewal type, status (overdue, due soon, ok), due date | /vehicle_renewal_reminders | vehicle_renewal_reminders | vehicle_renewal | not yet | | ~21 in sample |
| Add / edit vehicle renewal: vehicle, type, due date, due-soon threshold, watchers, comments | /vehicle_renewal_reminders/new | vehicle_renewal_reminders/{id} | vehicle_renewal | not yet | | |
| Renew: record the renewal and roll the due date forward (cost recorded as an expense?) | /vehicle_renewal_reminders/:id | | vehicle_renewal, expense_entry | not yet | | ask how Fleetio renews |
| Vehicle renewal types settings (registration, insurance, emissions, …) | /vehicles/renewal_types | vehicle_renewal_types | vehicle_renewal_type | not yet | | ~5 in sample |
| Vehicle renewals tab on vehicle profile | /vehicles/:id | vehicle_renewal_reminders?filter[vehicle_id] | vehicle_renewal | not yet | | |
| Contact renewal reminder list: contact, type, status, due date | /contact_renewal_reminders | contact_renewal_reminders | contact_renewal | not yet | | ~81 in sample |
| Add / edit contact renewal | /contact_renewal_reminders/new | contact_renewal_reminders/{id} | contact_renewal | not yet | | |
| Contact renewal types settings (licence, medical card, training) | /contacts/renewal_types | contact_renewal_types | contact_renewal_type | not yet | | ~3 in sample |
| Contact renewals tab on contact profile | /contacts/:id | contact_renewal_reminders?filter[contact_id] | contact_renewal | not yet | | |
| Status computed from due date and threshold | /vehicle_renewal_reminders | (`vehicle_renewal_reminder_status`) | vehicle_renewal, contact_renewal | not yet | | |
| Import vehicle and contact renewals and their types | (ours) | vehicle_renewal_reminders, vehicle_renewal_types, contact_renewal_reminders, contact_renewal_types | all four | not yet | | |
