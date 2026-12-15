-- Demo seed: one demo account per role (demo passwords in docs/demo-accounts.md; remove or
-- change them before going live). Re-runnable. Vehicles and the rest come from Fleetio through
-- Migration > Import from Fleetio.
-- chunk 02: each demo account is a contact too (the driver is an operator, so vehicles can be
-- assigned to them for "My vehicles"); the demo manager is limited to the Tennessee group.
UPSERT contact:demo_admin SET first_name = "Fleeto", last_name = "Admin", email = "admin@fleeto.local", is_employee = true, is_operator = false, is_technician = false, source = "fleeto", created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT contact:demo_manager SET first_name = "Morgan", last_name = "Manager", email = "manager@fleeto.local", is_employee = true, is_operator = false, is_technician = false, job_title = "Fleet manager", source = "fleeto", created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT contact:demo_technician SET first_name = "Taylor", last_name = "Technician", email = "technician@fleeto.local", is_employee = true, is_operator = false, is_technician = true, hourly_labor_rate = 45.0, source = "fleeto", created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT contact:demo_driver SET first_name = "Dana", last_name = "Driver", email = "driver@fleeto.local", is_employee = true, is_operator = true, is_technician = false, license_class = "C", source = "fleeto", created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT app_user:admin SET email = "admin@fleeto.local", name = "Fleeto Admin", role = "admin", status = "active", contact = contact:demo_admin, password_hash = crypto::argon2::generate("fleeto-demo-2026"), created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT app_user:manager SET email = "manager@fleeto.local", name = "Morgan Manager", role = "manager", status = "active", contact = contact:demo_manager, group = (SELECT VALUE id FROM vehicle_group WHERE path = "Tennessee" LIMIT 1)[0], password_hash = crypto::argon2::generate("fleeto-demo-2026"), created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT app_user:technician SET email = "technician@fleeto.local", name = "Taylor Technician", role = "technician", status = "active", contact = contact:demo_technician, password_hash = crypto::argon2::generate("fleeto-demo-2026"), created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT app_user:driver SET email = "driver@fleeto.local", name = "Dana Driver", role = "driver", status = "active", contact = contact:demo_driver, password_hash = crypto::argon2::generate("fleeto-demo-2026"), created_at = created_at ?? time::now(), updated_at = time::now();
-- chunk 05: issue priorities as Fleetio seeds them (the import matches them by name). Expense
-- types and the rest come from Fleetio.
UPSERT issue_priority:none SET name = "No Priority", description = "No priority set", color = "grey", position = 0, is_default = true, source = "fleeto", created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT issue_priority:low SET name = "Low", description = "Minor impact", color = "blue", position = 1, is_default = false, source = "fleeto", created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT issue_priority:medium SET name = "Medium", description = "Does not impair function", color = "yellow", position = 2, is_default = false, source = "fleeto", created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT issue_priority:high SET name = "High", description = "Major functionality impaired", color = "orange", position = 3, is_default = false, source = "fleeto", created_at = created_at ?? time::now(), updated_at = time::now();
-- chunk 06: work order statuses as Fleetio seeds them (the import matches them by name).
UPSERT work_order_status:open SET name = "Open", description = "Active and in progress", color = "teal", position = 1, is_default = true, is_completed = false, source = "fleeto", created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT work_order_status:pending SET name = "Pending", description = "Active but waiting on parts or something else preventing completion", color = "orange", position = 2, is_default = false, is_completed = false, source = "fleeto", created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT work_order_status:completed SET name = "Completed", description = "Finished - corresponding service reminders updated and issues resolved", color = "olive", position = 3, is_default = false, is_completed = true, source = "fleeto", created_at = created_at ?? time::now(), updated_at = time::now();
-- chunk 07: the service account the notification workflows run as (role admin, no password,
-- no contact: it can't sign in; vantage-server run-workflow uses it by login).
UPSERT app_user:worker SET email = "worker@fleeto.local", name = "Fleeto worker", role = "admin", status = "active", created_at = created_at ?? time::now(), updated_at = time::now();
UPSERT issue_priority:critical SET name = "Critical", description = "Out of service or safety issue", color = "red", position = 4, is_default = false, source = "fleeto", created_at = created_at ?? time::now(), updated_at = time::now();
