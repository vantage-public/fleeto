# Demo accounts

Seeded by `tests/seed.surql` for demos and tests. They are not secrets: remove them, or change
their passwords, before the app holds real data.

| role | email | password |
|---|---|---|
| admin | admin@fleeto.local | fleeto-demo-2026 |
| manager | manager@fleeto.local | fleeto-demo-2026 |
| technician | technician@fleeto.local | fleeto-demo-2026 |
| driver | driver@fleeto.local | fleeto-demo-2026 |

The web sign-in page shows one demo button per role that fills these in.

Roles are Vantage's native session roles: `app_user.role` is copied into the session at sign-in
(`action/sign_in.yaml`). What each role may see and change is declared in the app (chunk 02);
there is no role editor. The Vantage desktop is the unlimited support admin and never signs in.

Reload the accounts (re-runnable):

```
docker compose -p <compose project> -f composer.yaml run --rm -T surreal-cli < tests/seed.surql
```
