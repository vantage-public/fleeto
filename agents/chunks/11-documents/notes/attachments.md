# Documents and photos on any record: upload, preview, download, thumbnails, the documents list

Covers "Documents list", "Upload documents to any record", "Photos on any record, default image
for vehicles and contacts", "Preview and download a document; thumbnails", "Document expiry date
and reminder", "Who may see a record's attachments", "Delete / rename a document", and the
vehicle photo that replaces 01's initials. The import is in `attachment-import.md`. Studied
2026-12-15: the Photos / Documents drop zones on /parts/new, /work_orders/new, /issues/30 and
/vehicles/6031751 (test records in agents/README.md), /files/documents and its detail page
/files/documents/18339844, and the `images` / `documents` API endpoints before and after.

## What the user sees
- Every record form and record page has two drop zones, **Photos** ("Drag and drop files to
  upload"; the file input accepts ~30 image types incl. HEIC, RAW, TIFF, PDF-as-image) and
  **Documents** (any file). On a record page a file uploads at once ("Uploaded: fleeto-truck.png")
  and the side counters go up (issue #30: comments 2, photos 1, documents 1); on a new record the
  files go with the save. A part has one Photo and one Document zone on its form.
- The vehicle header shows the vehicle's default photo; the vehicle's photo list is behind
  "More → Photos" (not reachable by URL: /vehicles/6031751/photos shows the overview).
- **/files/documents** (sidebar Documents): "Upload Document", tab All Documents, filters
  Document File Type, Document Location Type; columns **File Name, File Size, Location, Auto-Delete,
  Attached To, Labels**. Three uploads of the same PDF were renamed "fleeto-registration.pdf",
  "fleeto-registration(1).pdf", "fleeto-registration(2).pdf"; Attached To "Work Order #104",
  "Issue #30: FLEETO-T Wipers smearing", "BSA104TRNS".
- **/files/documents/18339844**: name, **Download**, Location (BSA104TRNS), Vehicle, Labels (Edit
  Labels), Type PDF, File Size 125 Bytes, Auto-Delete, Last Modified, Uploaded "12/15/2026 by
  Fleeto Admin", "Add Description", Comments.

## What the API shows
- **`images` and `documents` are index endpoints** (features.md assumed none): `images` listed 44
  rows before (Vehicle 20, Contact 18, Issue 6) and 48 after (Part, WorkOrder, Issue, Vehicle
  added); `documents` 0 before, 3 after. Fields: id, name, description, `imageable_type` /
  `imageable_id` (`documentable_*` for documents), file_name, file_mime_type, file_size,
  created_at, updated_at, `file_url` and `full_url` / `full_file_url` (Fleetio CDN links signed
  with a policy that expires in 2113), documents also `labels`. The `filter[imageable_type]`
  parameter is ignored (all 48 came back).
- `vehicles/{id}` has `images_count`, `documents_count` and `default_image_url*` (four sizes) but
  no arrays; `parts/{id}` and `work_orders/{id}` embed `images` / `documents` arrays.
- The default image is one of the record's images: its URL ends in the same file handle
  (`…/uWfDLZKJTfOXjDiuu6Ei`) as that image's `file_url`.
- Records carry `attachment_permissions` ({} everywhere) for per-record visibility by role.

## Anti-patterns
- Photos and documents as two parallel systems (two endpoints, two upload zones, two counters)
  for one thing: a file on a record. Ours: one `attachment` table with `kind` photo / document.
- File names rewritten "(1)", "(2)" to be unique account-wide: ours keeps the uploader's name;
  rows differ by id.
- Per-record `attachment_permissions`: visibility knobs on each record. Ours: one rule per role
  on the table (below).
- "Auto-Delete" dates and labels on documents: unused in the sample; not built (Q-11-2, Q-11-3).
- A photo list that can't be linked to: ours has a Photos tab on each record page.

## What Vantage already does
- Bytes in the database: a `type: binary` column (`file`, and `thumb`), SurrealDB `bytes`, up to
  20 MB a file (`vantage-actions/references/files.md`). Deleting the row deletes the bytes.
- Upload from a browser or phone: `presign_put` signs a PUT to the API's file route
  (`files_route:` in `application.yaml`, already needed by 09's inspection photos); the browser
  sends the bytes straight there; `head` checks what arrived.
- Showing files on web pages: `media:` routes in `api/fleeto.yaml` (row id = URL), checked
  against the table's rules on every request, served inline for JPEG, PNG, WebP, GIF and PDF
  (preview), as a download for anything else (Word, Excel, HEIC). The session cookie
  (`POST /v1/session/cookie` after sign-in) lets `<img>` load them.
- Thumbnails: ImageMagick through a `cmd` datasource (`scripts/thumbnail`), the recipe in
  files.md; stubbed in scenario tests.
- Desktop upload: a `type: file` form field and `put_file`; desktop open: `get_url` + `open_url`.
- **Decision: files stay in the database, not in a bucket.** One self-hosted company install: one
  SurrealDB to back up, no MinIO / S3 to run, no keys. 20 MB per file covers photos and scanned
  PDFs. A company that outgrows it switches to an `object-store` datasource
  (`vantage-actions/references/file-stores.md`) behind the same actions; noted for later, not
  built (Q-11-1).

## Our design

### Table `attachment`
| column | type | notes |
|---|---|---|
| name | string, required, title, searchable | the file name as uploaded, "fleeto-registration.pdf" |
| description | string | "Add description" |
| kind | enum `photo` / `document`, required | photo for `image/*`, else document; labels Photo, Document |
| content_type | string, required | MIME type |
| size | bytes (int) | |
| state | enum, required | `pending` (upload signed, bytes not confirmed), `ready`, `failed`, `download` (imported, bytes still at Fleetio) |
| file | binary | the original |
| thumb | binary | JPEG, at most 320 × 320, photos only; empty when no thumbnail could be made |
| error | string | why `failed` |
| vehicle, contact, vendor, issue, work_order, service_entry, fuel_entry, charging_entry, inspection, part, purchase_order | → each | **the subject: exactly one is set** (as 05's `comment`); a later chunk adds its column and nothing else |
| scope_vehicle | → vehicle | set by `normalise` from the subject: the vehicle itself, or the subject's `vehicle` (issue, work order, service entry, fuel / charging entry, inspection); empty for contact, vendor, part, purchase order. For the group rule |
| subject_type | expr | "vehicle", "issue", … (the set column) |
| subject_label | expr | "BSA104TRNS", "Issue #30 · FLEETO-T Wipers smearing", "Work order #104", "Jacob Silva" — the "Attached to" column |
| is_main | bool, default false | the record's picture (vehicle, contact, part): at most one per subject |
| uploaded_by | → contact | session.contact_id |
| uploaded_at | timestamp | |
| fleetio_file_url | string | import only; cleared once downloaded |
| attempts | int | download workflow bookkeeping |
| conventions | | fleetio_id, fleetio_synced_at, source, created_at, updated_at |

Hooks: `normalise` sets kind from content_type, scope_vehicle from the subject; `validate`:
"Attach the file to one record" (none or more than one subject set), "Files up to 20 MB".

Changes to earlier tables: `vehicle.photo`, `contact.photo`, `part.photo`: **`expr:` columns**
(the id of the record's attachment with `is_main`, none when there is none), not stored
references. So a driver who adds the first photo of a vehicle never writes the vehicle (02 lets
drivers change only its status), and deleting the main photo leaves no stale link. 01's `vehicle.image_url` (Fleetio's URL) is dropped from screens. Relation
`attachments` (has_many by the subject column) on every subject table, with `photo_count` /
`document_count` rollups where the page shows counters.

### One library: `lib/attachment.rhai`
- `subject_column(record_id)`: the column for "vehicle:f6031751" → `vehicle`; refuses "Files
  can't be attached to a meter entry" for a table not in the list.
- `finish(id)`: after the bytes are in: `head` checks them (size equal to the announced size
  when one was announced, else state failed with "The upload is 2,400,000 bytes, not 2,300,000");
  state ready; for photos calls `actions.render_thumbnail(#{ id })` in a `try` (no ImageMagick →
  ready without a thumbnail, the web shows the original scaled); when the subject is a vehicle,
  contact or part and none of its photos has `is_main`, sets `is_main` on this one (the first
  photo becomes the record's picture, as in Fleetio).

### Actions (`kind: script`)
- `start_attachment_upload` (params subject (record id), name, content_type, size; `returns: {
  id, put_url, headers }`): the subject must exist and be readable by the caller ("No such
  issue"); size 1 … 20,971,520 ("Files up to 20 MB"); content_type one of: image/jpeg, image/png,
  image/webp, image/gif, image/heic, image/heif, application/pdf, text/plain, text/csv,
  application/msword, application/vnd.openxmlformats-officedocument.wordprocessingml.document,
  application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,
  application/vnd.oasis.opendocument.text, application/vnd.oasis.opendocument.spreadsheet ("This
  file type isn't accepted. Use a photo, a PDF, an Office document or a text file."); inserts the
  `pending` row (subject column, name trimmed to 200 characters, content_type, size,
  uploaded_by, uploaded_at) and returns the PUT from the nested `sign_attachment_upload` (`kind:
  script`, params id, content_type, size: `presign_put` on `file`, max_size = size; its own
  action so scenario tests stub it, since `presign_put` needs the live file route).
- `confirm_attachment_upload` (param id; `returns: { state: string }`): only the uploader's own
  pending row ("No such upload"); "Nothing was uploaded yet" when `head` finds no bytes; then
  `finish(id)`.
- `upload_attachment` (desktop only; row action on each subject table's binder, "Attach file"):
  a form with a `type: file` field (accept the same types, max 20 MB), inserts the row as ready,
  `put_file`, `finish(id)`.
- `render_thumbnail` (param id): files.md's ImageMagick recipe: `save_to_file` twice, the
  `thumbnail_run` cmd table (`datasource/magick.yaml`, `scripts/thumbnail`: `magick "$1[0]"
  -auto-orient -thumbnail '320x320>' jpg:"$2"`, so a HEIC or a GIF gets a JPEG), `put_file` into
  `thumb`. Stubbed in tests.
- `rename_attachment` (row action; name, description): "Enter a name".
- `delete_attachment` (row action, confirm "Delete fleeto-registration.pdf? This can't be
  undone."): deletes the row and its bytes. Deleting the main photo leaves the record without a
  picture (initials again) until someone picks another.
- `set_default_photo` (row action on a ready photo of a vehicle, contact or part, label "Use as
  main photo"): clears `is_main` on the subject's other photos and sets it on this one. Refuses
  "Only a photo of a vehicle, contact or part can be its main photo". Who: admin, manager, and
  the uploader of the photo.
- `clear_stale_uploads` (desktop toolbar, admin): deletes `pending` rows older than one day, one
  by one.
- API: entity `attachments` read-only, columns without `file` / `thumb`, filters on each subject
  column, kind, state, uploaded_by; actions above except the desktop ones.

### Media routes (`api/fleeto.yaml`)
`/media/files/` (attachment.file, content_type, signed_in, cache 3600) and `/media/thumbs/`
(attachment.thumb, signed_in, cache 86400). The web sets the session cookie after sign-in.
Images use the thumb route in lists and the files route on the record and in the viewer; PDFs open
inline in a new tab; other types download.

### Who (add to `datasource/fleeto.yaml`)
| attachments on | admin | manager | technician | driver |
|---|---|---|---|---|
| vehicle, issue, fuel_entry, charging_entry | all | all (group-limited by scope_vehicle) | read; add; delete own | read; add; delete own |
| work_order, service_entry, part, purchase_order, vendor | all | all | read; add; delete own | none |
| inspection | all | all (group-limited) | read; add; delete own | read and add on their own inspections; delete own |
| contact | all | all | none (personal documents: licence scans) | none |

- Group-limited managers (02) see attachments whose `scope_vehicle` is in their groups, plus those
  with no scope_vehicle except contact ones they may read (contacts are not limited in 02).
- "Delete own" = `uploaded_by == session.contact_id`. Rename follows delete. Refusals as 02:
  "Your role (driver) can't add files to work orders".
- The media routes read through these rules, so a file the session can't read is 404.
- Fleetio's per-record `attachment_permissions` are not imported.

### Screens (web)
- **Attachments panel** (one component, used on every record page: vehicle, contact, vendor,
  issue, work order, service entry, fuel entry, charging entry, inspection, part, purchase
  order): tabs Photos (n) / Documents (n); a drop zone and "Add files" (several at once; on a
  phone "Take photo" with `capture="environment"`); per file a progress bar, then the thumbnail
  or a file-type icon, name, size, uploaded by / when; click opens the **viewer** (photos full
  size with ← → between them; PDF inline; others download); ⋯ Rename, Download, Use as main photo
  (photos of vehicles, contacts, parts), Delete. Errors inline under the file ("Files up to 20
  MB").
- New record forms (issue, fuel entry, work order, …): the same drop zone; the files upload once
  the record is saved (the form keeps them until then), so a phone driver reporting an issue adds
  the photo in the same screen.
- **Vehicle** list and profile: the vehicle's `photo` thumbnail replaces the initials (01); the
  initials stay when there is none. Contacts and parts likewise.
- **Documents** page (sidebar "Documents", Fleetio's place): tabs All, Photos, Documents; quick
  filters "Attached to" type (Vehicle, Contact, Vendor, Issue, Work order, Service entry, Fuel
  entry, Inspection, Part, Purchase order), file type (PDF, image, Office, other), uploaded by,
  date range; search name and description. Columns: thumbnail / icon, Name, Type, Size, Attached
  to (link to the record), Uploaded by, Uploaded. Row click opens the viewer; ⋯ Download, Rename,
  Delete. No upload from this page (files always belong to a record; Q-11-4).
- Desktop: Settings → Files (binder over `attachment`: name, kind, state, size, attached to,
  uploaded; actions Rename, Delete, Clear stale uploads, Open (get_url)), and "Attach file" on
  each subject binder.

## Scenario
`tests/scenarios/attachment.yaml` (fixture `attachments`): start an upload on an issue (pending
row, subject and scope_vehicle set, the stubbed PUT returned); refusals (unknown record type, too
big, wrong type, no subject); confirm before the bytes arrive is refused; confirm with bytes
(fixture `$binary`) makes it ready, makes the thumbnail (stubbed) and makes the first vehicle
photo the vehicle's picture (`is_main`); set another photo as main; delete the main photo. The
PUT itself, media routes and previews: checked live (`curl` on `/media/files/<id>` with and
without the cookie, `api_status`). Who sees which file: `access_test_run` (a driver reads no
work order file and no contact file; a technician can't delete someone else's file).

## Decisions during build (chunk 11, 2026-12-15)
- Built: `attachment` (bytes in `file`, JPEG `thumb`), `lib/attachment.rhai` (subjects, accepted
  types, `prepare`, `finish`, `may_change`), actions `start_attachment_upload`,
  `sign_attachment_upload` (stubbed in tests), `confirm_attachment_upload`, `render_thumbnail`
  (`datasource/magick.yaml`, `scripts/thumbnail`, `table/thumbnail_run.yaml`), `rename_attachment`,
  `delete_attachment`, `set_default_photo`, `clear_stale_uploads`, desktop `upload_attachment`
  (+ form); desktop Documents → Documents and Photos; an `attachments` relation tab on every
  subject table; `photo` expressions on vehicle, contact, part; API entity `attachments` (no
  bytes) and media routes `/media/files/`, `/media/thumbs/` (401 without a session, checked).
- **No hooks on `attachment`**: a hook gets the row's bytes on `put_file` and scripts stop at
  1 MB, so photos over 1 MB failed. Every writer calls `prepare()` instead. FEEDBACK.md.
- Who: reads in the role rule by stored keys (`subject_type`, `inspector_key`; no
  `surreal::expr`, so scenario tests run it): technicians every file but a contact's; drivers
  vehicle, issue, fuel, charging and their own inspection files; limited managers through
  `scope_vehicle`'s group (files without a vehicle stay). Adding is checked per role in
  `start_attachment_upload` ("Your role (driver) can't add files to work orders"); writes only
  through the actions (the table's own rule on `state`); rename / delete / main photo: admins,
  managers, or the uploader.
- `start_attachment_upload` isn't atomic (actions can't be called inside an atomic run); when
  signing fails it removes its pending row and fails with "File storage isn't set up yet: an admin
  has to set the file key (FILES_ROUTE_KEY). The file wasn't uploaded." — the state until
  `SECRET_FILES_ROUTE_KEY` is set. Live uploads not tried (key not set).
- "Attach file" on each subject binder became one desktop "Upload file" toolbar action on the
  Documents page that asks for the record id (a row action binds one table).
- The fixture `tests/fixtures/attachments.json` gained `subject_type` / `inspector_key` (what
  `prepare()` stores), so the driver's rule finds the rows.
