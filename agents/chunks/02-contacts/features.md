# 02 Contacts, users and vehicle assignments: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our SurrealDB table. Notes in `notes/`, questions in
`questions.md` (all answered by default while the user is away).

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Contact list: name, photo, email, group, classifications, user access, assigned vehicles | /contacts | contacts | contact | built | | contacts.md; ~48 in sample |
| Contact filters: tabs All / Users / No User Access / Archived, classification, group; search | /contacts | contacts, contacts/archived | contact | built | | contacts.md |
| Add / edit contact: name parts, email, group, phones, address, job title, employee number, start/leave dates, birth date | /contacts/new, /contacts/:id/edit | contacts/{id} | contact | built | | contacts.md |
| Classifications: operator, technician (hourly labour rate), employee | /contacts/:id/edit | contacts (`vehicle_operator`, `technician`, `employee`, `hourly_labor_rate`) | contact | built | vehicle_assignment.yaml#not-an-operator | contacts.md; labour rate feeds 06 |
| Driver licence: class, number, region | /contacts/:id/edit | contacts | contact | built | | contacts.md; expiry → renewal reminders in 08 (Q12) |
| Contact profile with tabs (overview, assignments; later: issues, renewals, work orders, documents) | /contacts/:id | contacts/{id} | contact | built | | contacts.md |
| Archive / restore a contact (ends assignments, switches off sign-in) | /contacts/:id | contacts/{id}/archive, /restore | contact.archived_at | built | contact.yaml#archive | contacts.md, Q10 |
| Delete a contact (archived, no history) | /contacts/:id (archived) | contacts/{id} | contact | built | contact.yaml#archive | contacts.md, Q11 |
| User access: give a contact a sign-in, revoke it, change role, reset password (desktop) | /contacts/:id/edit (User Access) | contacts (`user`, `account_membership_id`) | app_user | built | contact.yaml#user-access | users-and-roles.md, Q6 |
| Fixed roles: admin, manager, technician, driver; what each sees and changes | /roles | (not in API) | app_user.role, datasource rules | built | | users-and-roles.md; access tests, not scenarios; Q3–Q5 |
| Drivers' "My vehicles" on the web (read every vehicle, home shows assigned ones) | (ours) | | (list filter) | built | | users-and-roles.md, Q2 |
| Vehicle assignments page: scheduler (day/week/month) plus list | /vehicle_assignments | vehicle_assignments | vehicle_assignment | partly | | vehicle-assignments.md; scheduler is Week/Month (no Day view), a bar opens the operator; no View/Edit/Delete menu on a bar (List view has Unassign; edit/delete on the desktop) |
| Assign / unassign a vehicle, with start/end odometer and comment | /vehicles/:id, /contacts/:id | vehicle_assignments | vehicle_assignment, meter_entry | built | vehicle_assignment.yaml#assign-and-unassign | vehicle-assignments.md, Q8, Q9 |
| Current operator on vehicle list and profile; assigned vehicles on contacts | /vehicles, /vehicles/:id, /contacts | vehicles (`driver`) | vehicle.current_operator (computed) | built | | vehicle-assignments.md |
| Assignment overlap rule (one operator per vehicle at a time; end the current one on assign) | /vehicle_assignments | | vehicle_assignment | built | vehicle_assignment.yaml#replace-current | vehicle-assignments.md, Q1 |
| Import contacts and vehicle assignments from Fleetio | (ours) | contacts, contacts/archived, vehicle_assignments | contact, vehicle_assignment | built | | contacts.md, vehicle-assignments.md; users not in the API (Q7) |
| Pull a vehicle's assignments with "Pull from Fleetio" | (ours) | vehicle_assignments?filter[vehicle_id] | vehicle_assignment | built | | vehicle-assignments.md |
| Merge contacts, View Record History, Integration Links, SAML ID, Language | /contacts/:id More Actions | | | postponed | | Q13: in "Around the request" for the user to pick |
