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
