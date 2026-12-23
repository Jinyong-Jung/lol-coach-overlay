# Risk score, spacing & jungle estimate

Added on branch `feat/risk-distance-jungle` (local only, not pushed).
Pure logic in `src/services/threatAssessment.js` (UMD: `require` in main.js,
`window.ThreatAssessment` in the bar), wired in `main.js` (Data Dragon range
table), `src/renderer.js` (per-poll computation + bar risk zone) and
`src/dashboard.js` (risk / distance / jungle cards). Tests:
`tests/threatAssessment.test.js` (`npm test`).

## What was added

1. **Risk score** — heuristic 0–100 → `SAFE` / `CAREFUL` (≥30) / `DANGER` (≥55),
   shown in a new bar zone and the dashboard with up to 4 plain-language reasons.
   Factors: nearby/alive enemies, my HP %, enemy HP % (only when reported),
   enemy respawn timers ≤15s, dead allies, Dragon/Baron window, jungle danger,
   fed alive enemy. Dead player → score 0, "DEAD".
2. **Spacing** — Data Dragon attack range (`champion.json`) + skill ranges
   (per-champion JSON, fetched once per game in `main.js:loadThreatRanges`).
   When both my position (`activePlayer.position`) and an enemy position are
   reported, distance vs. the enemy's longest range decides `in-range`, and
   `safeDistance = longest range + 150u` is shown. Entering range fires one
   throttled warning per champion.
3. **Jungle estimate** — camp first-spawn times from `src/data/game_rules.json`
   (55s / 67s) plus respawn intervals, last-seen side/age from the existing
   jungler tracker, objective windows and a lane heuristic. Every result is
   labelled `ESTIMATE` / `schedule-only`.

## Policy boundaries (Riot developer policy)

- **Read-only.** Live Client Data API (`127.0.0.1:2999`) + League Client API +
  public Data Dragon only. No game-file changes, injection, or input automation.
- **No cooldown tracking — deliberately.** This module never reads `abilities`,
  `summonerSpells`, or cooldown fields, and no UI shows Flash/ultimate state.
  Reasons: Riot explicitly bans enemy cooldown tracking (especially Flash/ult),
  and the API only exposes cooldowns for visible enemies anyway, so off-screen
  tracking would be fabrication. Respawn timers are scoreboard facts (who is
  dead, for how long), not cooldowns, and are used only as "returning soon".
- **No invented positions.** In the real Live Client API, `allPlayers` entries
  carry a *role string* in `position` and no coordinates or health; only
  `activePlayer` has `{x, y}` and health. So:
  - `extractPosition` accepts only an object with finite `x`/`y` (the role
    string is ignored — a test pins this).
  - When an enemy position is not reported, the last reported one is kept as
    `stale` with its age and `inRange: null` (unknown, never "safe").
  - The risk score falls back to "N enemies alive — positions not reported, so
    'nearby' is unknown" instead of claiming proximity.
  - Enemy HP % is used only when a health field is actually present.
- **No skillshot/dash claims.** Data Dragon gives ranges, not skillshot/dash
  classification. Warnings therefore fire on *any* in-range threat (attack or
  longest skill range) and are worded as "in range", never "skillshot/dash".
- **Jungle location is an estimate.** Camp kills are not reported by the API,
  so a camp "up on schedule" is not proof it is still there. Zones are
  heuristics and are always labelled `ESTIMATE`.

## Verification

- `npm test` — 44 tests pass (34 pre-existing + 10 new). New tests use
  Live Client-shaped sample fixtures: the real no-position shape, a
  position-reporting shape, stale last-seen handling, cooldown-field
  indifference, risk grades, and camp schedules.
- `node --check` on `main.js`, `preload.js`, `src/renderer.js`,
  `src/dashboard.js`, `src/services/threatAssessment.js`.
- No live game was available, so the Electron UI itself was not run against a
  real match; the per-poll wiring mirrors the existing `updateJungler` /
  `broadcastDashboard` paths.
