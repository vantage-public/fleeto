# Inspection forms: list, builder, item types, form settings, import

Covers "Inspection forms list", "Form builder", "Form settings" and "Import inspection forms with
items". Studied 2026-12-15 in the trial: /inspection_forms (empty), /inspection_forms/new,
the item builder /inspection_forms/738308/inspection_items/edit, the form's tabs (Inspection
Items, Workflows, Vehicles & Schedules), Settings → Inspection Settings; created form 738308
"Fleeto Test Daily Check" with 8 items (agents/README.md, Test records); the API before and
after.

## What the user sees
- **/inspection_forms** "Inspection Forms": "Start Inspection", "Add Inspection Form"; tabs
  Active / Archived; filter Title. Rows: Title, description, counts Items 8, Workflows 1,
  Vehicles 1, Submissions 0. Empty state: "Easily customize forms, automate workflows, and
  schedule recurring inspections."
- **New form** "Details": Title *, Description, Copy from Template ("Use a pre-loaded vehicle
  checklist as a starting point": Driver Asset Inspection Report (Simple), (Full), MOT
  Inspection Checklist, Accident Report, Trailer Inspection, Forklift Inspection, BIT Periodic
  Inspection, COVID-19 Post-Trip Asset Disinfection), Color, **Enable Location Exception
  Tracking** (on), **Prevent Use of Stored Photos** (on; "Users will only be able to attach
  photos by taking them with the device's built-in camera"). "Issue Resolution and Compliance":
  Open Issues "Show open issues for chosen asset on inspection form"; Resolved Issues "Display
  resolved issues to inspectors" (on), "created by this form only / this form and other forms",
  "Require inspectors to sign and confirm resolved issues before continuing" (on). Saving opens
  the builder.
- **Builder** "New Inspection Items": a right-hand panel of item types **Date / Time, Dropdown,
  Free Text, Meter Entry, Number, Pass / Fail, Photo, Signature, Section**; each click appends a
  card; the label is edited in place ("Enter Inspection Item Label *"); cards collapse and
  reorder. Per type:
  - every item: **Required** (on by default), Short Description; most: Instructions (rich text);
  - Meter Entry: Require Secondary Meter, Require Photo Verification (both on by default);
  - Pass / Fail: Pass Label (Pass), Fail Label (Fail), Enable N/A option, Require photo or
    comment for "Pass" / for "Fail";
  - Number: Passing Range Minimum / Maximum ("No Minimum" / "No Maximum"), require photo or
    comment for Pass / Fail;
  - Dropdown: Choices, each with "Fail item if chosen"; Add Choice; require photo or comment;
  - Free Text, Photo, Signature, Date / Time: Required, descriptions only; Section: a heading.
- Form page: header with the settings; tabs **Inspection Items (8)**, **Workflows (1)**,
  **Vehicles & Schedules (1)**; ⋯ menu.
- **Workflows**: every new form has one: "If an item fails — ANY Failed Inspection Item → Create
  an issue — Create issues automatically" (Edit, Disable "Are you sure you want to disable this
  workflow? This will prevent any actions from running.", Delete). "Add Workflow": trigger "If
  an item passes / If an item fails / If form is submitted", then an action.
- **Vehicles & Schedules**: "Add Rule or Manual Override": All Vehicles / By Vehicle Attribute
  (type, group) / Specific Vehicle, plus "Set Schedule" (inspection-schedules.md).
- Settings → **Inspection Settings**: Proximity Threshold (50–100 %) and Distance Threshold for
  the location exception alert. Nothing else.

## What the API shows
- `inspection_forms` (v1) listed **nothing** even with form 738308 present; `get
  inspection_forms/738308` returned id, title, description, archived_at, require_live_photo,
  version null, current_form_version_id null, **`inspection_items: []`** (8 items exist), and
  `inspection_forms/738308/inspection_items` is 404. The v1 API doesn't expose the builder's
  items (Fleetio serves them from `/api/v2`, which the read-only client refuses).
- Submissions do carry each item's definition as a copy (inspections.md): label, `type`
  (`InspectionMeterEntryItem`, `InspectionPassFailItem`, `InspectionNumericItem`,
  `InspectionDropdownItem`, `InspectionFreeTextItem`, `InspectionPhotoItem`,
  `InspectionSignatureItem`, …), pass_label, fail_label, na_label, `dropdown_options` [{label,
  position, fail_if_chosen}], numeric_range_min / max, requirement_settings. No item id.
- Creating the form also created one `inspection_schedules` row per vehicle (20, inactive).

## Anti-patterns
- A workflow builder whose only common use is "fail → create issue", on by default. Ours: one
  switch on the form, **Create an issue for each failed item** (on).
- Three issue-review switches and a sign-off step on every inspection ("Require inspectors to
  sign and confirm resolved issues"): not built (Q-09-3); the inspection screen shows the
  vehicle's open issues read-only.
- Location exception tracking with GPS thresholds, on by default and fed by the browser's
  location prompt: not built (Q-09-2). We store the phone's position on submit when the person
  allows it, nothing more.
- Meter photo verification on by default: it blocked our first web submission ("must attach an
  odometer image") with a camera-only picker. Ours: off by default, per item.
- Translatable labels ("Custom titles are created the same in all languages…"): single
  language.
- Item definitions only in a private API version: ours are plain rows any client reads.

## What Vantage already does
- Forms list, the form's settings and its items: binder pages on the desktop (relation tab
  `inspection_form.items`, sortable by `position`); the web builder is a list of item cards over
  the same rows. Insert, update, delete of items are plain writes guarded by the item hook.
- Archive: a column and a tab filter.

## Our design

### Table `inspection_form`
| column | type | notes |
|---|---|---|
| title | string, required, unique, title | |
| description | string | |
| color | string | one of the app's status colours; shown as a dot |
| creates_issues | bool, default true | "Create an issue for each failed item" (Fleetio's default workflow) |
| vehicle_type | → vehicle_type | optional: the form is offered only for this type |
| group | → vehicle_group | optional: only for vehicles in this group (or below it) |
| archived_at | datetime | archived forms can't be started; history stays |
| item_count | rollup count of active `inspection_item` | |
| submission_count | rollup count of submitted `inspection` | |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

Hook: title not blank, unique "A form called Daily check already exists"; `before_delete`
"Daily check has 12 inspections; archive it instead" when it has inspections (else deletes its
items). Seed (`tests/seed.surql`): one form "Daily vehicle check" (Odometer meter, Tyres,
Lights, Brakes, Wipers and washers, Mirrors pass/fail, Fluid leaks pass/fail, Fuel level
dropdown Full / Half / Low (Low fails), Damage photo, Notes, Driver signature).

### Table `inspection_item`
| column | type | notes |
|---|---|---|
| form | → inspection_form, required | |
| position | int, required | order on the form; new items go last |
| kind | enum, required | `pass_fail`, `meter`, `number`, `dropdown`, `text`, `date`, `photo`, `signature`, `section`; labels Pass / Fail, Meter, Number, Dropdown, Free text, Date / time, Photo, Signature, Section |
| label | string, required, title | |
| short_description | string | |
| instructions | string | plain text |
| required | bool, default true | ignored for `section` |
| pass_label, fail_label | string, defaults "Pass", "Fail" | `pass_fail` |
| allow_na | bool, default false | `pass_fail`: offers N/A |
| min, max | float | `number`: passing range, either may be empty |
| unit | string | `number`: shown after the field ("mm", "bar") — ours |
| choices | string | `dropdown`: one choice per line |
| fail_choices | string | `dropdown`: the choices that fail the item, one per line |
| remark_on_fail | bool, default false | "Require photo or comment for Fail" |
| remark_on_pass | bool, default false | "Require photo or comment for Pass" |
| active | bool, default true | an item with answers is switched off, not deleted |
| fleetio_id, fleetio_synced_at, source, created_at, updated_at | | conventions |

No secondary-meter or meter-photo options (Q-09-4). One `meter` item per form at most.

Hook (`table/inspection_item.yaml`, `lib/inspection.rhai`):
- `normalise`: stamps; position = last + 1 when empty; labels and choices trimmed; blank lines
  dropped.
- `validate` (messages name the item): "Give the item a label"; dropdown: "Fuel level needs at
  least two choices", "Low isn't one of Fuel level's choices" (a fail choice not in the
  list), duplicate choices "Fuel level lists Half twice"; number: "The minimum of Tyre tread
  depth must be below its maximum"; "Daily check already has a meter item" (a second one);
  range / labels / choices only on their own kind are ignored, not refused.
- `before_delete`: "Lights has answers; switch it off instead" when any `inspection_answer`
  links it.

### Actions
- Form and item edits: plain writes (binder on the desktop; on the web the builder writes rows
  through the API entities `inspection_form`, `inspection_item` with `writable:` of the setting
  columns).
- `move_inspection_item` (row action, params `direction` up / down): swaps `position` with the
  neighbour (atomic). The web builder's drag-and-drop calls it per step.
- `copy_inspection_form` (row action, label "Duplicate"): a new form "<title> (copy)" with all
  active items; returns `{ form: string }`. Fleetio's templates are covered by the seeded form
  plus Duplicate (Q-09-1).
- `archive_inspection_form` / `restore_inspection_form`: set / clear `archived_at`.

### Who (add to `datasource/fleeto.yaml`)
| table | admin | manager | technician | driver |
|---|---|---|---|---|
| inspection_form | all | all; no delete ("can't delete settings") | read | read |
| inspection_item | all | all | read | read |

### Import
Fleetio's v1 API gives no form items, so forms are rebuilt from submissions
(`import_inspections`, inspections.md): each submission's `inspection_form` {id, title,
description} upserts `inspection_form:f<id>`, and its item copies upsert
`inspection_item:f<form id>_<n>` (n = the item's place in the submission) with kind by `type`,
labels, choices (`dropdown_options` by position; `fail_if_chosen` → fail_choices), min / max,
required true. A form with no submissions can't be imported: the migration screen says
"Forms without inspections must be recreated in Fleeto" (Q-09-6). `get inspection_forms/<id>`
is tried first and its `inspection_items` used when Fleetio ever returns them. Migration row
"Inspection forms" (counted from the forms seen).

### Screens (web)
- **Inspection Forms** (admin, manager): tabs Active / Archived; rows title (colour dot),
  description, items, submissions, applies to ("All vehicles" / type / group); "Add form",
  row actions Duplicate, Archive.
- **Form builder** (`/inspection-forms/<id>`): settings card (title, description, colour,
  applies to, "Create an issue for each failed item"); the items as cards in order with the
  type's own fields and a live preview on the right of how the item looks on a phone; a type
  palette "Add item: Pass / Fail, Meter, Number, Dropdown, Free text, Date / time, Photo,
  Signature, Section"; drag handles; inactive items folded under "Switched off (2)".
- Desktop: Inspections → Forms (binder with the items tab).

## Scenario
`tests/scenarios/inspection.yaml`, scenarios `item-rules` (the item hook's refusals and the
"switch it off" delete refusal) and `copy-form`. Lists and the builder are reads; who edits
forms: access tests.
