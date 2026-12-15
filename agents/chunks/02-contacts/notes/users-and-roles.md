# User access and the four roles

Covers "User access: give a contact a sign-in, revoke it", "Fixed roles" and "Drivers see their
own assigned vehicles and entries on the web". Studied 2026-12-15: contact edit form, Settings →
Roles (each default role's permission sheet), Record Sets.

> **Revised by the user, 2026-12-15. This overrides the design below where they differ.**
> Keep roles simple and native: use Vantage's own roles (`vantage-queries/references/roles.md`),
> a fixed set (admin, manager, technician, driver) declared in the app. To change what a role may
> do, the admin edits the app; there is no role matrix in `lib/roles.rhai` beyond what the native
> role rules need, and no permission tables. User administration is plain desktop binder editing
> of `app_user` (role column, a disabled flag), plus the one action Vantage needs to set a
> password. Drop `grant_user_access` / `revoke_user_access` / `set_user_role` if a desktop edit
> does the same. Managers (and other roles where it fits) can be limited to their group/region.
> The web admin is limited; the Vantage desktop user is the unlimited, company-wide admin.
> The web sign-in page has one demo button per role that fills that demo account's credentials.

## What the user sees
- A user in Fleetio is a contact with user access. Contact edit form, "User Access": radio
  "Enable Access to Fleetio" / "No Access" ("This Contact will not have access to your Fleetio
  account and will not receive any notifications."). Enabling shows:
  - Login Information: Email ("An email invitation with instructions to create a password will
    be sent immediately"), "Delay email invitation…", Message (optional), or Username/Password
    ("Username must have at least 3 characters"); Language.
  - User Type & Permissions: "Copy from Existing Contact"; Regular User ("assigned a Role and
    Record Sets") or Administrator ("can access some Account Settings and can view, edit, and
    delete all records"); Role * (default Fleet Manager; "Manage Roles"); Record Sets for
    Vehicles, Contacts, Part Locations, Inspection Forms (each "Full Access" by default).
- Contacts list columns User Status (No Access, Needs Invite, Invited, Active, Dormant,
  Deactivated), User Type (Account Owner, Administrator, Regular User), User Role, Login Count.
- Settings → Roles: four default roles, editable: **Fleet Manager** (Default) "Create, view, and
  edit records across most Fleetio modules"; **Operator** "Create fuel entries and issues,
  submit inspections, view service, and more"; **Technician** "Create issues, service entries,
  and other activities related to maintenance and repairs"; **Viewer** "View-only access across
  most Fleetio modules". Record Sets: none defined (everyone sees every record).

Permission sheets of the defaults, for the areas of chunks 01–03 (from the role editor):

| module | Fleet Manager | Technician | Operator |
|---|---|---|---|
| Vehicles | full (create, edit, financials, archive/delete, assignments) | view, update status | view, update status, manage vehicle assignments |
| Meter entries | full | create, view | create, view |
| Contacts | full (basic and personal details) | none | view basic details only (email, group, classifications) |
| Vendors | full | view, create | view |
| Places | full | view | view |

Later modules for the record (used by chunks 04–10): Operator creates fuel entries and issues,
submits inspections, views service entries, work orders and reminders, no parts, no expenses, no
reports. Technician creates/edits issues, service entries, work orders (with labour), service and
renewal reminders, parts; views faults and recalls; no fuel, no expenses, no reports. Fleet
Manager: everything except telematics devices and MCP.

## What the API shows
- `contacts` carries `user` {id, email, username, time_zone, user_type} and
  `account_membership_id` for contacts with access. Roles, record sets and the users list are not
  in the public API (`users` has only `users/me`). Passwords never leave Fleetio, so imported
  people can't sign in until an admin gives them access in Fleeto.

## Anti-patterns
- Permissions as a matrix of ~150 checkboxes per role, editable per account: powerful but
  nobody can tell what a role does without opening it. We ship four fixed roles whose rules are
  in the data layer (the decision); a role editor is "Around the request".
- A sign-in setting in the middle of a person's form (above): our sign-in is a separate admin
  action.
- "View Contact Personal Details" enforced by the screen: ours removes the columns in the data
  rule, so the API never sends them.

## What Vantage already does
- Sign-in: `application.yaml` `session:` with identity `app_user` (01), the `sign_in` /
  `sign_out` script actions and `session.check_password`; the web signs in through the API's
  `sign_in`. Nothing to build beyond 01.
- Admin password reset: `session.set_password` from a desktop row action; it also ends the
  person's sessions.
- Sign out everywhere: `session.end_all(id)`.
- Role in the session: a declared session field the sign-in copies from `app_user.role`.
- Seeing what a role sees: `session.assume` from the desktop identity menu; `explain_access` and
  `access_test_run` for checks.
- Column hiding per role: datasource rule `remove_column`; row and write limits per role: rule
  `script:` with `before_insert` / `before_update` / `before_delete`.

## Our design
`app_user` (01) gains:

| column | type | notes |
|---|---|---|
| contact | → contact, unique | the person this sign-in belongs to; required except for the first admin created before contacts exist |
| status | string `active` / `disabled`, default `active` | `disabled` signs the person out (via `valid:`) |
| role | string `admin` / `manager` / `technician` / `driver` | enum with labels Admin, Fleet manager, Technician, Driver |
| last_sign_in_at | datetime | stamped by `sign_in` (replaces Fleetio's Login Count) |

`app_user.email` stays unique. Session fields: `user_id`, `user_name`, `role`, `contact_id`.
`valid:` = `identity.status == "active" && identity.role == session.role` (a role change or a
disable signs the person out on their next request).

Desktop actions (admin only: `session.is_desktop() || session.role == "admin"`; the identity
writes run only on the desktop):
- `grant_user_access` (row action on `contact`; form: role, first password, masked): refuses
  "Add an email to this contact first" when the contact has no email, "This contact is archived"
  when archived, "<email> already has a sign-in" when an `app_user` has that email, "This contact
  already has a sign-in" when linked. Inserts `app_user` {email, name, contact, role, status
  active} and calls `session.set_password(id, password)` (at least 8 characters: "Use at least 8
  characters"). The admin passes the password on; no invitation email (notifications are
  channel-neutral and come in 07; an "invite" can be added then).
- `revoke_user_access` (row action on `contact` and `app_user`): `status = disabled`,
  `session.end_all`. Refuses "Keep at least one active admin" for the last active admin, and
  "You can't revoke your own access".
- `set_user_role` (row action on `app_user`; form: role): changes `role`; same last-admin check.
  Sessions end through `valid:`.
- `reset_password` (row action on `app_user`): `session.set_password`.
- Desktop pages: Settings → Users (binder over `app_user`: email, name, contact, role, status,
  last sign-in; actions above). `app_user` is never an API entity.

Roles (datasource rules on `fleeto`, one shared `lib/roles.rhai` with the role matrix so each
rule script reads one function; the desktop's own session has full access):

| table | admin | manager | technician | driver |
|---|---|---|---|---|
| vehicle, vehicle_group, vehicle_status, vehicle_type, fuel_type | all | all (no delete of statuses/types/groups) | read; update `status` only | read; update `status` only |
| meter_entry | all | all | read, insert | read, insert |
| contact | all | all | read; personal columns removed | read; personal columns removed |
| vehicle_assignment | all | all | read | read |
| vendor | all | all | read, insert | read |
| place | all | all | read | read |
| import_run, import_error, migration actions | all | none | none | none |

- "Personal columns" = mobile/home/work/other phone, street_address, street_address_2, city,
  region, postal_code, country, birth_date, employee_number, job_title, start_date, leave_date,
  license_number, license_class, license_region, hourly_labor_rate, fleetio_user_type. Keyed in
  the rule on a column only `contact` has (`license_number`), whose script removes them all, so
  `vendor.city` stays visible.
- Fleetio's Technician has no contact access at all; we let technicians read basic contact
  details because work orders (06) and issues (05) show who did what.
- Fleetio's Operator may "Manage Vehicle Assignments"; our driver may not (assignments are the
  manager's task; see questions).
- Write refusals read "Your role (<role>) can't <add|change|delete> <thing>", e.g. "Your role
  (driver) can't change vehicles except their status".
- The web shows only what the role may do (`when:` on buttons) but the rules are the boundary.
- Drivers' web home is "My vehicles": vehicles with a current assignment to `session.contact_id`
  (a list filter, not a rule: drivers may read every vehicle, as Fleetio's default "Full Access"
  record set gives them). Fleetio's Viewer role is not built (question). Record Sets
  (per-group limits) are "Around the request".

Import: Fleetio users can't be imported (no API, no passwords). The import keeps
`contact.fleetio_user_type`; the migration screen shows a "Users" row: "N contacts had Fleetio
access (owner/admin/regular); M have a Fleeto sign-in", with a link to the contacts filtered by
`fleetio_user_type` set and no `user`. Suggested role: owner/admin → admin, regular → manager.

## Scenario
`tests/scenarios/contact.yaml`, scenario `user-access`: grant refused without email / for a
taken email / twice; revoke and last-admin refusals. Fixture `tests/fixtures/people.json` is
hand-written (vehicles, readings, four contacts, one admin `app_user`, Shell); refreeze it from
`local` with `test_freeze` once the tables exist. If `session.set_password` can't run in a
scenario, move the password step of `grant_user_access` into a nested `set_first_password`
script action and stub it in the scenario. Sign-in itself and what each role reads or
writes are access checks: `access_test_run` with one test per role row of the table above
(`tests/access/roles.yaml`, written by the implementer with `vantage-verification`
references/access-tests.md), plus `explain_access` for the removed contact columns.

## Decisions during build (chunk 02, 2026-12-15)
- **Roles are one native rule.** `datasource/fleeto.yaml` `invariants.id.script` is the whole role
  model: admin everything; manager everything but imports (and no delete of groups/statuses/types/
  fuel types); technician and driver read, change only a vehicle's `status`, add meter entries,
  personal contact columns removed; technician also adds vendors. Deny by default: an unknown
  role reads nothing, and a table not listed fails its build with "add it to datasource/fleeto.yaml".
  No `lib/roles.rhai`, no permission tables. Checked by 45 access cases in `tests/access/`.
- **Session and identity on their own datasource.** Vantage refuses a session/identity table on a
  datasource with rules, so `app_user` and `session` moved to `datasource/auth.yaml` (same
  SurrealDB database, no rules). `contact.user_role` / `has_access` read `app_user` through an
  `expr:` (no relation into the identity table, which Vantage refuses).
- **Manager group limit.** `app_user.group` (optional). Sign-in puts that group and its subgroups
  in `session.group_ids` (comma-joined); the rule narrows `vehicle` by group and `meter_entry` /
  `vehicle_assignment` by their vehicle's group (`with_condition`, since SurrealDB rules take no
  relation closures). Contacts, vendors and places are not limited. The demo manager is limited to
  Tennessee. Vehicles without a group are hidden from a limited manager.
- **User admin = desktop binder over `app_user`** (role, status, contact, group) plus two actions
  Vantage needs: `grant_user_access` (row on a contact: creates the sign-in and sets the first
  password with `session.set_password`) and `set_password`. `revoke_user_access` and
  `set_user_role` were dropped: editing `status` / `role` does it, `valid:` signs the person out
  (`identity.status != "disabled" && identity.role == session.role`). The `app_user` hook keeps
  one active admin ("Keep at least one active admin"). The contact scenario's revoke steps became
  desktop edits of `app_user.status`.
- **Archive with a sign-in is desktop-only.** Web sessions can't reach the identity table, so on
  the web `archive_contact` refuses a contact that has a sign-in ("… has a sign-in; an admin
  archives them on the desktop"). On the desktop it ends assignments (atomic block), then disables
  the sign-in and ends its sessions (outside the block: the sign-in is on `auth`, and signing out
  can't be rolled back).
- **`last_sign_in_at` is not stamped**: a signed-out `sign_in` run can't write the identity table.
  The column stays for later; see FEEDBACK.md.
- **Search columns hold no personal data.** `contact.search_text` is names and email only, since
  every role reads it (security review); employee numbers are searchable on the desktop binder.
- **Web writes go through actions**: `save_contact`, `assign_vehicle`, `unassign_vehicle`
  (row), `archive_contact` / `restore_contact` (row). Entities stay read-only.
- Driver home is "My vehicles" (`vehicle.current_operator == session contact`, a list filter).
  `sign_in` returns `contact` for it.
- Scheduler: Week / Month timeline plus the List view; no Day view and no menu on a bar yet.
- **Security review fixes (2026-12-15, during chunk 04/05).** (1) The group limit fails closed:
  `sign_in` sets `session.limited = "yes"` whenever `app_user.group` is set and refuses the sign-in
  when that group no longer resolves; the rule shows no vehicle-scoped rows to a limited session
  with empty `group_ids`. (2) `archive_contact` sees every assignment (an `exceptions:` entry on the
  rule) and refuses a limited manager whose contact also drives vehicles outside their groups ("This
  contact also drives vehicles outside your region; ask an admin"). (3) `contact.current_vehicles`
  (a raw subquery past the row scope) is removed for limited managers. Tests: access cases in
  `vehicle.yaml` (limits.broken_manager) and `contact.yaml`, scenario `limited-manager-archive`.
