/**
 * Threat assessment: risk score, spacing (distance) control, and jungle-location inference.
 *
 * Policy boundaries (Riot developer policy — see docs/risk-distance-jungle.md):
 *  - Read-only. Inputs come from the Live Client Data API (127.0.0.1:2999) and Data Dragon.
 *    No game files, no injection, no input automation.
 *  - NO cooldown tracking, ever. This module never reads `abilities`, `summonerSpells`,
 *    cooldown fields, or anything that could reveal enemy Flash / ultimate readiness.
 *    Respawn timers are scoreboard facts (who is dead, for how long), not cooldowns.
 *  - Enemy positions are only ever used when a position is actually reported for that
 *    tick. When it is not reported, the last reported position is kept and labelled
 *    `stale` with its age — it is never presented as a current position.
 *  - Jungle location is an ESTIMATE from game-time camp schedules and last-seen data.
 *    Camp kills are not reported by the API, so a camp "up" on schedule is not proof.
 *
 * Pure logic only (no Electron, no DOM, no network): used by main.js (require) for the
 * Data Dragon range table and by the overlay bar (window.ThreatAssessment).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.ThreatAssessment = factory()
})(typeof self !== 'undefined' ? self : this, function () {
  const NEARBY_RADIUS = 1200   // world units: "nearby" for the risk score
  const SAFE_BUFFER = 150      // world units kept beyond an enemy's longest range
  const DANGER_AT = 55         // score >= this -> DANGER
  const CAREFUL_AT = 30        // score >= this -> CAREFUL, else SAFE

  // Jungle camp first-spawn times come from src/data/game_rules.json (patch 26.x:
  // buffs/wolves/raptors 55s, Gromp/Krugs 67s). Respawn intervals are the standard
  // Summoner's Rift schedule and are used ONLY to label a camp "due on schedule" —
  // whether a camp was actually taken is never observed, so every camp result is
  // schedule-only. Swiftplay/ARAM do not use this table (see assessJungle).
  const CAMP_SCHEDULE = [
    { id: 'buff',    label: 'Blue / Red buff', firstSpawn: 55, respawnAfter: 300 },
    { id: 'gromp',   label: 'Gromp',           firstSpawn: 67, respawnAfter: 240 },
    { id: 'krugs',   label: 'Krugs',           firstSpawn: 67, respawnAfter: 240 },
    { id: 'wolves',  label: 'Wolves',          firstSpawn: 55, respawnAfter: 210 },
    { id: 'raptors', label: 'Raptors',         firstSpawn: 55, respawnAfter: 210 },
  ]

  const norm = (name) => String(name || '').toLowerCase().replace(/[^a-z]/g, '')
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
  const finite = (v) => typeof v === 'number' && Number.isFinite(v)

  /**
   * Health percent from whatever shape the API used, or null when unknown.
   * allPlayers entries in the Live Client API carry no health fields, so enemy
   * health is usually null — callers must skip that factor, not guess it.
   */
  function healthPct(p) {
    if (!p || typeof p !== 'object') return null
    for (const [cur, max] of [
      ['currentHealth', 'currentHealthMax'], ['health', 'healthMax'],
      ['health', 'maxHealth'], ['hp', 'maxHp'],
    ]) {
      if (finite(p[cur]) && finite(p[max]) && p[max] > 0) return clamp((p[cur] / p[max]) * 100, 0, 100)
    }
    return null
  }

  /**
   * World position {x, y} or null. Careful: in allPlayers, `position` is the ROLE
   * string ('MIDDLE', 'JUNGLE', ...), not coordinates — only an object with finite
   * x/y counts. activePlayer.position is the real {x, y} shape.
   */
  function extractPosition(p) {
    if (!p || typeof p !== 'object') return null
    if (p.position && typeof p.position === 'object' && finite(p.position.x) && finite(p.position.y)) {
      return { x: p.position.x, y: p.position.y }
    }
    if (finite(p.x) && finite(p.y)) return { x: p.x, y: p.y }
    return null
  }

  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

  /**
   * Build { normName -> { champion, internal, attackRange, skillRange, maxRange,
   * hasRangedSkill } } from Data Dragon:
   *  - `championList`: values of champion.json (each has `id`, `name`, `range`).
   *  - `detailsByKey`: per-champion JSON values (keyed by internal id or display
   *    name); their `spells[].range` gives skill ranges. Non-numeric ranges
   *    ('self', 'none') are ignored.
   * Data Dragon reports ranges only — it does not classify skillshots or dashes,
   * so this module never claims one. `hasRangedSkill` simply means the longest
   * skill range beats the attack range; warnings fire on any in-range threat.
   */
  function buildRangeTable(championList = [], detailsByKey = {}) {
    const table = {}
    const detailFor = (internal, name) =>
      detailsByKey[internal] || detailsByKey[name] || detailsByKey[norm(name)] || null
    const skillRangeOf = (detail) => {
      if (!detail || !Array.isArray(detail.spells)) return null
      const ranges = detail.spells.map((s) => s?.range).filter((r) => finite(r) && r > 0)
      return ranges.length ? Math.max(...ranges) : null
    }
    for (const c of Array.isArray(championList) ? championList : []) {
      if (!c?.name) continue
      const attackRange = finite(c.range) && c.range > 0 ? c.range : null
      const skillRange = skillRangeOf(detailFor(c.id, c.name))
      const maxRange = Math.max(attackRange ?? 0, skillRange ?? 0) || null
      table[norm(c.name)] = {
        champion: c.name, internal: c.id ?? null, attackRange, skillRange, maxRange,
        hasRangedSkill: skillRange != null && attackRange != null && skillRange > attackRange,
      }
    }
    // Details for champions missing from the list (e.g. LCU-only fallback): skill
    // range alone is still a usable, conservative threat range.
    for (const [key, detail] of Object.entries(detailsByKey || {})) {
      const skillRange = skillRangeOf(detail)
      if (!skillRange || !detail?.name) continue
      if (!table[norm(detail.name)]) {
        table[norm(detail.name)] = {
          champion: detail.name, internal: detail.id ?? key, attackRange: null,
          skillRange, maxRange: skillRange, hasRangedSkill: false,
        }
      }
    }
    return table
  }

  /**
   * Spacing check for one tick. `lastKnown` maps norm(champion) -> {x, y, at}
   * and is only updated when a live position is reported. Returns a fresh map —
   * callers store it for the next tick.
   *
   * Each threat: { champion, distance, inRange, safeDistance, threat, stale,
   * ageSec, maxRange, attackRange, skillRange, hasRangedSkill }
   *  - threat: 'in-skill-range' | 'in-attack-range' | 'out-of-range' | 'dead' |
   *            'unknown' (no live position) | 'unknown-range' (position, no range data)
   *  - When no live position exists, distance/inRange are null (never false) and
   *    `stale` carries the last-seen age so the UI can say "last seen Ns ago".
   */
  function assessDistances({ me, enemies = [], rangeTable = {}, lastKnown = {}, gameTime = 0 } = {}) {
    const myPos = extractPosition(me)
    const nextKnown = { ...(lastKnown || {}) }
    const threats = []
    let anyLive = false
    for (const e of enemies ?? []) {
      if (!e?.championName) continue
      const key = norm(e.championName)
      const info = rangeTable?.[key] || null
      const base = {
        champion: e.championName, attackRange: info?.attackRange ?? null,
        skillRange: info?.skillRange ?? null, maxRange: info?.maxRange ?? null,
        hasRangedSkill: !!info?.hasRangedSkill,
      }
      if (e.isDead) {
        delete nextKnown[key]
        threats.push({ ...base, distance: null, inRange: null, safeDistance: null, threat: 'dead', stale: false, ageSec: null })
        continue
      }
      const pos = extractPosition(e)
      if (myPos && pos) {
        anyLive = true
        const d = Math.round(distance(myPos, pos))
        nextKnown[key] = { x: pos.x, y: pos.y, at: gameTime }
        if (base.maxRange == null) {
          threats.push({ ...base, distance: d, inRange: null, safeDistance: null, threat: 'unknown-range', stale: false, ageSec: 0 })
        } else {
          const inRange = d <= base.maxRange
          threats.push({
            ...base, distance: d, inRange, safeDistance: base.maxRange + SAFE_BUFFER,
            threat: inRange ? (base.hasRangedSkill ? 'in-skill-range' : 'in-attack-range') : 'out-of-range',
            stale: false, ageSec: 0,
          })
        }
        continue
      }
      const last = nextKnown[key]
      if (last) {
        threats.push({
          ...base, distance: null, inRange: null, safeDistance: base.maxRange ? base.maxRange + SAFE_BUFFER : null,
          threat: 'unknown', stale: true, ageSec: Math.max(0, Math.round(gameTime - (last.at ?? gameTime))),
        })
      } else {
        threats.push({
          ...base, distance: null, inRange: null, safeDistance: base.maxRange ? base.maxRange + SAFE_BUFFER : null,
          threat: 'unknown', stale: false, ageSec: null,
        })
      }
    }
    return {
      threats,
      warnings: threats.filter((t) => t.inRange === true),
      lastKnown: nextKnown,
      positionKnown: anyLive,
    }
  }

  /**
   * Jungle-location ESTIMATE. Never returns a confirmed position: camp state is
   * schedule-only (camp kills are not reported) and zones are heuristics from
   * last-seen side, elapsed time, objective windows and your lane.
   * `jungler` is the renderer's existing tracker: { name, champion, isDead,
   * lastSeenTime, lastSeenSide }.
   */
  function assessJungle({ gameTime = 0, jungler = null, myPosition = null, isARAM = false,
    nextDragonSpawn = null, nextBaronSpawn = null } = {}) {
    if (isARAM || !jungler?.name) {
      return { estimate: true, confidence: 'schedule-only', danger: 0, level: 'low',
        label: isARAM ? 'No jungle in ARAM' : 'Enemy jungler not tracked yet',
        zones: [], camps: isARAM ? [] : campSchedule(gameTime), lastSeenAgeSec: null, reasons: [] }
    }
    if (jungler.isDead) {
      return { estimate: true, confidence: 'schedule-only', danger: 0.1, level: 'low',
        label: `${jungler.champion} is dead`, zones: [], camps: campSchedule(gameTime),
        lastSeenAgeSec: Math.max(0, Math.round(gameTime - (jungler.lastSeenTime || 0))), reasons: ['Enemy jungler dead'] }
    }
    const age = Math.max(0, Math.round(gameTime - (jungler.lastSeenTime || 0)))
    let danger = age < 30 ? 0.15 : age < 60 ? 0.35 : age < 120 ? 0.6 : 0.85
    const reasons = [`Enemy jungler unseen for ${age}s`]
    const objectiveWindow = [nextDragonSpawn, nextBaronSpawn]
      .some((s) => finite(s) && gameTime >= s - 60 && gameTime <= s + 30)
    if (objectiveWindow && age >= 25) { danger = Math.min(1, danger + 0.15); reasons.push('Objective window open') }
    const zones = []
    if (age < 30 && jungler.lastSeenSide) {
      zones.push({ label: jungler.lastSeenSide, basis: 'last-seen' })
    } else if (objectiveWindow) {
      zones.push({ label: 'objective area', basis: 'objective-window' })
    } else {
      const laneZone = { TOP: 'top-side jungle', MIDDLE: 'river / both jungles', BOTTOM: 'bot-side jungle',
        UTILITY: 'bot-side jungle', JUNGLE: 'enemy jungle' }[String(myPosition || '').toUpperCase()]
      if (laneZone) zones.push({ label: laneZone, basis: 'lane-heuristic' })
    }
    danger = Math.round(clamp(danger, 0, 1) * 100) / 100
    return {
      estimate: true, confidence: 'schedule-only', danger,
      level: danger < 0.35 ? 'low' : danger < 0.65 ? 'medium' : 'high',
      label: `ESTIMATE · jungle danger ${danger < 0.35 ? 'low' : danger < 0.65 ? 'medium' : 'high'}`,
      zones, camps: campSchedule(gameTime), lastSeenAgeSec: age, reasons,
    }
  }

  function campSchedule(gameTime) {
    return CAMP_SCHEDULE.map((c) => {
      const spawned = gameTime >= c.firstSpawn
      const nextRespawnAt = spawned
        ? c.firstSpawn + (Math.floor((gameTime - c.firstSpawn) / c.respawnAfter) + 1) * c.respawnAfter
        : c.firstSpawn
      return {
        ...c, spawned, nextRespawnAt,
        state: spawned ? 'up on schedule (not observed)' : 'not yet spawned (schedule)',
        dueSoon: spawned && nextRespawnAt - gameTime <= 30,
        confidence: 'schedule-only',
      }
    })
  }

  const isFed = (p, myLevel) => {
    const k = p.scores?.kills ?? 0, d = p.scores?.deaths ?? 0
    return k - d >= 4 || (p.level ?? 0) >= myLevel + 2
  }

  /**
   * Heuristic risk score 0-100 -> SAFE / CAREFUL / DANGER, with plain-language
   * reasons. Inputs are scoreboard facts only (alive/dead, respawn timers, KDA,
   * levels) plus my health and — only when actually reported — positions.
   * Enemy health is used only when a health field is present on the player.
   */
  function assessRisk({ gameTime = 0, me, activePlayer, players = [], nextDragonSpawn = null,
    nextBaronSpawn = null, jungle = null } = {}) {
    if (!me || !Array.isArray(players) || !players.length) return null
    if (me.isDead || (finite(me.respawnTimer) && me.respawnTimer > 0)) {
      return { score: 0, grade: 'SAFE', dead: true, positionKnown: false,
        reasons: ['You are dead — respawn timer running'], factors: {} }
    }
    const myPos = extractPosition(activePlayer) ?? extractPosition(me)
    const allies = players.filter((p) => p.team === me.team && p !== me)
    const enemies = players.filter((p) => p.team && p.team !== me.team)
    const aliveEnemies = enemies.filter((p) => !p.isDead)
    const positionKnown = !!myPos && aliveEnemies.some((p) => extractPosition(p))
    const reasons = []
    let score = 0

    if (positionKnown) {
      const nearby = aliveEnemies.filter((p) => {
        const pos = extractPosition(p)
        return pos && distance(myPos, pos) <= NEARBY_RADIUS
      })
      score += Math.min(44, 22 * nearby.length)
      if (nearby.length) reasons.push(`${nearby.length} ${nearby.length === 1 ? 'enemy' : 'enemies'} within ${NEARBY_RADIUS}u`)
    } else {
      score += Math.min(24, 6 * aliveEnemies.length)
      if (aliveEnemies.length) reasons.push(`${aliveEnemies.length} enemies alive — positions not reported, so "nearby" is unknown`)
    }

    const myHp = healthPct(activePlayer) ?? healthPct(me)
    if (myHp != null) {
      if (myHp < 25) { score += 25; reasons.push('Your HP under 25%') }
      else if (myHp < 50) { score += 15; reasons.push('Your HP under 50%') }
      else if (myHp < 75) { score += 6; reasons.push('Your HP under 75%') }
    }

    const enemyHps = aliveEnemies.map(healthPct).filter((v) => v != null)
    if (enemyHps.length && Math.min(...enemyHps) < 35) { score -= 5; reasons.push('An enemy is low HP (opportunity)') }

    const returning = enemies.filter((p) => p.isDead && finite(p.respawnTimer) && p.respawnTimer <= 15)
    if (returning.length) { score += Math.min(16, 8 * returning.length); reasons.push(`${returning.length} ${returning.length === 1 ? 'enemy' : 'enemies'} returning soon (≤15s)`) }

    const alliesDead = allies.filter((p) => p.isDead)
    if (alliesDead.length) { score += Math.min(20, 10 * alliesDead.length); reasons.push(`${alliesDead.length} ${alliesDead.length === 1 ? 'ally' : 'allies'} dead — outnumbered`) }

    const objective = [['Dragon', nextDragonSpawn], ['Baron', nextBaronSpawn]]
      .find(([, s]) => finite(s) && gameTime >= s - 60 && gameTime <= s + 30)
    if (objective) { score += 12; reasons.push(`${objective[0]} window`) }

    if (jungle && jungle.danger > 0) {
      score += Math.round(18 * jungle.danger)
      if (jungle.danger >= 0.35) reasons.push('Enemy jungler unaccounted for (estimate)')
    }

    const fed = aliveEnemies.find((p) => isFed(p, me.level ?? 1))
    if (fed) { score += 10; reasons.push(`Fed enemy alive: ${fed.championName}`) }

    score = clamp(Math.round(score), 0, 100)
    return {
      score, grade: score >= DANGER_AT ? 'DANGER' : score >= CAREFUL_AT ? 'CAREFUL' : 'SAFE',
      dead: false, positionKnown, reasons: reasons.slice(0, 4),
      factors: { nearbyCount: positionKnown ? aliveEnemies.filter((p) => {
        const pos = extractPosition(p); return pos && distance(myPos, pos) <= NEARBY_RADIUS
      }).length : null, aliveEnemies: aliveEnemies.length, myHpPct: myHp,
        alliesDead: alliesDead.length, enemiesReturning: returning.length,
        objective: objective?.[0] ?? null, jungleDanger: jungle?.danger ?? null, fed: fed?.championName ?? null },
    }
  }

  return {
    NEARBY_RADIUS, SAFE_BUFFER, DANGER_AT, CAREFUL_AT, CAMP_SCHEDULE,
    norm, healthPct, extractPosition, distance, buildRangeTable, assessDistances,
    assessJungle, assessRisk,
  }
})
