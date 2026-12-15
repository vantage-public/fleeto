# Demo accounts

Development and demos only. `tests/seed.surql` is the dev seed and the only place these
accounts are created. **Production must never load `tests/seed.surql`**: a production
database gets its people from the admin on the Fleeto desktop, with their own passwords.

| role | email | password |
|---|---|---|
| admin | admin@fleeto.local | fleeto-demo-2026 |
| manager | manager@fleeto.local | fleeto-demo-2026 (limited to the Tennessee group: sees its 5 vehicles) |
| technician | technician@fleeto.local | fleeto-demo-2026 |
| driver | driver@fleeto.local | fleeto-demo-2026 |

Roles are Vantage's native session roles: `app_user.role` is copied into the session at sign-in
(`action/sign_in.yaml`). What each role may do is decided on the server (each action checks
the role; table rules per role come in chunk 02); there is no role editor. The Vantage desktop
is the unlimited support admin and never signs in.

## Demo buttons on the web sign-in

The web sign-in shows one button per role only when the environment's frontend settings list
demo accounts. The web app reads `/config/settings.json` at start (no file: no buttons).

- Locally the file is `web/fleeto/public/config/settings.json`. Git ignores it, so no build
  from the repository carries it. Create it on a demo machine:

  ```json
  { "demo": [
    { "role": "Admin", "email": "admin@fleeto.local", "password": "fleeto-demo-2026" },
    { "role": "Manager", "email": "manager@fleeto.local", "password": "fleeto-demo-2026" },
    { "role": "Technician", "email": "technician@fleeto.local", "password": "fleeto-demo-2026" },
    { "role": "Driver", "email": "driver@fleeto.local", "password": "fleeto-demo-2026" }
  ] }
  ```

- The hosted demo (fleeto.apps.vantage-ui.com) has the buttons: the `Dockerfile` copies
  `deploy/hosted-demo/settings.json` to `/app/web/config/settings.json`.
- Production mounts its own `settings.json` at `/app/web/config/` (vantage-deploy, "Settings
  that differ per environment") with no `demo` key, so the buttons are off. Its image is built
  without the hosted demo's line in the `Dockerfile`.

## Reload the accounts (re-runnable, dev only)

```
docker compose -p <compose project> -f composer.yaml run --rm -T surreal-cli < tests/seed.surql
```
