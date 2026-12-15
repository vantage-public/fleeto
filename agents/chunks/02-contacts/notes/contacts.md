# Contacts: list, filters, add/edit, classifications, licence, profile, archive

Covers the features "Contact list", "Contact filters", "Add / edit contact", "Classifications",
"Driver licence", "Contact profile", "Archive / restore a contact" and "Import contacts".
Studied 2026-12-15 in the trial account (UI and API, sample data on).

## What the user sees
- **/contacts** (list). Title "Contacts", buttons "Add Contact" and "More Actions". Tabs: All,
  Users, No User Access, Archived. Quick filters: User Status (No Access, Needs Invite, Invited,
  Active, Dormant, Deactivated), User Type (Administrator, Regular User, Account Owner),
  Classification (Employee, Operator, Technician). "Filters" drawer with popular filters Role,
  Unconfirmed Email, Classification. Search box. "1 - 48 of 48" paging.
  Columns: Name (photo or initials avatar, "Sample" tag), Email, User Status, User Type, User
  Role, Login Count, Classifications (chips: Employee, Operator, Technician), Group, Assigned
  Vehicles. Sorted by name.
- **/contacts/:id** (profile). Header: name, photo, Group, Email, Classifications; buttons
  "More Actions" (Merge, Manage Integration Links, View Record History, Archive), "Edit", "Add"
  (Add Vehicle Assignment, Add Renewal Reminder). Tabs: Overview, Vehicle Assignments, Renewal
  Reminders, Issues, Service Reminders, Inspections, More. Overview: a banner "This Contact
  doesn't have user access."; Details card (First/Last/Middle Name, Email, Phone, Mobile, Date
  of Birth, Address, Employee Yes/No, Technician Yes/No, Operator Yes/No, Employee Number, Job
  Title, Group with its path "Alabama / Birmingham", Hourly Labor Rate, License Class, License
  Number, License State/Province/Region, Leave Date, Start Date); "User Access" card with Edit;
  "Current Vehicle Assignments" (Add Vehicle Assignment, View All, empty text "No currently
  active vehicle assignments"); "Renewal Reminders" (Type, Due Date, Notifications Enabled);
  "Incomplete Work Order Assignments" ("Contact must have technician classification to be
  assigned to work orders" when not a technician); "Open Issue Assignments"; "Service Reminder
  Assignments"; footer "Created 24 minutes ago · Updated 14 minutes ago". Right side: comments
  and photos.
- **/contacts/new, /contacts/:id/edit** (one long form). Sections:
  - Basic Details: First Name * (only required field), Middle Name, Last Name, Email ("If this
    Contact is granted user access, email notifications will be sent here"), Group (picker with
    path), Profile Photo (Pick File).
  - Classifications (checkboxes with help): Operator "Allow this Contact to be assigned to
    assets"; Employee "Current or former employee, for identification purposes only";
    Technician "Allow this Contact to be selected in labor line items on work orders".
  - User Access (see users-and-roles.md).
  - Contact Information: Mobile, Home, Work, Other Phone Number; Address, Address Line 2, City,
    State/Province/Region, Zip/Postal Code, Country (select, US/CA/UK/AU first).
  - Personal Details: Job Title, Date of Birth, Employee Number, Start Date, Leave Date, License
    Number, License Class, License State/Province/Region, Hourly Labor Rate ($).
  - SAML ID (left out: SAML is "Around the request").
  - Buttons Cancel, Save Contact (new form also "Save & Add Another").
- **Archive**: confirm dialog "Confirm Contact Archive. Are you sure you want to archive this
  record? Archiving a record does not remove it from Fleetio, but it will no longer be usable.
  Archiving this contact will also end any asset assignments, deactivate the associated user and
  remove their user access." → toast "Successfully archived Contact. Associated records will be
  updated in the background…". An archived profile shows "This record is archived. Archived
  records are read-only and cannot be updated." with Restore and Delete.

## What the API shows
- `contacts` / `contacts/{id}`: id, first/middle/last_name, `name` (joined), email, group_id
  (+ group_name, group_hierarchy "Alabama|Birmingham"), technician, vehicle_operator (null for
  the owner), employee, birth_date, street_address(_line_2), city, region, postal_code, country,
  home/mobile/work/other_phone_number, job_title, employee_number (with "#", e.g. "#D101"; the UI
  shows "D101"), start_date, leave_date, license_class, license_number, license_state,
  license_expiration, hourly_labor_rate, default_image_url (signed CDN URL), account_membership_id
  and `user` {id, email, username, time_zone, user_type owner|admin|regular} when the contact has
  user access, created_at, updated_at, custom_fields, *_count.
- `contacts/archived` lists archived contacts (empty right after archiving in our test: the
  archive is applied "in the background"). The archived row still shows `archived_at: null` in
  `contacts`, so we can't read the archive time: the import sets `archived_at` to the import time
  for rows found in `contacts/archived`.
- Duplicate emails are accepted: a test contact with Jacob Silva's email saved fine. Only a
  sign-in email is unique.
- Archiving test contact 3908421 ended its current vehicle assignment (`ended_at` = archive time).

## Anti-patterns
- A required setting buried in an edit form section: user access sits in the middle of the
  contact form; changing a role means editing the whole person. We keep user access as its own
  admin action on the desktop (decision: user admin on the desktop).
- "Associated records will be updated in the background": our archive ends assignments and
  disables the sign-in in the same atomic action, so the profile is right when it reloads.
- License expiration exists in the API but not on the form (it moved to contact renewal
  reminders, chunk 08). We don't store it on the contact; the import turns a non-empty
  `license_expiration` into a renewal reminder in chunk 08 (noted there).
- Employee number stored with a "#" the UI hides: we import it without the leading "#".

## What Vantage already does
- Desktop admin: a binder page over `contact` (add, edit, delete, search, filters, relation tabs
  Vehicle assignments). Nothing to build.
- Live updates: SurrealDB live queries refresh lists and profiles.
- Columns per role: a datasource rule `remove_column` (personal details, below). Checked with
  `explain_access` as each role, not a scenario.
- Archive confirm: an action `confirm:` dialog.

## Our design
Table `contact` (datasource `fleeto`):

| column | type | notes |
|---|---|---|
| first_name | string, required | |
| middle_name, last_name | string | |
| name | expr | first, middle, last joined with spaces; title column |
| email | string | not unique |
| group | → vehicle_group | the same groups tree as vehicles |
| image_url | string | photo; files come in chunk 11 |
| is_operator, is_technician, is_employee | bool, default false | the three classifications |
| mobile_phone, home_phone, work_phone, other_phone | string | |
| street_address, street_address_2, city, region, postal_code | string | |
| country | string | ISO 3166 alpha-2 ("LV"); a picker of country names on forms |
| job_title, employee_number | string | |
| birth_date, start_date, leave_date | date | |
| license_number, license_class, license_region | string | Fleetio "License State/Province/Region" |
| hourly_labor_rate | float, EUR | used by work orders (06) |
| archived_at | datetime | set by `archive_contact`, cleared by `restore_contact` |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions from 01 |
| fleetio_user_type | string | import only: `owner`, `admin`, `regular` or empty; shown on the migration screen so the admin knows whom to grant access (users-and-roles.md) |

Relations: `contact.assignments` (has many `vehicle_assignment`), `contact.user` (has one
`app_user` by `app_user.contact`).

Hook (`table/contact.yaml`, `validate`):
- `first_name` not blank: "Enter a first name".
- An archived contact is read-only: an update that changes anything but `archived_at` on a row
  whose stored `archived_at` is set throws "This contact is archived. Restore it to make changes."
- `before_delete`: refuse unless archived ("Archive the contact before deleting it"), and refuse
  when it has vehicle assignments ("This contact has vehicle assignment history; keep it
  archived instead"). Later chunks add their own references (fuel entries, issues, work orders)
  to the same check.

Actions:
- `archive_contact` (row action on `contact`, `atomic: true`, confirm with Fleetio's wording
  minus "background"): sets `archived_at = now`; ends every current or future assignment of the
  contact (`ended_at = now` for current ones; future ones are deleted, since they never started);
  sets the linked `app_user.status = "disabled"` and ends their sessions
  (`session.end_all`). Refuses "You can't archive your own contact" when it is the caller's, and
  "Keep at least one active admin" when it is the last active admin's contact.
- `restore_contact` (row action, shown when archived): clears `archived_at`. Does not give
  sign-in back (Fleetio removes user access; the admin grants it again).
- Who may run them: admin and manager (Fleetio Fleet Manager has "Archive & Delete" on contacts).
  Delete: admin only (desktop binder delete).

Import (`import_contacts`, area `contacts`, in `lib/fleetio_import.rhai`):
- `table/fleetio_contact.yaml` (cmd, read-only) over `contacts` with a param `archived` that
  switches to `contacts/archived`; conditions `updated_after`.
- Upsert `contact:f<id>`; `group` → `vehicle_group:f<group_id>`; `vehicle_operator: null` →
  false; `employee_number` without a leading "#"; `fleetio_user_type` = `user.user_type`;
  `image_url` = `default_image_url`. Rows from `contacts/archived` get `archived_at` = the run's
  start time unless already set. No unit conversions; `hourly_labor_rate` taken as EUR.
- Runs after `vehicle_groups`. `import_all` adds `contacts` after the 01 areas.
- Migration screen row: "Contacts" (Fleetio count, rows here, last run, failures).

Web (`api/fleeto.yaml` entity `contact`; screens in `web/fleeto/`):
- **Contacts** list, as Fleetio's: tabs All / Users / No User Access / Archived; quick filters
  Classification and Group; search on name, email, employee number; columns Name (avatar),
  Email, Classifications chips, Group, User role (from `user.role`, empty = "No access"),
  Assigned vehicles (current assignments' vehicle names). We drop User Status variants, Login
  Count and the role filter drawer (sign-in state lives on the desktop). "Add Contact" for admin
  and manager.
- **Contact profile**: header (photo, name, group, email, classification chips; Edit, Add ▾ with
  "Add Vehicle Assignment"; ⋯ with Archive / Restore); tabs Overview and Vehicle Assignments.
  Overview: Details card with the Fleetio field order; "User access" card (read-only: role or
  "No sign-in. An admin gives access on the desktop."); "Current Vehicle Assignments" card with
  the same empty text. Later chunks add their tabs (Renewal Reminders 08, Issues 05, Service
  Reminders 07, Inspections 09, Work Orders 06).
- **Contact form** (new and edit): Fleetio's sections and labels, minus User Access and SAML.
  Phone width: one column.

## Scenario
`tests/scenarios/contact.yaml`: archive ends assignments and disables the sign-in; an archived
contact refuses edits; delete refused while not archived or with history. The list, filters,
profile and personal-details hiding are reads: checked on the running app (`run_data_script`,
`explain_access` as technician and driver).
