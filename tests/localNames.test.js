// Run: node --test tests/
const test = require('node:test')
const assert = require('node:assert/strict')
const N = require('../src/services/localNames')

const en = { data: { Yasuo: { name: 'Yasuo' }, AurelionSol: { name: 'Aurelion Sol' }, Vi: { name: 'Vi' } } }
const ko = { data: { Yasuo: { name: '야스오' }, AurelionSol: { name: '아우렐리온 솔' }, Vi: { name: '바이' } } }
const item = (name, ok = true) => ({ name, gold: { purchasable: ok }, maps: { 11: ok } })
const enI = { data: { 3157: item("Zhonya's Hourglass"), 3089: item("Rabadon's Deathcap"), 9999: item('Old Thing', false) } }
const koI = { data: { 3157: item('존야의 모래시계'), 3089: item('라바돈의 죽음모자'), 9999: item('옛 물건', false) } }

test('maps English names to local names by Data Dragon key, skipping items you cannot buy on the Rift', () => {
  const m = N.buildNameMaps(en, ko, enI, koI)
  assert.equal(m.champs.Yasuo, '야스오')
  assert.equal(m.champs['Aurelion Sol'], '아우렐리온 솔')
  assert.equal(m.items["Zhonya's Hourglass"], '존야의 모래시계')
  assert.equal(m.items['Old Thing'], undefined)
})

const enS = { data: {
  SummonerFlash: { name: 'Flash' }, SummonerFlash_Jade: { name: 'Flash' },
  SummonerHaste: { name: 'Ghost' }, SummonerHeal: { name: 'Heal' },
  SummonerSnowball: { name: 'Mark' }, SummonerSmite: { name: 'Smite' },
} }
const koS = { data: {
  SummonerFlash: { name: '점멸' }, SummonerFlash_Jade: { name: '점멸' },
  SummonerHaste: { name: '유체화' }, SummonerHeal: { name: '회복' },
  SummonerSnowball: { name: '표식' }, SummonerSmite: { name: '강타' },
} }

test('buildNameMaps pairs summoner spells by Data Dragon key, duplicates collapse', () => {
  const m = N.buildNameMaps(en, ko, enI, koI, enS, koS)
  assert.equal(m.spells.Flash, '점멸')
  assert.equal(m.spells.Ghost, '유체화')
  assert.equal(m.spells.Heal, '회복')
  assert.equal(m.spells.Mark, '표식')
  assert.equal(m.spells.Smite, '강타')
  assert.deepEqual(N.buildNameMaps(en, ko, enI, koI).spells, {})
})

test('localName maps known champions and leaves English / #id placeholders alone', () => {
  const m = N.buildNameMaps(en, ko, enI, koI)
  assert.equal(N.localName(m.champs, 'Yasuo'), '야스오')
  assert.equal(N.localName(m.champs, 'Teemo'), 'Teemo')
  assert.equal(N.localName(m.champs, '#240'), '#240')
  assert.equal(N.localName(null, 'Yasuo'), 'Yasuo')
  assert.equal(N.localName(m.champs, null), null)
})

test('summonerSpellName prefers the Data Dragon map, then the official Korean table for ko', () => {
  assert.equal(N.summonerSpellName('Flash', { Flash: '점멸' }, 'ko'), '점멸')
  assert.equal(N.summonerSpellName('Exhaust', {}, 'ko'), '탈진')
  assert.equal(N.summonerSpellName('Ghost', {}, 'ko'), '유체화')
  assert.equal(N.summonerSpellName('Smite', {}, 'ko'), '강타')
  assert.equal(N.summonerSpellName('Heal', {}, 'ko'), '회복')
  assert.equal(N.summonerSpellName('Mark', {}, 'ko'), '표식')
  assert.equal(N.summonerSpellName('Flash', {}, 'en'), 'Flash')
  assert.equal(N.summonerSpellName('Flash', {}, 'es'), 'Flash')
  assert.equal(N.summonerSpellName('Unknown', {}, 'ko'), 'Unknown')
})

test('SPELL_NAMES_KO covers every spell id shown in champ select', () => {
  assert.deepEqual(Object.keys(N.SPELL_NAMES_KO).sort(),
    ['Barrier', 'Cleanse', 'Clarity', 'Exhaust', 'Flash', 'Ghost', 'Heal', 'Ignite', 'Mark', 'Smite', 'Teleport'].sort())
})

test('glossary lists only names the prompt mentions, as whole words', () => {
  const m = N.buildNameMaps(en, ko, enI, koI)
  const g = N.glossaryFor("Enemy: Yasuo(MIDDLE). My items: Zhonya's Hourglass. Vision is low.", m)
  assert.deepEqual(g.sort(), ["Yasuo = 야스오", "Zhonya's Hourglass = 존야의 모래시계"].sort())
  assert.ok(!g.some(x => x.startsWith('Vi ')), '"Vi" inside "Vision" is not the champion Vi')
  assert.deepEqual(N.glossaryFor('', m), [])
})
