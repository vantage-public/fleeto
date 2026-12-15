# 05 Issues, faults and recalls: questions

## Open
- none

## Answered (by default, user away)
Decided 2026-12-15 from `agents/README.md` decisions and Fleetio's behaviour. Review and
overrule any of them.

- Q-05-1 (Issue numbers): Fleetio numbers per account (#1…#30). → **Imported issues keep their
  number; new ones continue after the highest.** Unique.
- Q-05-2 (Resolve and close notes): Fleetio requires a note to resolve, not to close, and stores
  both as comments. → **Same rules**; the note is kept on the issue (current state) and in a
  timeline event (history).
- Q-05-3 (Priority on imported issues): the issues API has no priority, though every issue shows
  one in the UI. → **Imported issues get "No Priority"**; the manager re-sets them. Ask the user
  whether that's acceptable for a real account with many open issues.
- Q-05-4 (Who may resolve): Fleetio's Operator can't resolve. → admin, manager, technician
  resolve, close and reopen; drivers report and comment, and edit their own open issues.
- Q-05-8 (Auto-assign priority, AI): Fleetio's default on the form. → **Left out**; the reporter
  picks, default No Priority. Added to "Around the request".
- Q-05-9 (Create a contact from the assignee picker): → **left out**; assignees are existing,
  not archived contacts. Any contact, not only technicians (Fleetio allows operators).
- Q-05-10 (Closing an issue with linked faults or a recall): Fleetio not seen. → close sets
  faults to Ignored and the recall to Acknowledged; reopen puts them back to Pending / Open.
- Q-05-11 (Labels): sample has none. → shared `label` table with a link table per labelled
  table; vendors (03) get theirs now.
- Q-05-12 (Automations, "Create a work order when an issue is created"): → **left out** (Fleetio's
  automation builder; listed in "Around the request").

## Postponed
- Q-05-5 (Watchers): /issues/30 "Watch / Unwatch". Watching only matters for notifications,
  which come in 07. Default plan: 07 notifies the reporter and the assignees, no watch list. Does
  anyone rely on watching issues they neither reported nor work on?
- Q-05-6 (Fault rules): only useful with a telematics feed (decided for later). Built with the
  first telematics provider.
- Q-05-7 (Recalls): /recalls. Fleetio fills recalls from the US NHTSA database by VIN; the fleet
  is in the EU and the API has no recalls. Default: a manual recall table with "Create issue".
  Does the company want an automatic feed (which country's authority)? Until then the import
  stays postponed.
