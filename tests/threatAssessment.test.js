// Run: node --test tests/
// Sample fixtures shaped like the Live Client Data API (127.0.0.1:2999):
// allPlayers entries carry a ROLE string in `position` and no health/coords;
// activePlayer carries position {x, y} and currentHealth/currentHealthMax.
const test = require('node:test')
const assert = require('node:assert/strict')
const T = require('../src/services/threatAssessment')

const mk = (name, team, extra = {}) => ({
  championName: name, team, position: 'MIDDLE', level: 11, isDead: false,
  respawnTimer: 0, scores: { kills: 2, deaths: 2, assists: 3, creepScore: 120 },
  summonerName: name, ...extra,
})
const TEAM = () => [
  mk('Ahri', 'ORDER'), mk('Vi', 'ORDER', { position: 'JUNGLE' }), mk('Ornn', 'ORDER', { position: 'TOP' }),
  mk('Jinx', 'ORDER', { position: 'BOTTOM' }), mk('Lulu', 'ORDER', { position: 'UTILITY' }),
  mk('Zed', 'CHAOS'), mk('Lee Sin', 'CHAOS', { position: 'JUNGLE' }), mk('Darius', 'CHAOS', { position: 'TOP' }),
  mk("Kai'Sa", 'CHAOS', { position: 'BOTTOM' }), mk('Thresh', 'CHAOS', { position: 'UTILITY' }),
]
const active = (extra = {}) => ({ position: { x: 5000, y: 5000 }, currentHealth: 900, currentHealthMax: 1000, level: 11, ...extra })

test('extractPosition ignores the role string in allPlayers.position', () => {
  assert.equal(T.extractPosition(mk('Ahri', 'ORDER')), null)
  assert.deepEqual(T.extractPosition(active()), { x: 5000, y: 5000 })
  assert.deepEqual(T.extractPosition({ x: 1, y: 2 }), { x: 1, y: 2 })
  assert.equal(T.extractPosition(null), null)
})

test('healthPct reads activePlayer shape and returns null when absent', () => {
  assert.equal(T.healthPct(active({ currentHealth: 250 })), 25)
  assert.equal(T.healthPct(mk('Ahri', 'ORDER')), null, 'allPlayers has no health fields')
  assert.equal(T.healthPct({ currentHealth: 10, currentHealthMax: 0 }), null)
})

test('buildRangeTable takes attack range from champion.json and skill range from details', () => {
  const list = [
    { id: 'Ahri', name: 'Ahri', range: 550 },
    { id: 'Darius', name: 'Darius', range: 125 },
  ]
  const details = {
    Ahri: { id: 'Ahri', name: 'Ahri', spells: [{ range: 1125 }, { range: 'self' }, { range: 800 }, { range: 900 }] },
    Darius: { id: 'Darius', name: 'Darius', spells: [{ range: 'self' }, { range: 200 }, { range: 'self' }, { range: 'self' }] },
  }
  const t = T.buildRangeTable(list, details)
  assert.equal(t.ahri.attackRange, 550)
  assert.equal(t.ahri.skillRange, 1125)
  assert.equal(t.ahri.maxRange, 1125)
  assert.equal(t.ahri.hasRangedSkill, true)
  assert.equal(t.darius.skillRange, 200)
  assert.equal(t.darius.hasRangedSkill, true, '200 > 125')
  assert.equal(T.buildRangeTable([], {}).ahri, undefined)
})

test('assessDistances warns in range, keeps safe distance, and never invents positions', () => {
  const table = T.buildRangeTable(
    [{ id: 'Zed', name: 'Zed', range: 125 }, { id: 'Jinx', name: 'Jinx', range: 550 }],
    { Zed: { name: 'Zed', spells: [{ range: 600 }] }, Jinx: { name: 'Jinx', spells: [{ range: 'self' }] } })
  const me = active()
  const near = mk('Zed', 'CHAOS', { position: { x: 5400, y: 5000 } }) // 400u: inside 600 skill range
  const far = mk('Jinx', 'CHAOS', { position: { x: 7000, y: 5000 } })  // 2000u: out of range
  const r = T.assessDistances({ me, enemies: [near, far], rangeTable: table, gameTime: 600 })
  assert.equal(r.positionKnown, true)
  const zed = r.threats.find((t) => t.champion === 'Zed')
  assert.equal(zed.distance, 400); assert.equal(zed.inRange, true)
  assert.equal(zed.threat, 'in-skill-range'); assert.equal(zed.safeDistance, 750)
  assert.deepEqual(r.warnings.map((w) => w.champion), ['Zed'])
  assert.equal(r.threats.find((t) => t.champion === 'Jinx').threat, 'out-of-range')
  assert.equal(r.lastKnown.zed.at, 600)

  // Next tick Zed is not reported (out of vision): last position is stale, not current.
  const r2 = T.assessDistances({ me, enemies: [mk('Zed', 'CHAOS')], rangeTable: table, lastKnown: r.lastKnown, gameTime: 612 })
  const stale = r2.threats[0]
  assert.equal(stale.threat, 'unknown'); assert.equal(stale.stale, true)
  assert.equal(stale.distance, null); assert.equal(stale.inRange, null, 'unknown, not "safe"')
  assert.equal(stale.ageSec, 12)
  assert.equal(r2.warnings.length, 0)
  // Never seen at all: unknown, no age.
  const r3 = T.assessDistances({ me, enemies: [mk('Zed', 'CHAOS')], rangeTable: table, gameTime: 600 })
  assert.equal(r3.threats[0].stale, false); assert.equal(r3.threats[0].ageSec, null)
})

test('assessDistances ignores cooldown-shaped fields entirely (no cooldown tracking)', () => {
  const me = active()
  const enemy = mk('Zed', 'CHAOS', { abilities: { Q: { cooldown: 0 } }, summonerSpells: { one: { cooldown: 0 } } })
  const r = T.assessDistances({ me, enemies: [enemy], rangeTable: {}, gameTime: 600 })
  assert.equal(r.threats[0].threat, 'unknown', 'zero cooldowns must not create a threat')
  assert.equal(r.threats[0].inRange, null)
})

test('assessRisk: quiet scoreboard is SAFE; low HP + dead allies + objective is DANGER', () => {
  const t = TEAM()
  const calm = T.assessRisk({ gameTime: 600, me: t[0], activePlayer: active(), players: t })
  assert.equal(calm.grade, 'SAFE'); assert.ok(calm.score < 30)
  assert.equal(calm.positionKnown, false, 'allPlayers has no positions in the real API')
  assert.match(calm.reasons.join(' '), /positions not reported/)

  const hot = TEAM()
  hot[0] = { ...hot[0], scores: { kills: 2, deaths: 2, assists: 3 } }
  hot[1].isDead = true; hot[1].respawnTimer = 40; hot[2].isDead = true; hot[2].respawnTimer = 12
  const danger = T.assessRisk({
    gameTime: 590, me: hot[0], activePlayer: active({ currentHealth: 200 }), players: hot,
    nextDragonSpawn: 600, nextBaronSpawn: 1200,
  })
  assert.equal(danger.grade, 'DANGER'); assert.ok(danger.score >= 55)
  assert.match(danger.reasons.join(' '), /under 25%/)
  assert.match(danger.reasons.join(' '), /Dragon window/)
  assert.equal(danger.factors.alliesDead, 2)
})

test('assessRisk uses live positions for "nearby" when both sides report them', () => {
  const t = TEAM()
  t[0] = { ...t[0], position: { x: 5000, y: 5000 } }
  t[5] = { ...t[5], position: { x: 5500, y: 5000 } } // Zed 500u away
  t[6] = { ...t[6], position: { x: 9000, y: 9000 } } // Lee Sin far away
  const r = T.assessRisk({ gameTime: 600, me: t[0], activePlayer: active(), players: t })
  assert.equal(r.positionKnown, true)
  assert.equal(r.factors.nearbyCount, 1)
  assert.match(r.reasons.join(' '), /within 1200u/)
})

test('assessRisk: dead player is not scored as a threat', () => {
  const t = TEAM()
  t[0] = { ...t[0], isDead: true, respawnTimer: 18 }
  const r = T.assessRisk({ gameTime: 600, me: t[0], activePlayer: active(), players: t })
  assert.equal(r.dead, true); assert.equal(r.score, 0); assert.equal(r.grade, 'SAFE')
  assert.equal(T.assessRisk({ me: null, players: [] }), null)
})

test('sample match: full pipeline on a Live Client-shaped poll (no enemy positions)', () => {
  // 12:00, mid: you at 40% HP, enemy jungler unseen 75s, Dragon in 60s.
  const players = TEAM()
  players[0] = { ...players[0], position: 'MIDDLE' }
  const me = players[0]
  const jungle = T.assessJungle({
    gameTime: 720, jungler: { name: 'Lee', champion: 'Lee Sin', isDead: false, lastSeenTime: 645, lastSeenSide: 'mid side' },
    myPosition: 'MIDDLE', nextDragonSpawn: 780, nextBaronSpawn: 1200,
  })
  assert.equal(jungle.estimate, true)
  assert.equal(jungle.level, 'high', '75s unseen + objective window')
  const dist = T.assessDistances({ me: active({ currentHealth: 400 }), enemies: players.filter((p) => p.team === 'CHAOS'), rangeTable: {}, gameTime: 720 })
  assert.equal(dist.positionKnown, false, 'real allPlayers never reports enemy coordinates')
  assert.ok(dist.threats.every((t) => t.threat === 'unknown' && t.inRange === null))
  const risk = T.assessRisk({ gameTime: 720, me, activePlayer: active({ currentHealth: 400 }), players, nextDragonSpawn: 780, nextBaronSpawn: 1200, jungle })
  assert.ok(['CAREFUL', 'DANGER'].includes(risk.grade))
  assert.match(risk.reasons.join(' '), /Dragon window/)
  assert.match(risk.reasons.join(' '), /jungler unaccounted/)
})

test('assessJungle labels everything an estimate and follows camp schedules', () => {
  const jg = { name: 'Lee', champion: 'Lee Sin', isDead: false, lastSeenTime: 520, lastSeenSide: 'top side' }
  const r = T.assessJungle({ gameTime: 540, jungler: jg, myPosition: 'MIDDLE' })
  assert.equal(r.estimate, true); assert.equal(r.confidence, 'schedule-only')
  assert.equal(r.lastSeenAgeSec, 20)
  assert.equal(r.level, 'low')
  assert.match(r.label, /ESTIMATE/)
  assert.deepEqual(r.zones, [{ label: 'top side', basis: 'last-seen' }])
  const buff = r.camps.find((c) => c.id === 'buff')
  assert.equal(buff.firstSpawn, 55); assert.equal(buff.spawned, true)
  assert.equal(buff.nextRespawnAt, 55 + 2 * 300, '55, 355, 655: next after 540 is 655')
  assert.equal(buff.state, 'up on schedule (not observed)')

  const early = T.assessJungle({ gameTime: 30, jungler: jg, myPosition: 'TOP' })
  assert.equal(early.camps.find((c) => c.id === 'gromp').spawned, false)

  const dead = T.assessJungle({ gameTime: 540, jungler: { ...jg, isDead: true }, myPosition: 'TOP' })
  assert.equal(dead.danger, 0.1); assert.deepEqual(dead.zones, [])

  const stale = T.assessJungle({ gameTime: 900, jungler: { ...jg, lastSeenTime: 600, lastSeenSide: null }, myPosition: 'BOTTOM' })
  assert.equal(stale.level, 'high')
  assert.deepEqual(stale.zones, [{ label: 'bot-side jungle', basis: 'lane-heuristic' }])

  const aram = T.assessJungle({ gameTime: 300, jungler: jg, isARAM: true })
  assert.equal(aram.danger, 0); assert.deepEqual(aram.camps, [])
})
