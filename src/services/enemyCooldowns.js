/**
 * Enemy cooldown timers: ultimate (R) + summoner spells for the enemy team.
 *
 * Honesty rule: the Live Client API reports no cooldowns at all. allPlayers
 * entries carry only championName, level, isDead, respawnTimer and
 * summonerSpells[].displayName (see liveclientdata_sample.json); abilities
 * exist only for activePlayer, and the event stream has no cast events.
 * So every value here is one of:
 *   - 'unknown'  : no cast has been observed — only the Data Dragon base
 *                  cooldown at the enemy's level is known (no Haste/items).
 *   - 'estimated': a cast was recorded in `casts` (future hook); remaining
 *                  time is base minus elapsed, ignoring Haste.
 *   - 'locked'   : R before level 6.
 *   - 'dead'     : respawnTimer is the one API-direct timer (not a cooldown).
 * Never present a base/estimated value as the true remaining cooldown.
 *
 * Pure logic only (no Electron, no network): used by main.js (require) and
 * the overlay bar (window.EnemyCooldowns).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.EnemyCooldowns = factory()
})(typeof self !== 'undefined' ? self : this, function () {
  const SLOTS = ['Q', 'W', 'E', 'R']
  const UNLOCK_LEVEL = { Q: 1, W: 2, E: 3, R: 6 }

  const norm = (name) => String(name || '').toLowerCase().replace(/[^a-z]/g, '')

  /** Data Dragon champion/<id>.json -> { <norm champion>: { Q:[...], W:[...], E:[...], R:[...] } } */
  function extractChampionCooldowns(ddData) {
    const out = {}
    for (const champ of Object.values(ddData?.data || {})) {
      if (!champ?.name || !Array.isArray(champ.spells)) continue
      const entry = {}
      SLOTS.forEach((slot, i) => {
        const cd = champ.spells[i]?.cooldown
        if (Array.isArray(cd) && cd.length) entry[slot] = cd.filter(Number.isFinite)
      })
      if (Object.keys(entry).length) out[norm(champ.name)] = entry
    }
    return out
  }

  /** Data Dragon summoner.json -> { <norm name/id>: seconds } (flat, level-independent). */
  function extractSummonerCooldowns(ddData) {
    const out = {}
    for (const s of Object.values(ddData?.data || {})) {
      const secs = Number.isFinite(s.cooldown) ? s.cooldown : parseFloat(s.cooldownBurn)
      if (!Number.isFinite(secs) || secs <= 0) continue
      for (const k of [s.name, s.id, s.rawDisplayName]) if (k) out[norm(k)] = secs
    }
    return out
  }

  const clampLevel = (level) => Math.max(1, Math.min(18, Number.isFinite(level) ? Math.floor(level) : 1))

  /** Base cooldown (seconds) for a slot at a champion level, or null if unknown.
   *  Q/W/E arrays are per-rank (5); R arrays are per-ult-rank (3: levels 6/11/16). */
  function baseCooldown(championCooldowns, championName, slot, level) {
    const arr = championCooldowns?.[norm(championName)]?.[slot]
    if (!Array.isArray(arr) || !arr.length) return null
    const lv = clampLevel(level)
    const idx = slot === 'R' && arr.length <= 3 ? (lv >= 16 ? 2 : lv >= 11 ? 1 : 0) : Math.min(lv - 1, arr.length - 1)
    return arr[Math.min(idx, arr.length - 1)] ?? null
  }

  function summonerBaseCooldown(summonerCooldowns, spell) {
    if (!spell) return null
    for (const k of [spell.displayName, spell.rawDisplayName, spell.name, spell.id]) {
      const v = summonerCooldowns?.[norm(k)]
      if (Number.isFinite(v)) return v
    }
    return null
  }

  function entryFromBase({ slot, name, base, level, unlock, castAt, gameTime }) {
    if (unlock && level < unlock) {
      return { slot, name: name || slot, status: 'locked', confidence: 'locked', baseCooldown: base, remaining: null, unlockLevel: unlock, label: `${slot} Lv ${unlock}+` }
    }
    if (base == null) return { slot, name: name || slot, status: 'unknown', confidence: 'unknown', baseCooldown: null, remaining: null, label: `${slot} ?` }
    if (Number.isFinite(castAt) && Number.isFinite(gameTime)) {
      const remaining = Math.max(0, Math.ceil(base - (gameTime - castAt)))
      return { slot, name: name || slot, status: remaining > 0 ? 'estimated' : 'ready', confidence: 'estimated', baseCooldown: base, remaining, label: remaining > 0 ? `${slot} ${remaining}s*` : `${slot} ready*` }
    }
    return { slot, name: name || slot, status: 'unknown', confidence: 'unknown', baseCooldown: base, remaining: null, label: `${slot} ? (~${Math.round(base)}s)` }
  }

  /**
   * rows = [{ champion, summonerName, position, level, isDead, respawnTimer,
   *   abilities: [{slot, name, status, confidence, baseCooldown, remaining, label}],
   *   summonerSpells: [{slot, name, ...}] }]
   * `casts`: { "<norm champion>|<slot|summoner1|summoner2>": gameTime of last seen cast } — empty today.
   */
  function estimateEnemies({ players = [], me, gameTime, championCooldowns = {}, summonerCooldowns = {}, casts = {} } = {}) {
    if (!me?.team || !Array.isArray(players)) return []
    const rows = []
    for (const p of players) {
      if (!p?.team || p.team === me.team) continue
      const level = clampLevel(p.level)
      const dead = !!p.isDead
      const abilities = SLOTS.map((slot) => entryFromBase({
        slot, name: slot, base: baseCooldown(championCooldowns, p.championName, slot, level),
        level, unlock: UNLOCK_LEVEL[slot], castAt: casts[`${norm(p.championName)}|${slot}`], gameTime,
      }))
      const summonerSpells = [p.summonerSpells?.summonerSpellOne, p.summonerSpells?.summonerSpellTwo]
        .map((sp, i) => sp ? entryFromBase({
          slot: i + 1, name: sp.displayName || sp.rawDisplayName || `Summoner ${i + 1}`,
          base: summonerBaseCooldown(summonerCooldowns, sp), level, unlock: 1,
          castAt: casts[`${norm(p.championName)}|summoner${i + 1}`], gameTime,
        }) : null).filter(Boolean)
      rows.push({
        champion: p.championName || '?', summonerName: p.summonerName || '',
        position: p.position || '', level, isDead: dead,
        respawnTimer: Number.isFinite(p.respawnTimer) ? Math.ceil(p.respawnTimer) : 0,
        abilities, summonerSpells,
      })
    }
    return rows
  }

  const abbrev = (name) => { const s = String(name || ''); return s ? s[0].toUpperCase() + (s[1] || '').toLowerCase() : '?' }
  const compactValue = (e) => {
    if (e.status === 'locked') return `Lv${e.unlockLevel || 6}+`
    if (e.status === 'estimated') return `${e.remaining}s*`
    if (e.status === 'ready') return 'ready*'
    if (e.status === 'unknown' && e.baseCooldown) return `?~${Math.round(e.baseCooldown)}s`
    return '?'
  }

  /** Compact bar chips: same R + summoner-spell values and ?/~/* notation as formatRows, abbreviated. */
  function formatBarChips(rows = []) {
    return rows.map((r) => {
      const ult = r.abilities.find((a) => a.slot === 'R')
      const parts = [`R${compactValue(ult || { status: 'unknown' })}`]
      for (const sp of r.summonerSpells) parts.push(`${abbrev(sp.name || `Summoner ${sp.slot}`)}${compactValue(sp)}`)
      return {
        champion: r.champion || '?', position: r.position || '', isDead: !!r.isDead,
        respawnTimer: Number.isFinite(r.respawnTimer) ? (r.isDead ? Math.max(1, Math.ceil(r.respawnTimer)) : Math.ceil(r.respawnTimer)) : 0,
        text: parts.join(' '), title: formatRows([r])[0],
      }
    })
  }

  /** Dashboard lines: R + summoner spells only. `?` = unobserved, `~` = base CD, `*` = estimated from a seen cast. */
  function formatRows(rows = []) {
    return rows.map((r) => {
      const head = `${r.champion}${r.position ? ` (${r.position})` : ''} L${r.level}${r.isDead ? ` 💀${Math.max(1, r.respawnTimer)}s` : ''}`
      const ult = r.abilities.find((a) => a.slot === 'R')
      const parts = [ult?.label || 'R ?']
      for (const sp of r.summonerSpells) parts.push(`${sp.name || `Summoner ${sp.slot}`} ${sp.status === 'unknown' && sp.baseCooldown ? `? (~${Math.round(sp.baseCooldown)}s)` : sp.label}`)
      return `${head} · ${parts.join(' · ')}`
    })
  }

  return { SLOTS, UNLOCK_LEVEL, norm, extractChampionCooldowns, extractSummonerCooldowns, baseCooldown, summonerBaseCooldown, estimateEnemies, formatRows, formatBarChips }
})
