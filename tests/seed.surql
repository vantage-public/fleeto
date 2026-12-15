-- Demo seed: one demo account per role (demo passwords in docs/demo-accounts.md; remove or
-- change them before going live). Re-runnable. Vehicles and the rest come from Fleetio through
-- Migration > Import from Fleetio.
UPSERT app_user:admin SET email = "admin@fleeto.local", name = "Fleeto Admin", role = "admin", password_hash = crypto::argon2::generate("fleeto-demo-2026"), created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT app_user:manager SET email = "manager@fleeto.local", name = "Morgan Manager", role = "manager", password_hash = crypto::argon2::generate("fleeto-demo-2026"), created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT app_user:technician SET email = "technician@fleeto.local", name = "Taylor Technician", role = "technician", password_hash = crypto::argon2::generate("fleeto-demo-2026"), created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT app_user:driver SET email = "driver@fleeto.local", name = "Dana Driver", role = "driver", password_hash = crypto::argon2::generate("fleeto-demo-2026"), created_at = created_at ?? time::now(), updated_at = time::now();
