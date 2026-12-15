# 02 Contacts, users and vehicle assignments: questions

## Open
- none

## Answered (by default, user away)
Each was decided from `agents/README.md` decisions and Fleetio's behaviour, 2026-12-15. Review
and overrule any of them.

- Q1 (Overlap rule): /vehicle_assignments, Add Assignment on a vehicle that already has an open
  assignment. One operator per vehicle at a time, or several? → **One per vehicle at a time**, as
  Fleetio ("can't overlap existing assignments"); an operator may hold several vehicles at once
  (Fleetio accepts it). Our addition: the dialog offers "End <name>'s assignment at this start"
  instead of only failing.
- Q2 (Driver scope): /contacts/:id user access, Record Sets. Should a driver see only their
  assigned vehicles? → **Drivers read every vehicle** (Fleetio's default record set is "Full
  Access" and an operator logs fuel for any vehicle); their web home is "My vehicles" (current
  assignments). A per-group limit (Record Sets) is "Around the request".
- Q3 (Driver and assignments): Fleetio's default Operator role has "Manage Vehicle Assignments".
  → **Drivers can't change assignments**; only manager and admin. Safer default for a company
  app; one line in `lib/roles.rhai` to change.
- Q4 (Technician and contacts): Fleetio's Technician has no contact access. → **Technicians and
  drivers read basic contact details** (name, email, group, classifications, photo); personal
  details (phones, address, birth date, licence, pay rate…) are removed for both. Work orders and
  issues show people's names, so "none" would break them.
- Q5 (Viewer role): Fleetio has a fourth default role, Viewer (read-only). → **Not built**; the
  four roles are admin, manager, technician, driver (the decision). A read-only role is one more
  branch in `lib/roles.rhai` if wanted.
- Q6 (Inviting users): Fleetio emails an invitation to set a password. → **The admin sets a first
  password on the desktop** (`grant_user_access`) and passes it on; Fleeto sends nothing. An
  invite through the channel-neutral notification flow can come with chunk 07.
- Q7 (Fleetio users on migration): the API has no users list and no passwords. → **Import keeps
  `fleetio_user_type`** on each contact; the migration screen lists contacts that had Fleetio
  access and the admin grants Fleeto sign-ins (owner/admin → admin, regular → manager suggested).
- Q8 (Ending odometer lower than the latest reading): Fleetio accepted 4000 mi when the vehicle
  showed 4082 mi. → **Refused** by the chunk 01 meter rule, with its message.
- Q9 (Blank start date): Fleetio stores "always" from one dialog and "now" from another. →
  **Blank = since always** everywhere.
- Q10 (Archive a contact): Fleetio ends assignments and removes user access. → **Same**, in one
  atomic action; future (not yet started) assignments are deleted; restore doesn't give the
  sign-in back. The last active admin's contact can't be archived.
- Q11 (Delete a contact): → only archived contacts with no history; otherwise "keep it archived".
- Q12 (Licence expiration): in the API, not on the form. → Not stored on the contact; chunk 08
  turns it into a contact renewal reminder on import.
- Q13 (Merge contacts, View Record History, Manage Integration Links, Login Count, User Status
  variants Needs Invite / Invited / Dormant, Language, SAML ID): → **left out of the chunk**;
  Merge and Record history added to "Around the request" in `agents/chunks.md`. Our users have
  `last_sign_in_at` instead of a login count.
- Q14 (Watchers): Fleetio makes the operator a watcher of the vehicle. → No watcher rows; the
  notification flow (07) reaches a vehicle's current operator through the assignment.

## Postponed
- none
