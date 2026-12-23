// Run: node --test tests/
const test = require('node:test')
const assert = require('node:assert/strict')
const EC = require('../src/services/enemyCooldowns')

const champJson = { data: { Zed: { name: 'Zed', spells: [
  { name: 'Q', cooldown: [6, 6, 6, 6, 6] }, { name: 'W', cooldown: [14, 13, 12, 11, 10] },
  { name: 'E', cooldown: [10, 9.5, 9, 8.5, 8] }, { name: 'R', cooldown: [100, 85, 70] },
] } } }
const summonerJson = { data: {
  SummonerFlash: { name: 'Flash', id: 'SummonerFlash', cooldown: 300, cooldownBurn: '300' },
  SummonerDot: { name: 'Ignite', id: 'SummonerDot', cooldownBurn: '90' },
} }

const TABLES = { championCooldowns: EC.extractChampionCooldowns(champJson), summonerCooldowns: EC.extractSummonerCooldowns(summonerJson) }
const me = { championName: 'Ahri', team: 'ORDER', level: 11 }
const zed = { championName: 'Zed', team: 'CHAOS', level: 11, isDead: false, respawnTimer: 0, position: 'MIDDLE',
  summonerSpells: { summonerSpellOne: { displayName: 'Flash', rawDisplayName: 'SummonerFlash' }, summonerSpellTwo: { displayName: 'Ignite', rawDisplayName: 'SummonerDot' } } }

test('extracts level-scaled champion cooldowns and flat summoner cooldowns', () => {
  assert.deepEqual(TABLES.championCooldowns.zed.R, [100, 85, 70])
  assert.equal(TABLES.summonerCooldowns.flash, 300)
  assert.equal(TABLES.summonerCooldowns.ignite, 90, 'cooldownBurn fallback')
})

test('baseCooldown clamps level and falls back to last rank for R', () => {
  assert.equal(EC.baseCooldown(TABLES.championCooldowns, "Zed", 'R', 6), 100)
  assert.equal(EC.baseCooldown(TABLES.championCooldowns, 'Zed', 'R', 18), 70)
  assert.equal(EC.baseCooldown(TABLES.championCooldowns, 'Zed', 'R', 99), 70)
  assert.equal(EC.baseCooldown(TABLES.championCooldowns, 'Nope', 'R', 11), null)
  assert.equal(EC.summonerBaseCooldown(TABLES.summonerCooldowns, { displayName: 'Flash' }), 300)
  assert.equal(EC.summonerBaseCooldown(TABLES.summonerCooldowns, { rawDisplayName: 'SummonerDot' }), 90)
})

test('no cast observed => unknown with base only, never a fake remaining time', () => {
  const [row] = EC.estimateEnemies({ players: [me, zed], me, gameTime: 600, ...TABLES })
  const r = row.abilities.find(a => a.slot === 'R')
  assert.equal(r.status, 'unknown'); assert.equal(r.confidence, 'unknown'); assert.equal(r.remaining, null)
  assert.equal(r.baseCooldown, 85, 'level 11 -> second R rank')
  assert.equal(r.label, 'R ? (~85s)')
  assert.equal(row.summonerSpells[0].label, '1 ? (~300s)')
  assert.equal(row.summonerSpells[0].name, 'Flash')
})

test('locked ult, missing tables, dead enemies, and allies excluded', () => {
  const low = { ...zed, level: 4, championName: 'LowZed' }
  const [row] = EC.estimateEnemies({ players: [me, low], me, gameTime: 120, ...TABLES })
  assert.equal(row.abilities.find(a => a.slot === 'R').status, 'locked')
  assert.equal(row.abilities.find(a => a.slot === 'E').status, 'unknown')
  const [noTable] = EC.estimateEnemies({ players: [me, zed], me, gameTime: 600, championCooldowns: {}, summonerCooldowns: {} })
  assert.equal(noTable.abilities.find(a => a.slot === 'R').label, 'R ?')
  const [dead] = EC.estimateEnemies({ players: [me, { ...zed, isDead: true, respawnTimer: 19.2 }], me, gameTime: 600, ...TABLES })
  assert.equal(dead.isDead, true); assert.equal(dead.respawnTimer, 20)
  assert.equal(EC.estimateEnemies({ players: [me], me, gameTime: 1, ...TABLES }).length, 0)
  assert.equal(EC.estimateEnemies({ players: [me, zed], gameTime: 1, ...TABLES }).length, 0, 'no me -> no rows')
})

test('a recorded cast produces an estimate (starred), not a fact', () => {
  const [row] = EC.estimateEnemies({ players: [me, zed], me, gameTime: 630, ...TABLES, casts: { 'zed|R': 600 } })
  const r = row.abilities.find(a => a.slot === 'R')
  assert.equal(r.status, 'estimated'); assert.equal(r.remaining, 55); assert.equal(r.label, 'R 55s*')
  const [ready] = EC.estimateEnemies({ players: [me, zed], me, gameTime: 800, ...TABLES, casts: { 'zed|R': 600 } })
  assert.equal(ready.abilities.find(a => a.slot === 'R').status, 'ready')
})

test('formatRows shows R + summoner spells with the unknown marker', () => {
  const rows = EC.estimateEnemies({ players: [me, zed], me, gameTime: 600, ...TABLES })
  assert.deepEqual(EC.formatRows(rows), ['Zed (MIDDLE) L11 · R ? (~85s) · Flash ? (~300s) · Ignite ? (~90s)'])
})

test('formatBarChips: unknown base, dead respawn, locked ult, estimated cast', () => {
  const rows = EC.estimateEnemies({ players: [me, zed], me, gameTime: 600, ...TABLES })
  assert.deepEqual(EC.formatBarChips(rows), [{
    champion: 'Zed', position: 'MIDDLE', isDead: false, respawnTimer: 0,
    text: 'R?~85s Fl?~300s Ig?~90s',
    title: 'Zed (MIDDLE) L11 · R ? (~85s) · Flash ? (~300s) · Ignite ? (~90s)',
  }])
  const [dead] = EC.formatBarChips(EC.estimateEnemies({ players: [me, { ...zed, isDead: true, respawnTimer: 19.2 }], me, gameTime: 600, ...TABLES }))
  assert.equal(dead.isDead, true); assert.equal(dead.respawnTimer, 20)
  const [est] = EC.formatBarChips(EC.estimateEnemies({ players: [me, zed], me, gameTime: 630, ...TABLES, casts: { 'zed|R': 600 } }))
  assert.equal(est.text, 'R55s* Fl?~300s Ig?~90s')
  const [locked] = EC.formatBarChips(EC.estimateEnemies({ players: [me, { ...zed, level: 4 }], me, gameTime: 120, ...TABLES }))
  assert.equal(locked.text, 'RLv6+ Fl?~300s Ig?~90s')
  assert.deepEqual(EC.formatBarChips([]), [])
  assert.deepEqual(EC.formatBarChips(EC.estimateEnemies({ players: [me, zed], me, gameTime: 600, championCooldowns: {}, summonerCooldowns: {} }))[0].text, 'R? Fl? Ig?')
})
