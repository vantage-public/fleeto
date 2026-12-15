# Importing Fleetio's photos and documents

Covers "Import documents and photos for every imported record" and "Pull a vehicle's documents
and photos with Pull from Fleetio", plus the inspection photos 09 left as `fleetio_file_url`.
Studied 2026-12-15: the `images` and `documents` endpoints (44 → 48 images, 0 → 3 documents after
the test uploads), `vehicles/6031766` (default image URLs, counts, no arrays), `parts/9679469`
and `work_orders/22930178` (embedded arrays).

## What the API shows
- Two index endpoints cover every record: `images` (imageable_type / imageable_id) and
  `documents` (documentable_type / documentable_id), each with file_name, file_mime_type,
  file_size, description, created_at, updated_at, file_url (Fleetio's CDN, signed, policy expiry
  2113, so a stored link still downloads months later). So **no per-record calls are needed**:
  `features.md` assumed per-record arrays only.
- Types seen: Vehicle, Contact, Issue, WorkOrder, Part. Fleetio also attaches to ServiceEntry,
  FuelEntry, Vendor, SubmittedInspectionForm, PurchaseOrder, renewal reminders, Expenses, Places
  and Equipment (all record pages have the drop zones).
- The `filter[imageable_type]` query parameter is ignored; `updated_after` (`filter[updated_at]`)
  is the incremental filter as for every list.
- A record's default photo is the image whose `file_url` handle (last path segment before `?`)
  equals the handle at the end of the record's `default_image_url`.

## Anti-patterns
- Fleetio's CDN at run time: never. Every file is copied into Fleeto's own database; the stored
  `fleetio_file_url` is used only by the import and cleared after the download (ground rule:
  Fleeto works with Fleetio switched off).

## What Vantage already does
- A workflow over rows in a set with retries (`vantage-actions/references/workflows.md`): the
  download queue is `attachment.state == "download"`, `attempts` counts failures.
- `put_file` stores a file from the run's temp dir into the binary column; a `cmd` table runs
  `scripts/fleetio` (already the import's datasource) to fetch it.

## Our design
### Rows: `import_attachments` (migration row "Documents and photos")
- `table/fleetio_image.yaml` and `table/fleetio_document.yaml` (cmd `list images` / `list
  documents`, condition `updated_after`).
- Each image → `attachment:fi<id>`, each document → `attachment:fd<id>` (the two id ranges may
  overlap, so two prefixes); kind photo for images, `kind` by content type for documents; name =
  file_name (or name when set), description, content_type = file_mime_type, size = file_size,
  uploaded_at = created_at, uploaded_by empty, state `download`, fleetio_file_url = file_url,
  fleetio_id, source fleetio. A re-import whose row is already `ready` with the same size updates
  name and description only (no second download).
- Subject by type: Vehicle → vehicle:f<id>, Contact → contact, Vendor → vendor, Issue → issue,
  WorkOrder → work_order, ServiceEntry → service_entry, FuelEntry → fuel_entry, ChargingEntry →
  charging_entry, SubmittedInspectionForm → inspection, Part → part, PurchaseOrder →
  purchase_order. Any other type: no row, an `import_error` "Photo 311521731 is attached to a
  VehicleRenewalReminder; Fleeto keeps no files there". A subject not imported yet (its area not
  run): no row, `import_error` "Issue 21073634 isn't imported yet; import issues first" (the next
  run picks it up: the area's last `ok` start isn't moved past a run with such errors — the import
  uses a full read when the previous run had them).
- Default photos: after the rows, `import_vehicles` / `import_contacts` / `import_parts` (and
  this import for rows it adds) set `is_main` on the attachment whose fleetio_file_url handle
  equals the record's `default_image_url` handle (and clear it on its siblings). 01's import keeps Fleetio's handle in a new
  column `fleetio_photo_handle` on vehicle, contact and part for this match.
- Runs after every area that owns subjects. `import_all` appends it last.
- `pull_vehicle` adds: images and documents of this vehicle and of its issues, work orders,
  service entries, fuel entries and inspections that were just pulled — read from the same index
  lists with `updated_after` = the area's last run (the index can't be filtered by record; the
  pull filters the rows in the script and says so in its message).

### Bytes: `download_attachment` and the workflow
- `workflow/download_fleetio_files.yaml`: source `attachment`, where `state == "download"`,
  action `download_attachment`, columns `{ attempts: attempts, last_error: error }`,
  max_attempts 5, run_as the service account (07's `worker@fleeto.local`), `start: auto`. It
  respects the rate limit through `scripts/fleetio` (the CDN isn't the API, but the same spacing
  keeps it polite).
- `download_attachment` (row action, `kind: script`): needs a writable path in the run's temp
  dir. Vantage gives one only through `save_to_file`, so (as files.md's thumbnail recipe): a
  one-row internal table `file_scratch` (`file_scratch:blank`, a 1-byte binary, never in the API)
  → `save_to_file` gives a temp path → `table("fleetio_file").where("url",
  row.fleetio_file_url).where("output", path).list()` runs `scripts/fleetio download <url>
  <path>` (which refuses any path outside a `/vantage-run-` temp dir, and any URL not on
  `cloudfront.net` / `fleetio.com`) → `put_file` into `file` → `lib/attachment.rhai finish(id)`
  (size check against Fleetio's file_size, thumbnail, default photo) → `fleetio_file_url` cleared.
  A file over 20 MB: state failed, error "Fleetio file is 31 MB; Fleeto keeps files up to 20 MB"
  and an `import_error`. If the implementer finds a direct way to name a temp path, use it and
  drop `file_scratch`.
- 09's inspection answer photos (`inspection_answer.fleetio_file_url`) go through the same
  action with the target table and column as parameters (`download_file(table, id, column)` in
  `lib/attachment.rhai`), from a second workflow over `inspection_answer` where
  `fleetio_file_url != NONE`.
- The migration page's "Documents and photos" row shows rows imported and "downloads waiting: 12,
  failed: 1" (counts of `state`), with the failures' errors in the health report.

### Who
Admin only (as every import, 02).

## Scenario
Imports are checked live against the trial (`import_attachments` then the workflow once; the 48
images and 3 documents arrive, BSA104TRNS shows its photo, issue #30 has one photo and one PDF);
not a scenario (it reaches outside). The `finish()` step it shares is in
`tests/scenarios/attachment.yaml`.

## Decisions during build (chunk 11, 2026-12-15)
- Built: area `attachments` ("Documents and photos", last in `import_all`), `table/fleetio_file.yaml`
  (images and documents index lists, and one download), `scripts/fleetio download <url> <path>`
  (Fleetio's CDN hosts only, run temp files only, 20 MB), `table/file_scratch.yaml` (one 1-byte row
  whose `save_to_file` copy is the writable path), `download_attachment` +
  `workflow/download_fleetio_files.yaml`, `download_answer_photo` +
  `workflow/download_answer_photos.yaml` (09's answers); `pull_vehicle` pulls the vehicle's and its
  pulled records' files.
- Security fix (review): `scripts/fleetio download` fetches only `https://d8g9nhlfs6lwh.cloudfront.net`
  (exact host, no credentials, no redirects, 20 MB, 60 s timeout) and writes only an existing
  regular file, not a symlink, directly inside a `vantage-run-*` dir whose parent is Vantage's file
  cache (`~/Library/Caches/vantage-ui/files`, `~/.cache/vantage-ui/files`) or the system temp
  folder (real paths), through a new O_EXCL|O_NOFOLLOW file renamed over it;
  `table/fleetio_file.yaml` refuses values starting with `-`, other hosts and other paths first.
  `fleetio_*` tables are never API entities. `tests/fleetio-download.sh` shows 14 bad hosts and
  paths refused; a real download through `download_attachment` still works.
- Main photos: a vehicle's or contact's handle comes from its existing `image_url` (no new
  column); parts keep `fleetio_photo_handle`.
- Imported live: 48 images + 3 documents → 51 attachments, all downloaded and ready, 48
  thumbnails; 39 main photos (20 vehicles, 18 contacts, 1 part). Fleetio's sample inspection
  answers carry no photo URL, so the answer download is built but untried on data.
