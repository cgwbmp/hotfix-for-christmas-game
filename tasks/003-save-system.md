# T-003 Game state and save system

Phase: 0 · Depends on: T-001 · Spec: "How a session goes" (last paragraph), "Platform and tech"

## Goal
One zustand store holds all game state; the persistent part survives reloads safely.

## Do
- Store slices: `progress` (solved station ids, fragments received, finale/ending flags), `puzzles` (per-station in-progress state, opaque JSON owned by each puzzle module), `settings` (language, muted), `chat` (delivered message ids), `session` (non-persistent: player position, open overlay, etc.).
- Persist to `localStorage` under one key, e.g. `hotfix-xmas/save`, with `{ version: number, data }`.
- Versioned migrations: `migrate(fromVersion, data)`; unknown future version → keep a backup copy under another key and start fresh, never crash.
- Storage unavailable (private mode, quota, blocked) → game runs in memory, no error shown beyond an optional small notice; every access in try/catch.
- Corrupt JSON → back up raw string, start fresh.
- Debounced writes (no write per frame). Write immediately on solve.
- Returning player: position is NOT persisted; they start beside the sleigh (spec).
- `resetSave()` for debug tools and for an ending "start over" option if the owner wants one (see T-030).

## Out of scope
UI for settings (T-015).

## Acceptance
- [ ] Unit tests: round-trip, migration v1→v2 fixture, corrupt JSON, storage throwing on get/set, future version.
- [ ] A puzzle's partial state saved, page reloaded, state restored (covered later in T-033; here a unit test with a fake puzzle slice).
