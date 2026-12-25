# WORLD DOMINION V17.2 — Sync hardening patch

Applied to the V17.1 bidirectional project archive.

- Replaced wildcard `postMessage` target origins with the current same-origin target (`window.location.origin` / `location.origin`).
- Both game and map now validate `event.origin` in addition to the iframe source and message type/version.
- Added monotonically increasing wall-clock `sentAt` markers to sync messages and reject stale/replayed messages at each receiver.
- Synced the active strategic map HTML into the two duplicate map paths to eliminate the stale-copy discrepancy.

Limitations: timestamp freshness is a basic stale-message guard, not a full revisioned merge or per-field conflict-resolution protocol. Whole subsystem snapshots can still overwrite newer subsystem state if users edit both sides concurrently. Runtime build, browser, mobile, and E2E checks remain pending until dependencies can be installed and run.
