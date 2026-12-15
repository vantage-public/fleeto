# 11 Documents and photos: questions

## Open
- none

## Answered (by default, user away)
Decided 2026-12-15 from `agents/README.md` decisions ("keep things simple", one self-hosted
company install) and what the trial shows. Review and overrule any of them.

- Q-11-1 (Where files live): → **in the SurrealDB database** (`type: binary`, up to 20 MB a
  file), not a bucket: one thing to back up, no object store to run. A company that needs bigger
  files or a CDN later switches to an `object-store` datasource behind the same actions.
- Q-11-2 (Document auto-delete / expiry dates, Fleetio's "Auto-Delete" column): empty in the
  sample. → **Not built.** Expiring paperwork (insurance, registration) is a renewal reminder
  (08) with the document attached to the vehicle.
- Q-11-3 (Labels on documents): → **not built**; search by name and filter by type and record.
- Q-11-4 (Upload from the Documents page without a record): → **no**; every file belongs to a
  record (vehicle, contact, vendor, issue, work order, service entry, fuel or charging entry,
  inspection, part, purchase order). The Documents page lists and searches them.
- Q-11-5 (Per-record attachment permissions): → **not built**; one rule per role on the
  `attachment` table (contact files are visible to admins and managers only; drivers see files on
  vehicles, issues, fuel and charging entries and their own inspections).
- Q-11-6 (Accepted file types): Fleetio's photo picker accepts ~30 image formats incl. RAW and
  TIFF, documents anything. → photos JPEG, PNG, WebP, GIF, HEIC/HEIF; documents PDF, Word, Excel,
  OpenDocument, plain text and CSV. Anything else is refused with a clear message.
- Q-11-7 (Main photo): → the first photo of a vehicle, contact or part becomes its picture;
  "Use as main photo" changes it; deleting it leaves the initials.
- Q-11-8 (Renewal reminders, expenses, places, equipment files in Fleetio): → not attachable in
  Fleeto; the import lists such files as import errors ("Fleeto keeps no files there").

## Postponed
- none
