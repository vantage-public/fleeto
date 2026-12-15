# 04 Fuel, charging and expenses: questions

## Open
- none

## Answered (by default, user away)
Decided 2026-12-15 from `agents/README.md` decisions and Fleetio's behaviour. Review and
overrule any of them.

- Q-04-1 (Total on the fuel form): /fuel_entries/new. Fleetio asks volume and price only. →
  **Litres, price per litre and total; any two give the third**, a mismatch is refused.
  Receipts show the total.
- Q-04-2 (Stored or computed economy): Fleetio recomputes on read. → **Stored, recomputed by
  `recalc_fuel_economy` on every save, edit, delete and import** (testable, one function owns
  it). Desktop edits go through the same actions.
- Q-04-3 (Missed entries): /fuel_entries/234026033 showed 408 mpg after a 4,000-mile gap. → **No
  economy when the previous full tank is more than 2,000 km back**, with a note asking about a
  missed entry. The 2,000 km is a constant in `lib/fuel.rhai`.
- Q-04-4 (Out-of-range flag): Fleetio has no flag, only unlabelled comparison lines. → Show
  "vs. vehicle average" and colour the economy amber beyond ±25%. Display only.
- Q-04-5 (Personal fuel): Fleetio computes economy for personal entries as usual. → **Same**; the
  cost summary includes them, the fuel list has a "Personal" filter so the manager can recharge
  the driver. No separate personal cost line.
- Q-04-7 (Recurring expenses): Fleetio's recurring save failed on the trial, rows not seen. →
  **All rows created up front** with a shared `series`; "Delete this and later entries" ends a
  series. No scheduler.
- Q-04-8 (Who sees fuel and expenses): → Fleetio's defaults: drivers add fuel entries and change
  their own for 24 hours; technicians read fuel; expenses for admin and manager only.
- Q-04-9 (Fuel card columns: Alerts, Capacity Exception Volume, Location Exception Distance, Fuel
  Card): → **left out**; they need a fuel-card integration (like telematics: a provider can
  write fuel entries later with its own `source`).
- Q-04-10 (Hour-meter machines): → economy in litres per hour, cost per hour, same rule.

## Postponed
- Q-04-6 (Charging import): /charging_entries; the API answers 404 on this account and the trial
  has no EV. Does the company run EVs in Fleetio today? If yes, we need a Fleetio account with
  charging data to check the import; until then the migration screen shows "not available".
