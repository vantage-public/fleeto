-- Fleeto schema (SurrealDB). One statement per line, IF NOT EXISTS, no events or ASSERT rules:
-- business rules are Vantage hooks. Load with:
--   docker compose -p <project> -f composer.yaml run --rm -T surreal-cli < tests/schema.surql

-- ---------- chunk 01: vehicles ----------
DEFINE TABLE IF NOT EXISTS vehicle_group SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON vehicle_group TYPE string;
DEFINE FIELD IF NOT EXISTS parent ON vehicle_group TYPE option<record<vehicle_group>> REFERENCE;
DEFINE FIELD IF NOT EXISTS path ON vehicle_group TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS fleetio_id ON vehicle_group TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS fleetio_synced_at ON vehicle_group TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS source ON vehicle_group TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS created_at ON vehicle_group TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS updated_at ON vehicle_group TYPE option<datetime | null>;
DEFINE INDEX IF NOT EXISTS vehicle_group_fleetio ON vehicle_group FIELDS fleetio_id UNIQUE;

DEFINE TABLE IF NOT EXISTS vehicle_status SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON vehicle_status TYPE string;
DEFINE FIELD IF NOT EXISTS color ON vehicle_status TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS is_default ON vehicle_status TYPE option<bool | null>;
DEFINE FIELD IF NOT EXISTS fleetio_id ON vehicle_status TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS fleetio_synced_at ON vehicle_status TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS source ON vehicle_status TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS created_at ON vehicle_status TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS updated_at ON vehicle_status TYPE option<datetime | null>;
DEFINE INDEX IF NOT EXISTS vehicle_status_fleetio ON vehicle_status FIELDS fleetio_id UNIQUE;

DEFINE TABLE IF NOT EXISTS vehicle_type SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON vehicle_type TYPE string;
DEFINE FIELD IF NOT EXISTS fleetio_id ON vehicle_type TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS fleetio_synced_at ON vehicle_type TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS source ON vehicle_type TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS created_at ON vehicle_type TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS updated_at ON vehicle_type TYPE option<datetime | null>;
DEFINE INDEX IF NOT EXISTS vehicle_type_fleetio ON vehicle_type FIELDS fleetio_id UNIQUE;

DEFINE TABLE IF NOT EXISTS fuel_type SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON fuel_type TYPE string;
DEFINE FIELD IF NOT EXISTS fleetio_id ON fuel_type TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS fleetio_synced_at ON fuel_type TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS source ON fuel_type TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS created_at ON fuel_type TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS updated_at ON fuel_type TYPE option<datetime | null>;
DEFINE INDEX IF NOT EXISTS fuel_type_fleetio ON fuel_type FIELDS fleetio_id UNIQUE;

DEFINE TABLE IF NOT EXISTS vehicle SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON vehicle TYPE string;
DEFINE FIELD IF NOT EXISTS vin ON vehicle TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS license_plate ON vehicle TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS year ON vehicle TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS make ON vehicle TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS model ON vehicle TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS trim ON vehicle TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS color ON vehicle TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS registration_state ON vehicle TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS ownership ON vehicle TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS status ON vehicle TYPE option<record<vehicle_status>> REFERENCE;
DEFINE FIELD IF NOT EXISTS vehicle_type ON vehicle TYPE option<record<vehicle_type>> REFERENCE;
DEFINE FIELD IF NOT EXISTS group ON vehicle TYPE option<record<vehicle_group>> REFERENCE;
DEFINE FIELD IF NOT EXISTS fuel_type ON vehicle TYPE option<record<fuel_type>> REFERENCE;
DEFINE FIELD IF NOT EXISTS meter_unit ON vehicle TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS secondary_meter_unit ON vehicle TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS in_service_date ON vehicle TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS in_service_meter ON vehicle TYPE option<float | null>;
DEFINE FIELD IF NOT EXISTS out_of_service_date ON vehicle TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS out_of_service_meter ON vehicle TYPE option<float | null>;
DEFINE FIELD IF NOT EXISTS estimated_service_months ON vehicle TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS estimated_replacement_meter ON vehicle TYPE option<float | null>;
DEFINE FIELD IF NOT EXISTS estimated_resale_price ON vehicle TYPE option<float | null>;
DEFINE FIELD IF NOT EXISTS image_url ON vehicle TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS archived_at ON vehicle TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS fleetio_id ON vehicle TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS fleetio_synced_at ON vehicle TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS source ON vehicle TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS created_at ON vehicle TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS updated_at ON vehicle TYPE option<datetime | null>;
DEFINE INDEX IF NOT EXISTS vehicle_fleetio ON vehicle FIELDS fleetio_id UNIQUE;
DEFINE INDEX IF NOT EXISTS vehicle_name ON vehicle FIELDS name;

DEFINE TABLE IF NOT EXISTS meter_entry SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS vehicle ON meter_entry TYPE record<vehicle> REFERENCE;
DEFINE FIELD IF NOT EXISTS date ON meter_entry TYPE datetime;
DEFINE FIELD IF NOT EXISTS value ON meter_entry TYPE float;
DEFINE FIELD IF NOT EXISTS is_secondary ON meter_entry TYPE option<bool | null>;
DEFINE FIELD IF NOT EXISTS void ON meter_entry TYPE option<bool | null>;
DEFINE FIELD IF NOT EXISTS note ON meter_entry TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS fleetio_id ON meter_entry TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS fleetio_synced_at ON meter_entry TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS source ON meter_entry TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS created_at ON meter_entry TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS updated_at ON meter_entry TYPE option<datetime | null>;
DEFINE INDEX IF NOT EXISTS meter_entry_fleetio ON meter_entry FIELDS fleetio_id UNIQUE;
DEFINE INDEX IF NOT EXISTS meter_entry_vehicle_date ON meter_entry FIELDS vehicle, date;

DEFINE TABLE IF NOT EXISTS import_run SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS area ON import_run TYPE string;
DEFINE FIELD IF NOT EXISTS scope ON import_run TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS started_at ON import_run TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS finished_at ON import_run TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS status ON import_run TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS fetched ON import_run TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS created ON import_run TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS updated ON import_run TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS failed ON import_run TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS message ON import_run TYPE option<string | null>;
DEFINE INDEX IF NOT EXISTS import_run_area ON import_run FIELDS area, started_at;

DEFINE TABLE IF NOT EXISTS import_error SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS run ON import_error TYPE record<import_run> REFERENCE;
DEFINE FIELD IF NOT EXISTS area ON import_error TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS fleetio_id ON import_error TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS message ON import_error TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS created_at ON import_error TYPE option<datetime | null>;

DEFINE TABLE IF NOT EXISTS app_user SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS email ON app_user TYPE string;
DEFINE FIELD IF NOT EXISTS name ON app_user TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS password_hash ON app_user TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS role ON app_user TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS created_at ON app_user TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS updated_at ON app_user TYPE option<datetime | null>;
DEFINE INDEX IF NOT EXISTS app_user_email ON app_user FIELDS email UNIQUE;

-- One row per sign-in (Vantage `session:`); the id is the SHA-256 of the token.
DEFINE TABLE IF NOT EXISTS session SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS user_id ON session TYPE record<app_user>;
DEFINE FIELD IF NOT EXISTS user_name ON session TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS role ON session TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS expires_at ON session TYPE option<datetime | null>;

-- ---------- chunk 02: contacts, users and vehicle assignments ----------
DEFINE TABLE IF NOT EXISTS contact SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS first_name ON contact TYPE string;
DEFINE FIELD IF NOT EXISTS middle_name ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS last_name ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS email ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS group ON contact TYPE option<record<vehicle_group>> REFERENCE;
DEFINE FIELD IF NOT EXISTS image_url ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS is_operator ON contact TYPE option<bool | null>;
DEFINE FIELD IF NOT EXISTS is_technician ON contact TYPE option<bool | null>;
DEFINE FIELD IF NOT EXISTS is_employee ON contact TYPE option<bool | null>;
DEFINE FIELD IF NOT EXISTS mobile_phone ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS home_phone ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS work_phone ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS other_phone ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS street_address ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS street_address_2 ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS city ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS region ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS postal_code ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS country ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS job_title ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS employee_number ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS birth_date ON contact TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS start_date ON contact TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS leave_date ON contact TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS license_number ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS license_class ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS license_region ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS hourly_labor_rate ON contact TYPE option<float | null>;
DEFINE FIELD IF NOT EXISTS archived_at ON contact TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS fleetio_user_type ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS fleetio_id ON contact TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS fleetio_synced_at ON contact TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS source ON contact TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS created_at ON contact TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS updated_at ON contact TYPE option<datetime | null>;
DEFINE INDEX IF NOT EXISTS contact_fleetio ON contact FIELDS fleetio_id UNIQUE;

DEFINE TABLE IF NOT EXISTS vehicle_assignment SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS vehicle ON vehicle_assignment TYPE record<vehicle> REFERENCE;
DEFINE FIELD IF NOT EXISTS contact ON vehicle_assignment TYPE record<contact> REFERENCE;
DEFINE FIELD IF NOT EXISTS started_at ON vehicle_assignment TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS ended_at ON vehicle_assignment TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS start_meter ON vehicle_assignment TYPE option<float | null>;
DEFINE FIELD IF NOT EXISTS end_meter ON vehicle_assignment TYPE option<float | null>;
DEFINE FIELD IF NOT EXISTS comment ON vehicle_assignment TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS fleetio_id ON vehicle_assignment TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS fleetio_synced_at ON vehicle_assignment TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS source ON vehicle_assignment TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS created_at ON vehicle_assignment TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS updated_at ON vehicle_assignment TYPE option<datetime | null>;
DEFINE INDEX IF NOT EXISTS vehicle_assignment_fleetio ON vehicle_assignment FIELDS fleetio_id UNIQUE;
DEFINE INDEX IF NOT EXISTS vehicle_assignment_vehicle ON vehicle_assignment FIELDS vehicle, started_at;
DEFINE INDEX IF NOT EXISTS vehicle_assignment_contact ON vehicle_assignment FIELDS contact;

-- app_user (01) gains the person, a status, an optional group limit and the last sign-in.
DEFINE FIELD IF NOT EXISTS contact ON app_user TYPE option<record<contact> | null>;
DEFINE FIELD IF NOT EXISTS status ON app_user TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS group ON app_user TYPE option<record<vehicle_group> | null>;
DEFINE FIELD IF NOT EXISTS last_sign_in_at ON app_user TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS contact_id ON session TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS group_ids ON session TYPE option<string | null>;

-- ---------- chunk 03: vendors and places ----------
DEFINE TABLE IF NOT EXISTS vendor SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON vendor TYPE string;
DEFINE FIELD IF NOT EXISTS phone ON vendor TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS website ON vendor TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS notes ON vendor TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS street_address ON vendor TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS street_address_2 ON vendor TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS city ON vendor TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS region ON vendor TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS postal_code ON vendor TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS country ON vendor TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS latitude ON vendor TYPE option<float | null>;
DEFINE FIELD IF NOT EXISTS longitude ON vendor TYPE option<float | null>;
DEFINE FIELD IF NOT EXISTS contact_name ON vendor TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS contact_phone ON vendor TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS contact_email ON vendor TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS is_fuel ON vendor TYPE option<bool | null>;
DEFINE FIELD IF NOT EXISTS is_service ON vendor TYPE option<bool | null>;
DEFINE FIELD IF NOT EXISTS is_vehicle ON vendor TYPE option<bool | null>;
DEFINE FIELD IF NOT EXISTS is_charging ON vendor TYPE option<bool | null>;
DEFINE FIELD IF NOT EXISTS is_parts ON vendor TYPE option<bool | null>;
DEFINE FIELD IF NOT EXISTS archived_at ON vendor TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS fleetio_id ON vendor TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS fleetio_synced_at ON vendor TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS source ON vendor TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS created_at ON vendor TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS updated_at ON vendor TYPE option<datetime | null>;
DEFINE INDEX IF NOT EXISTS vendor_fleetio ON vendor FIELDS fleetio_id UNIQUE;

DEFINE TABLE IF NOT EXISTS place SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON place TYPE string;
DEFINE FIELD IF NOT EXISTS description ON place TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS address ON place TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS latitude ON place TYPE option<float | null>;
DEFINE FIELD IF NOT EXISTS longitude ON place TYPE option<float | null>;
DEFINE FIELD IF NOT EXISTS radius_m ON place TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS polygon ON place TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS fleetio_id ON place TYPE option<int | null>;
DEFINE FIELD IF NOT EXISTS fleetio_synced_at ON place TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS source ON place TYPE option<string | null>;
DEFINE FIELD IF NOT EXISTS created_at ON place TYPE option<datetime | null>;
DEFINE FIELD IF NOT EXISTS updated_at ON place TYPE option<datetime | null>;
DEFINE INDEX IF NOT EXISTS place_fleetio ON place FIELDS fleetio_id UNIQUE;
