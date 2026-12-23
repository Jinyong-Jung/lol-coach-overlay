// Timeline alerts keyed by game time in seconds.
// Season 2026 / Patch 26.x timings.
// `msg` is the English default; `key` selects the localized version in
// services/uiLang.js (alert.tl.*) when the coach language has one.
const TIMELINE_ALERTS = [

  // ── Early game ──────────────────────────────────────────────────────────
  { time: 5,    msg: 'CS benchmark: 7+ per minute',                            cat: 'farming',   pri: 'normal',  key: 'alert.tl.csBenchmark' },
  { time: 65,   msg: 'Freezing the wave denies farm to a laner who\'s behind', cat: 'wave',      pri: 'normal',  key: 'alert.tl.freezing' },

  // ── Scuttlecrab (2:55) ──────────────────────────────────────────────────
  { time: 160,  spawnAt: 175,  msg: '⚠ Scuttler spawns in 15s',                              cat: 'objective', pri: 'warning', key: 'alert.tl.scuttleIn15' },
  { time: 175,  msg: 'Scuttler up (2:55) — jungler heading to river',          cat: 'gank',      pri: 'warning', key: 'alert.tl.scuttleUp' },
  { time: 190,  msg: '⚠ First gank window is open',                            cat: 'vision',    pri: 'warning', key: 'alert.tl.firstGank' },

  // ── Dragon (5:00) ───────────────────────────────────────────────────────
  { time: 270,  spawnAt: 300,  msg: '🐉 Dragon spawns in 30s',                               cat: 'objective', pri: 'warning', key: 'alert.tl.dragonIn30' },
  { time: 285,  spawnAt: 300,  msg: '🐉 Dragon spawns in 15s',                                cat: 'objective', pri: 'warning', key: 'alert.tl.dragonIn15' },
  { time: 300,  msg: '🐉 DRAGON UP (5:00)',                                   cat: 'objective', pri: 'urgent',  key: 'alert.tl.dragonUp' },

  // ── Void Grubs (8:00) — spawns once, no respawn ──────────────────────────
  { obj: 'grubs', time: 450,  spawnAt: 480,  msg: '🐛 Void Grubs spawn in 30s (8:00) — top side objective', cat: 'objective', pri: 'warning', key: 'alert.tl.grubsIn30' },
  { obj: 'grubs', time: 465,  spawnAt: 480,  msg: '🐛 Void Grubs spawn in 15s',                             cat: 'objective', pri: 'warning', key: 'alert.tl.grubsIn15' },
  { obj: 'grubs', time: 480,  msg: '🐛 VOID GRUBS UP (8:00) — one chance, no respawn',     cat: 'objective', pri: 'urgent',  key: 'alert.tl.grubsUp' },

  // ── Mid game macro ───────────────────────────────────────────────────────
  { time: 600,  msg: 'Dragon contest window opening — split-push carries more risk from here', cat: 'macro', pri: 'normal',  key: 'alert.tl.dragonWindow' },
  { time: 660,  msg: 'River and jungle paths are common ambush spots this phase', cat: 'vision', pri: 'warning', key: 'alert.tl.ambush' },
  { time: 720,  msg: 'A crashed wave gives more room to roam safely',          cat: 'wave',      pri: 'normal',  key: 'alert.tl.roamRoom' },

  // ── Rift Herald (15:00) — spawns once, despawns 19:45 ────────────────────
  { obj: 'herald', time: 870,  spawnAt: 900,  msg: '⚔ Rift Herald spawns in 30s (15:00) — top river',       cat: 'objective', pri: 'warning', key: 'alert.tl.heraldIn30' },
  { obj: 'herald', time: 885,  spawnAt: 900,  msg: '⚔ Rift Herald spawns in 15s',                            cat: 'objective', pri: 'warning', key: 'alert.tl.heraldIn15' },
  { obj: 'herald', time: 900,  msg: '⚔ RIFT HERALD UP (15:00) — spawns once',                cat: 'objective', pri: 'urgent',  key: 'alert.tl.heraldUp' },

  // ── Baron (20:00) ───────────────────────────────────────────────────────
  { obj: 'baron', time: 1150, spawnAt: 1200, msg: '🟣 Baron spawns in 50s',                                 cat: 'objective', pri: 'warning', key: 'alert.tl.baronIn50' },
  { obj: 'baron', time: 1185, msg: 'Baron fights favor whichever side cleared waves first',   cat: 'wave',      pri: 'normal',  key: 'alert.tl.baronFights' },
  { obj: 'baron', time: 1200, msg: '🟣 BARON NASHOR UP (20:00)',                             cat: 'objective', pri: 'urgent',  key: 'alert.tl.baronUp', clock: '20:00' },

  // ── Late game ────────────────────────────────────────────────────────────
  { time: 1500, msg: 'Late game — fights without vision are high-risk here',   cat: 'macro',     pri: 'normal',  key: 'alert.tl.lateVision' },
  { time: 1800, msg: '30 min — single mistakes carry more weight from here',   cat: 'macro',     pri: 'normal',  key: 'alert.tl.thirtyMin' },
]

// Swiftplay (patch 26.x): Baron at 12:00, no Void Grubs or Rift Herald, only 2 elemental drakes
// (2 = Dragon Soul), Elder Dragon at a fixed 15:00. Source: LoL Wiki "Swiftplay" (Oct 2026).
const CLASSIC_BARON_AT = 1200
const SWIFT_BARON_AT   = 720
const SWIFT_ELDER_AT   = 900
const SWIFTPLAY_TIMELINE = [
  ...TIMELINE_ALERTS
    .filter(a => a.obj !== 'grubs' && a.obj !== 'herald')
    .map(a => a.obj === 'baron'
      ? { ...a, time: a.time - (CLASSIC_BARON_AT - SWIFT_BARON_AT),
          ...(a.spawnAt ? { spawnAt: SWIFT_BARON_AT } : {}),
          ...(a.clock ? { clock: '12:00' } : {}),
          msg: a.msg.replace('20:00', '12:00') }
      : a),
  { time: 870, spawnAt: SWIFT_ELDER_AT, obj: 'elder', msg: '🐉 Elder Dragon spawns in 30s (15:00)', cat: 'objective', pri: 'warning', key: 'alert.tl.elderIn30' },
  { time: 900, obj: 'elder', msg: '🐉 ELDER DRAGON UP (15:00)', cat: 'objective', pri: 'urgent', key: 'alert.tl.elderUp' },
].sort((a, b) => a.time - b.time)
