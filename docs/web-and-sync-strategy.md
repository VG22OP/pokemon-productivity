# PokeFocus Web + Live Sync + Desktop Pet: Strategy

Status: proposal. Nothing here is implemented yet.

## 1. What exists today (verified in code)

- App: Expo SDK 57 / React Native JS, Zustand stores, pure game rules in `src/logic` and `src/data`.
- Backend: Neon Function (Hono + Drizzle) with Neon Managed Auth (JWT, 15 min). One Postgres database.
- Cloud save: `game_saves` holds the whole game as one JSON blob with `rev` (compare-and-swap). The phone
  pushes 3 s after a change and on background. It **pulls only at sign-in**. A conflict is settled by
  `progressScore` (the higher score wins the whole blob).
- The timer (`timer`, `outbox`) is deliberately **not** in `SYNC_KEYS`. The only live signal other devices
  can see is `profiles.training_until`, which exists for friends.
- `app.json` has a `web` block and `npm run web` exists, but `react-native-web` / `react-dom` are not installed.

Consequence: the web app can reuse everything, but the sync model is "one device at a time, pull on login".
Two live devices will show stale state and can both award EXP for the same session. That is the real problem
to solve, not the web build.

## 2. Decisions

| Question | Decision | Why |
| --- | --- | --- |
| Web framework | **Expo web (react-native-web)** from this same repo | Reuses stores, rules, API client, sprites. A Nuxt rewrite would duplicate all game logic. `AGENTS.md` describes Nuxt 4, but it does not match this project; the Vue prototype was already abandoned. The architecture rules (layers, typing, perf) still apply. |
| Database | **Same Neon database, same Function API.** Web is just another client | No second source of truth, no migration. |
| Live transport | **Neon Realtime** (live SQL over WebSocket), with adaptive polling as fallback | Already on your project (currently disabled), no server code for fan-out. Beta, so keep the fallback. |
| Pet | **A renderer driven by synced state**, never a synced position | Position is local; only state (species, mode, end time) crosses the network. |

## 3. Sync design: three layers

### Layer A: durable game state (exists, harden it)
- Keep `game_saves` + `rev` CAS.
- Add pull triggers: tab focus / `visibilitychange`, app foreground, and a Realtime notification that `rev` moved.
  Then `GET /save` only when `rev` differs (add `?sinceRev=` returning 204).
- Stop settling conflicts by whole-blob `progressScore`. Merge per field:
  - `log`: union by entry id (add `id` to log entries; old ones get a derived id).
  - `tasks`: union by task id, with `done` resolved by last-writer timestamp per task.
  - `dex`, `mastered`: set union. `roster`: per-key max. `streak/daily`: take the later `day`.
  - `settings`: per-key last-writer.
  Do this in `server/src/saveRules.ts` (pure, already unit-tested in `tests/server.test.mjs`) so every client benefits.

### Layer B: live session state (new)
Add one small table, one row per trainer (additive migration `0006`):

```
live_sessions(user_id pk, session_id uuid, mode text, status text,   -- running | paused | idle
              started_at timestamptz, ends_at timestamptz, total_ms int,
              left_ms int, owner_device text, seq int, updated_at timestamptz)
```

- **Absolute `ends_at`, not a ticking counter.** Every device renders the countdown locally from `ends_at`;
  the network carries only transitions (start, pause, resume, skip, finish). That is a handful of writes per
  session and zero per-second traffic.
- **Clock skew:** each device estimates `serverOffset` from the `Date` header of API responses
  (keep the lowest-latency sample) and renders `ends_at - (Date.now() + serverOffset)`.
- **Single writer per transition:** writes are `UPDATE ... WHERE seq = $base` (CAS, same pattern as `save`).
  Whoever starts a session becomes `owner_device`; the other device can send pause/stop and they go through
  the same CAS.
- **EXP exactly once:** finishing is idempotent on `session_id`. The `focus_sessions` upload is already
  idempotent (device-generated uuid); extend the same id into the save `log` so a merge dedupes it.
  Whichever device sees `ends_at` pass first finalises; the other sees `status = idle` and does nothing.
- **Alarm ownership:** only `owner_device` rings and schedules the native exact alarm (phone). The web tab
  shows state silently unless it is the owner, in which case it uses `Notification` + audio.
- Keep `profiles.training_until` as the friends-facing projection, written from the same transition.

### Layer C: transport
1. **Phase 1 (no new infra):** adaptive polling of `GET /live` (2 s while a tab is visible and a session is
   running, 15 s visible and idle, off when hidden) plus an immediate pull on focus. Good enough to ship.
2. **Phase 2 (target):** enable Neon Realtime (`neon realtime enable --allowed-origin <web origin>`), seal a
   per-user live query for `live_sessions` and `game_saves(rev)` in the Function, and `subscribe` from both
   clients; `awaitTxId` makes the writer's own UI consistent. Constraints from the docs: beta, supported
   regions only (check `us-east-2`), tables need a primary key (they have one), **RLS must stay off** (we
   authorise in the sealed query, which is already how this API works), sealed queries expire and must be
   renewed, delivery of every event is not guaranteed but results are consistent.
3. **Phone in background:** Android freezes sockets. This is fine by design, because the state is `ends_at`;
   the phone catches up on resume and keeps its local exact alarm. Do not add FCM until it proves necessary.

## 4. Web build work (Expo web)

1. Install `react-native-web`, `react-dom`, `@expo/metro-runtime`; `expo export --platform web`.
2. Platform shims (`.web.js` files), each small and behind the existing service interface:
   `notifications` (Web Notifications), `alarm` (audio + notification), `QrScanner` (hide; show QR only),
   keep-awake (Screen Wake Lock), haptics (no-op). `AsyncStorage` already maps to `localStorage`.
3. **Auth cookies:** native uses `credentials: 'include'` against the Neon Auth host. A browser treats that
   as a third-party cookie, which Safari and Chrome increasingly block. Fix: serve the web build behind a
   same-origin rewrite (`/auth/* -> NEON_AUTH_BASE_URL`) so the cookie is first-party, and add the web origin
   with `neon neon-auth domain add`. The API already has `cors()` and uses a bearer token, so it needs no change.
4. Responsive shell: the app is portrait-only, so on wide screens centre it in a phone-width column first;
   a real desktop layout (side nav, wider Pokédex grid) is a later pass.
5. Hosting: static export on any static host (same origin as the auth rewrite).

## 5. The pet that runs on your screen

One component, `RoamingPet`, three presentation tiers sharing one engine:

- **Engine** (pure, testable, `src/logic/pet.js`): a small state machine `idle -> wander -> idle`, `train`
  (focus running), `nap` (break), `celebrate` (session finished / level up). Inputs: partner species, mode,
  `ends_at`. Output: target position and animation per frame. Reuses `data/sprites.js` (feet-anchored GIFs,
  sleep PNGs) and the existing Habitat behaviours.
- **Performance:** drive position with `requestAnimationFrame` writing `element.style.transform` directly; never
  through React state. Pause the loop when the tab is hidden; respect `prefers-reduced-motion` (pet stays put,
  swaps pose only). Segment the motion (walk cycle, idle fidget, blink/yawn, reaction bursts) on different
  timers so it never loops visibly.
- **Tier 1, in-page:** the pet roams the whole web app window over the UI, with `pointer-events: none` except
  on the sprite itself. Ships with the web build.
- **Tier 2, always-on-top mini window:** the Document Picture-in-Picture API (Chrome/Edge desktop) opens a small
  floating window that stays above other apps while you work. The pet roams inside it. Needs one user gesture
  to open and is Chromium only.
- **Tier 3, true desktop roaming:** a transparent, click-through, always-on-top Tauri (preferred, small) or
  Electron window loading the same web build. Only worth it if tiers 1 and 2 are not enough; browsers cannot
  draw over the desktop.
- **What syncs:** only Layer B/A state (species, level, mode, `ends_at`). When your phone starts a focus
  session, the pet walks to its training spot and shows the remaining time; on finish it celebrates. Position
  and animation are never sent.

## 6. Phased delivery

| Phase | Deliverable | Risk |
| --- | --- | --- |
| 0 | Install web deps, get the existing app rendering in the browser, same-origin auth rewrite, sign in on web | Cookie behaviour; fix with the rewrite |
| 1 | Layer A hardening: pull on focus, per-field merge, log ids, tests | Low (pure rules) |
| 2 | `live_sessions` table + `/live` API + client timer reads from it; polling transport | Medium: timer store refactor, the main work |
| 3 | `RoamingPet` tier 1 driven by live state | Low |
| 4 | Enable Neon Realtime, replace polling | Beta service; polling stays as fallback |
| 5 | Document PiP pet; optionally a Tauri shell | Browser support |

## 7. Open risks

- The timer store (`src/store/game.js`) is the most invasive change in Phase 2; it needs tests in
  `tests/timer.test.mjs` before refactoring.
- Production data is real. Migrations stay additive, and the new fields are ignored by the older phone build
  (the server already preserves fields an old app omits).
- The server needs a deploy (`npm run deploy:api`) before a new client ships, as noted in earlier sessions.
