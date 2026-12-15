# 11 Documents and photos: features

Frontend = Fleetio screen path (account prefix dropped), backend = Fleetio API endpoint
(`/api/v1/` unless noted), database = our proposed SurrealDB table.

Fleetio has no documents index endpoint: each record carries `documents` and `images` arrays
(with `documents_count`, `images_count`), and uploads go through `uploads/policies`.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Documents list (all records): name, attached to, type, size, uploaded by/at, labels | /files/documents | none (per-record `documents`) | document | not yet | | 0 in sample |
| Upload documents to any record (vehicle, contact, vendor, issue, work order, service entry, fuel entry, part, renewal) | each record's Documents tab | uploads/policies, record `documents_attributes` | document | not yet | | file store to decide (local disk or bucket) |
| Photos on any record, default image for vehicles and contacts | each record's Photos tab | record `images`, `default_image_url` | image | not yet | | |
| Preview and download a document; thumbnails for photos | /files/documents/:id | record `documents[].file_url` | document | not yet | | |
| Document expiry date and reminder | /files/documents | none | document | not yet | | ask if they use it |
| Who may see a record's attachments (per role) | each record | record `attachment_permissions` | (rules) | not yet | | |
| Delete / rename a document | /files/documents | none | document | not yet | | |
| Import documents and photos for every imported record (download files, store locally) | (ours) | per-record `documents`, `images` on vehicles, issues, work_orders, service_entries, fuel_entries, contacts | document, image | not yet | | slow: one call per record with a non-zero count |
| Pull a vehicle's documents and photos with "Pull from Fleetio" | (ours) | vehicles/{id} | document, image | not yet | | |
