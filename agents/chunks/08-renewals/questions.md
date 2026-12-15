# 08 Renewals: questions

## Open
- none

## Answered (by default, user away)
Decided 2026-12-15 from `agents/README.md` decisions ("keep things simple") and what the trial
shows. Review and overrule any of them.

- Q-08-1 (One table or two): Fleetio keeps vehicle and contact renewals (and their types) apart.
  → **One `renewal` table and one `renewal_type` table** with a subject column; two web lists
  (Vehicle Renewals, Contact Renewals) over it. Half the code, same screens.
- Q-08-2 (How to renew): /vehicle_renewal_reminders/3623082 has only Edit; renewing = typing the
  next due date. → **A Renew action**: renewed on, next due date (suggested from the type's new
  "renews every N months"), optional cost booked as an expense of the type's expense type, a
  note; the renewal's timeline keeps the history. Editing the due date by hand still works.
- Q-08-3 (Who manages renewals): Fleetio's Technician may manage renewal reminders. → **admin and
  manager** (managers within their group) write; technicians read; drivers read vehicle renewals
  and their own contact renewals.
- Q-08-4 (Contact `license_expiration` from Fleetio): Fleetio moved it to contact renewals. → **Not
  turned into a renewal** on import; the contact renewals are imported as they are.
- Q-08-5 (Who is notified): Fleetio uses watchers. → vehicle renewals: **every admin and manager**
  (group-limited), as service reminders; contact renewals: the same **plus the contact
  themselves** when they have a sign-in (it's their licence). Daily scan, repeat weekly, as 07.
- Q-08-6 (Default threshold): Fleetio's is 3 weeks. → **3 weeks**.

## Postponed
- none
