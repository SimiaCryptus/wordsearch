# Wordsearch — Multiplayer Design

> **Pattern:** 1. Communal / Co-op Shared Board (`play` mode) + 4. Seeded Race (`collapse` mode)  
> **Players:** 2–8 (default cap 8; server ceiling 16)  
> **Server Primitives Used:** Monotonic `seq`, in-memory ring buffer (`?since=seq` replay), atomic `claimKey` (`409 already_claimed` deduplication). `turnMode` is **not** used (`turnMode: false`).  
> **Hosting / Origin:** Same-origin under `https://games.cognotik.com/games/wordsearch/` using `/api/mp/*` and `/ws/mp/*` behind CloudFront (`connect-src 'self'` CSP unchanged).

---

## 1. Concept & Player Experience

Friends click a shared room link and immediately land on the **exact same letter grid** (square or hexagonal, Signature Markov camouflage or Classic uniform-random filler) with the welcome overlay bypassed.

- **Communal Hunt (Primary — Play Mode):** Everyone scans the same board simultaneously. The instant a player highlights a hidden target word (or an eligible 4+ letter bonus dictionary word), it locks on the server via `claimKey` and lights up on every screen in that finder's seat color, crossing it off the shared word list with their initial/badge and incrementing their score. When the last target word is claimed, a shared victory banner and standings table appear.
- **Collapse Race (Secondary — Collapse Mode):** Players start on an identical initial grid and race a fixed 3-minute timer to rack up the highest cascading score independently. Periodic score heartbeats (`collapse:score`) update a live sidebar standings strip without syncing tile-by-tile gravity animations.

**Explicitly NOT synced:**

- Mouse/touch hover positions, in-progress first-letter anchor clicks (`td.selecting`), or wrong-guess flashes (`flashWrong`).
- Local UI preferences: ThemeCAD palette (`cognotik:theme`), Tartlet audio mute/synth drawer (`cognotik:audio`), font scale/family (`cfg-fontscale`, `cfg-fontfamily`), or sidebar width.
- Chat, player profiles, or persistent leaderboards (local personal bests in `bestScores.js` stay single-player only).

---

## 2. Codebase Readiness Audit

| Area                     | Current State in `games/wordsearch/`                                                                                                                                                                                                                                                                                                                                                                       | Readiness & Gaps                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| :----------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Architecture**         | Vanilla ES modules (`src/index.js` → `src/ui/app.js`), zero build step, DOM `<table>` renderer (`src/ui/render.js`).                                                                                                                                                                                                                                                                                       | Clean separation between puzzle generation (`src/generator.js`) and UI modes (`src/ui/playMode.js`, `src/ui/collapseMode.js`).                                                                                                                                                                                                                                                                                                                                        |
| **Modes & URL Settings** | `play` (Classic/Signature Wordsearch) and `collapse` (endless cascading). `src/ui/urlState.js` maps 22 controls (`mode`, `classic`, `preset`, `w`, `h`, `order`, `lattice`, `combiner`, `sampling`, `wordcount`, `nobackwards`, `noavoidwords`, `seed`, etc.). `persistConfigToUrl()` already preserves unknown params like `room`. `app.js:shouldBypassWelcome()` already checks `urlParams.has('room')`. | **Gap 1:** `cfg-reftext` and `cfg-words` have `persist: false` in `urlState.js`, so pasted custom text is not shareable via URL. Multiplayer rooms should lock to built-in presets (`src/ui/presets.js`: `fantasy`, `science`, `kids`, `computers`, `nature`, `space`, `ocean`, `food`) or same-origin URLs.                                                                                                                                                          |
| **RNG & Seeding**        | **Already deterministic.** `src/util/rng.js` implements `hashSeed()` (xfnv1a) + `mulberry32()` via `makeRng(seedStr)`. `src/ui/controls.js:readConfig()` passes `rng` into `generatePuzzle()` → `selectWords()`, `placeWords()`, and `fillGrid()`. `collapseMode.js:buildFillState()` reuses `cfg.rng`. Only confetti (`playMode.js:148-152`) and fallback seed gen (`app.js:205`) call `Math.random()`.   | **Ready.** Converting the server's numeric `u64` room `seed` via `String(seed)` into `#cfg-seed` produces byte-identical grids on all clients.                                                                                                                                                                                                                                                                                                                        |
| **Local 2P / AI Hooks**  | None. `playMode.js` holds module-private `state` (`found: Set<string>`, `bonus: Set<string>`) with no owner tracking or external claim API.                                                                                                                                                                                                                                                                | **Gap 2:** Need exported hooks (`applyRemoteClaim`, `getClaimState`, `onLocalMatch` callback) and per-seat color classes instead of a single `.found-cell` color. **Gap 3:** `app.js:864-888` calls `initPlay()`/`initCollapse()` on `window` resize, which wipes `state.found` — resize must only recompute `--cell-size` (or re-apply claims). **Gap 4:** `visibilitychange` auto-pause (`app.js:721`) and local Pause button must be disabled in live multiplayer. |
| **CSP / Origin / PWA**   | `index.html:8` enforces `connect-src 'self'`. `<cognotik-game-bar>` is loaded via `/js/game-bar.js`, and `style.css` already respects `--cognotik-safe-top`.                                                                                                                                                                                                                                               | Same-origin `/api/mp/*` and `/ws/mp/*` require **zero CSP changes**. **Gap 5:** `src/pwa/sw.js` caches all `GET` responses; add an early bypass for `/api/mp/` and `/ws/mp/` paths as a safeguard.                                                                                                                                                                                                                                                                    |

---

## 3. Multiplayer Modes & Rules

### Mode 1: `communal` — Communal Hunt (Play Mode)

- **Setup:** Host picks any Play Mode config (preset, grid size `5×5`–`40×40`, `square` or `hex` lattice, Signature Markov or Classic mode). Room opens in a brief lobby state until host clicks **Start Match** (or immediately if 2+ players are present and host starts).
- **Gameplay:** All players search the same seeded grid. Selecting a valid unclaimed target word or 4+ letter non-overlapping bonus word sends `word:claim` with a server-enforced `claimKey`.
- **Scoring:** Target word = `+10 pts` (+ `word.length` bonus for words ≥ 7 letters); Bonus dictionary word = `+5 pts`. Each word can only be claimed once globally (`409 already_claimed` on ties).
- **Win Condition:** Match ends automatically when `found.size === placements.length`. Highest score wins (tie-breaker: more target words found, then earliest final claim `seq`). Host can click **Next Round** (`round:start` with a new `seed`) without recreating the room.

### Mode 2: `collapse_race` — Collapse Race (Collapse Mode, 3-Minute Sprint)

- **Setup:** Shared initial seeded grid with `mode: 'collapse'` and a synchronized `durationMs` (default `180000`, 3 min).
- **Gameplay:** Players clear words/runs locally on their own board (gravity drops and Markov refills stay local). Every clear (throttled to ≤ 1 Hz) broadcasts `collapse:score` with `{ score, wordsCleared, bestWord }`.
- **Win Condition:** When `Date.now() >= roundEndsAt` (derived from `round:start` server `ts + durationMs`), each client locks input and emits `collapse:finish`. Highest score wins.

---

## 4. Room Settings, Determinism & URL Format

`getSettings()` serializes only puzzle-affecting parameters (excluding local font/debug/pasted-text fields):

```json
{
  "mode": "play",
  "classic": false,
  "preset": "fantasy",
  "w": 15,
  "h": 15,
  "order": 3,
  "lattice": "hex",
  "combiner": "vote",
  "sampling": "weighted",
  "wordcount": 0,
  "nobackwards": true,
  "noavoidwords": false,
  "wordlisturl": "wordlist.txt",
  "durationMs": 180000
}
```

**How `seed` ensures fairness:**

1. The host creates the room via `POST /api/mp/rooms` with `settings` and an initial `seed` (or server-generated `u64`).
2. Every joining client receives `{ settings, seed, mode }` in `applyRoomConfig()`, loads the preset via `applyPreset(root, settings.preset)` and global dictionary via `loadExternalWordList(settings.wordlisturl)`, sets `#cfg-seed` to `String(seed)`, and calls `generatePuzzle(readConfig(root))`.
3. Because `makeRng(String(seed))` feeds `selectWords`, `placeWords`, and `fillGrid` deterministically in fixed order, every client builds the exact same `Grid` and `placement.placed` array—including identical coordinates—without ever sending the board over the wire.

**Example Invite URL:**

```text
https://games.cognotik.com/games/wordsearch/?mode=play&preset=fantasy&lattice=hex&w=15&h=15&room=k4x9m2-7p2q8r
```

_(The room's authoritative `seed` and `settings` come from the server on WS join, preventing URL tampering by guests.)_

---

## 5. Event Bus Protocol

All events use the standard Cognotik envelope (`{ seq, ts, senderId, type, targetId, claimKey, payload }`).

| `type`            | Direction  | `claimKey` / `turnMode`                                                       | Payload JSON                                                                                            | Rate / Frequency            |
| :---------------- | :--------- | :---------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------ | :-------------------------- |
| `round:start`     | Host → All | `claimKey: "round:<roundId>"`                                                 | `{ "roundId": 2, "seed": "9812741", "durationMs": 180000 }`                                             | Once per round (rematch)    |
| `word:claim`      | Any → All  | `claimKey: "r<roundId>:t:<WORD>"` (target) or `"r<roundId>:b:<WORD>"` (bonus) | `{ "roundId": 1, "kind": "target" \| "bonus", "word": "DRAGON", "cells": [[2,4],[7,4]], "points": 10 }` | Bursty, < 1/sec per player  |
| `collapse:score`  | Any → All  | None                                                                          | `{ "roundId": 1, "score": 42, "wordsCleared": 9, "lastWord": "QUEST" }`                                 | ≤ 1 Hz (debounced on clear) |
| `collapse:finish` | Any → All  | `claimKey: "r<roundId>:fin:<uid>"`                                            | `{ "roundId": 1, "score": 84, "wordsCleared": 17 }`                                                     | Once at timer end           |
| `match:complete`  | Host → All | `claimKey: "r<roundId>:done"`                                                 | `{ "roundId": 1, "standings": [{ "uid": "u_8f3a1c", "score": 60, "targets": 6 }] }`                     | Once per round              |

**Reconnect & Replay (`?since=seq`):**

- Clients track `lastSeq` in memory. On WebSocket reconnect, `js/multiplayer.js` connects to `/ws/mp/rooms/:roomId?since=<lastSeq>` and replays missed events in strict `seq` order.
- Because a full Wordsearch match generates ~15–60 `word:claim` events (well inside the server's 500-event ring buffer), replaying from `since=0` on a fresh tab or mid-game reload reconstructs the **entire board highlight state and scoreboard** deterministically—no `state:snapshot` is needed.
- `cells` in `word:claim` is sent as `[startCoord, endCoord]` (2 points, ~40 bytes) so recipients expand the exact line via `lineCells(a, b)` even for bonus words not in `placement.placed`.

---

## 6. Client Integration Plan

### Files to Add / Modify

1. **Add `src/ui/multiplayerAdapter.js`** — Registers with `window.CognotikMultiplayer`, manages seat color assignment (`--mp-seat-0`..`--mp-seat-7`), scoreboard state, and round lifecycle.
2. **Modify `src/ui/playMode.js`** — Export `applyRemoteClaim({ word, kind, cells, senderId, seatIndex, points })`, add optional `onLocalClaim(claim)` hook in `onCell` (deferring local mutation until server echo in multiplayer, or optimistic highlight + rollback on `409`), and tag `<td>` / `<li>` with `data-seat="<0..7>"`.
3. **Modify `src/ui/collapseMode.js`** — Add optional `onClear({ score, wordsCleared, lastWord })` and `durationMs` countdown support for `collapse_race`.
4. **Modify `src/ui/app.js`** — Export `applyMultiplayerConfig(root, { settings, seed, mode })`, guard `resize` so it only updates `--cell-size` without wiping `playMode` state, disable `visibilitychange` auto-pause during active rooms, and wire `initMultiplayerAdapter(root)` at the end of `initApp()`.
5. **Modify `style.css`** — Add 8 theme-harmonized seat colors derived from existing ThemeCAD tokens (`--color-brand`, `--color-accent`, `--color-success`, `--color-bonus`, `--color-warning`, `--color-danger`, plus OKLab `color-mix()` intermediates) and a compact `#mp-scoreboard` strip inside `#panel-play` / `#panel-collapse`.
6. **Modify `src/pwa/sw.js`** — Skip caching for `/api/mp/` and `/ws/mp/` URLs.

### `registerGame(...)` Integration Sketch (`src/ui/multiplayerAdapter.js`)

```js
export function initMultiplayerAdapter(root, hooks) {
  if (!window.CognotikMultiplayer) return;

  window.CognotikMultiplayer.registerGame({
    gameId: 'wordsearch',
    modes: [
      { id: 'communal', label: 'Communal Hunt', minPlayers: 2, maxPlayers: 8 },
      { id: 'collapse_race', label: 'Collapse Race (3m)', minPlayers: 2, maxPlayers: 8 },
    ],
    getSettings: () => hooks.getShareableSettings(root),
    applyRoomConfig: async ({ settings, seed, mode, isHost, selfId }) => {
      await hooks.startMultiplayerRound(root, {
        settings,
        seed: String(seed),
        mpMode: mode,
        isHost,
        selfId,
        onLocalClaim: ({ roundId, kind, word, cells, points }) => {
          const prefix = kind === 'target' ? 't' : 'b';
          window.CognotikMultiplayer.send(
            'word:claim',
            { roundId, kind, word, cells: [cells[0], cells[cells.length - 1]], points },
            { claimKey: `r${roundId}:${prefix}:${word.toUpperCase()}` }
          );
        },
        onCollapseClear: ({ roundId, score, wordsCleared, lastWord }) => {
          window.CognotikMultiplayer.send('collapse:score', {
            roundId,
            score,
            wordsCleared,
            lastWord,
          });
        },
      });
    },
    onEvent: (ev) => {
      if (ev.type === 'word:claim') hooks.applyRemoteClaim(root, ev);
      else if (ev.type === 'collapse:score') hooks.updateRivalScore(root, ev);
      else if (ev.type === 'round:start') hooks.startNextRound(root, ev.payload);
      else if (ev.type === 'match:complete') hooks.showMatchStandings(root, ev.payload);
    },
    onPresence: (players) => hooks.renderScoreboard(root, players),
  });
}
```

### Minimal HUD / UI Additions

- **No top-left overlap:** `<cognotik-game-bar>` owns Sign-In, Host Room, Copy Invite Link, and the player roster; `style.css` already applies `var(--cognotik-safe-top, 0px)` to `body` and `aside`.
- **Sidebar scoreboard (`#mp-scoreboard`):** Rendered inside `#panel-play` / `#panel-collapse` only when in a room (hidden in single-player). Shows compact pill rows: `[seat dot] Name — score (words)`, styled with `--surface-strong`, `--border`, and `--color-text`.
- **Grid & Word List attribution:** Claimed cells get `td.found-cell[data-seat="N"]` (color-coded border/fill) and `#play-words li.found` shows a small colored seat dot + finder initials. Pause and Configure buttons are disabled (or labeled "Leave room to configure") while in a room.

---

## 7. Edge Cases & Verification

- **Simultaneous word claim (race condition):** Two players highlight `DRAGON` within 50 ms. Both send `word:claim` with `claimKey: "r1:t:DRAGON"`. The server accepts the first, broadcasts it with `seq: N`, and rejects the second with `409 already_claimed`. The losing client receives the broadcast for the winner and plays a subtle neutral cue instead of a victory chime—no double-scoring.
- **Disconnect / Reload mid-match:** Reconnecting with `?since=<lastSeq>` (or `since=0` on full page reload) replays all prior `word:claim` events from the server ring buffer and re-paints every found word and score.
- **Host leaves mid-game:** Because the server owns `claimKey` and broadcast fan-out, the active round finishes cleanly without the host. Either `<cognotik-game-bar>` promotes the next seat to host for **Next Round**, or players start a new room.
- **Custom pasted text in a room:** When hosting, if the user edited `#cfg-reftext` or `#cfg-words` away from the selected preset, show a non-blocking notice that multiplayer uses the selected preset (`fantasy`, etc.) so all players share the same puzzle.
- **Single-player offline isolation:** When `?room=` is absent and no room is hosted, `js/multiplayer.js` is never loaded, `playMode.js`/`collapseMode.js` run 100% locally with `bestScores.js` and `sw.js` offline support untouched.

### 2-Player Playwright E2E Test Plan

Run against local Rust server (`cargo run`) + static site server using two isolated `browser.newContext()` sessions (Player A = Host, Player B = Guest) with mocked/test OAuth cookies:

1. **Room creation & determinism:** Player A opens `/games/wordsearch/?preset=kids&w=10&h=10`, hosts a `communal` room, and copies the `?room=` URL. Player B opens that URL; assert welcome overlay is hidden and `table.ws-grid-play` cell text matrix is **100% identical** between A and B.
2. **Claim sync & attribution:** Player A clicks first and last cell of target word #1; assert both A and B mark word #1 `.found` in `#play-words`, highlight the same `<td>` cells with `data-seat="0"`, and show A's score as `10`.
3. **Atomic `claimKey` race:** Both A and B submit target word #2 simultaneously (`Promise.all`); assert exactly one player receives the points and both clients agree on the same `data-seat` owner.
4. **Reconnect replay:** Close Player B's page, reopen the same `?room=` URL, and assert words #1 and #2 are immediately restored from `?since=0` replay.
5. **Single-player regression:** Open `/games/wordsearch/?autostart=1` with no `?room=`; assert zero `/api/mp/` or `/ws/mp/` network requests and normal local solve + `bestScores.js` recording.
