# 07 Service reminders, programs and notifications: questions

## Open
- none

## Answered (by default, user away)
Decided 2026-12-15 from `agents/README.md` decisions ("keep things simple"; notifications are one
channel-neutral flow) and Fleetio's behaviour. Review and overrule any of them.

- Q-07-1 (Service programs): /service_programs; no API (404), none on the trial. → **Built
  small**: program, its task schedules and its vehicles; saving applies it (adds, takes over or
  switches off reminders) and says how many. Can't be imported; the user recreates programs.
- Q-07-2 (Who is notified about reminders): Fleetio uses watchers plus per-user settings. →
  **Every admin and manager** (managers limited to their group once 02's group rule exists); a
  per-reminder "Notify" switch. No watcher lists.
- Q-07-4 (Secondary meter intervals): unused in the sample. → **Not built**; an imported reminder
  with one keeps its primary schedule and is counted in the import message.
- Q-07-5 (Notification preferences, watch lists, comment / mention / status-change / "created"
  notices, daily and weekly summary emails): → **Not built**; only the six kinds in
  notifications.md. Listed in "Around the request".
- Q-07-6 (Service Reminder Settings, default thresholds): → **no settings page**; the form
  suggests 2 weeks and 500 km (25 h for hour meters).
- Q-07-7 (When notices go out): Fleetio: 7:00 am, then weekly. → **A daily scan at 07:00**
  (server cron) and a repeat every 7 days while still due soon / overdue; issue and work order
  notices at once.
- Q-07-8 (Snooze): → default **now + 7 days**, as Fleetio; a completion ends a snooze.
- Q-07-9 (Who sees reminders): → admin and manager all; technicians read and snooze; drivers
  none.
- Q-07-10 (A late or backdated service entry): → it never moves a reminder back; only an entry
  on or after the reminder's base date resets it.
- Q-07-11 (Delivery channel): → shipped with the **app** channel only (the bell); email or SMS
  plug in by replacing one action, `send_notification`.

## Postponed
- Q-07-3 (Forecast due date from meter usage per day): /service_reminders "Enable Forecasting".
  Needs 01's "usage per day", not built in 01's first round. Default plan: the list shows "km
  left" instead of a forecast date. Ask whether the fleet managers want a forecast date.
