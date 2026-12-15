# 11 Documents and photos: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our SurrealDB table.

Correction 2026-12-15: Fleetio **does** have index endpoints, `images` and `documents`
(imageable / documentable type and id), so the import needs no per-record calls. Uploads in
Fleetio go through its own CDN; ours go into the database (`attachment.file`, Q-11-1).

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Documents list (all records): name, attached to, type, size, uploaded by/at | /files/documents | documents, images | attachment | partly | | attachments.md |
| Upload documents and photos to any record (vehicle, contact, vendor, issue, work order, service entry, fuel / charging entry, inspection, part, purchase order) | each record's Photos / Documents zones | record forms, uploads | attachment | partly | attachment.yaml#attach | attachments.md |
| Photos on any record, main photo for vehicles, contacts, parts (replaces 01's initials) | each record | `default_image_url`, images | attachment.is_main, vehicle/contact/part.photo (expr) | built | attachment.yaml#attach | attachments.md, Q-11-7 |
| Preview and download a document; thumbnails for photos | /files/documents/:id | file_url | attachment.file, thumb; media routes | built | attachment.yaml#attach (thumbnail stubbed) | attachments.md |
| Document expiry date and reminder (Auto-Delete) | /files/documents | none | | postponed | | Q-11-2: not built |
| Who may see a record's attachments (per role) | each record | `attachment_permissions` | rule on attachment | built | | Q-11-5, access tests |
| Delete / rename a document | /files/documents/:id | none | attachment | built | attachment.yaml#attach (delete) | attachments.md |
| Labels on documents | /files/documents | documents.labels | | postponed | | Q-11-3: not built |
| Import documents and photos for every imported record (download files, store in the database) | (ours) | images, documents (index lists) | attachment | built | | attachment-import.md |
| Pull a vehicle's documents and photos with "Pull from Fleetio" | (ours) | images, documents (filtered in the script) | attachment | built | | attachment-import.md |
| Download 09's inspection answer photos | (ours) | submitted inspection `file_url` | inspection_answer.file | partly | | attachment-import.md |

Partly / postponed (2026-12-15): uploads are built but off until SECRET_FILES_ROUTE_KEY is set
(the panel says "File storage isn't set up yet"); the Documents list has no file-type or date
filters yet (the API now filters `content_type`); no drop zone on new-record forms; auto-delete
and labels not built (Q-11-2, Q-11-3); the answer-photo download is untried (no Fleetio answer
has a photo).
