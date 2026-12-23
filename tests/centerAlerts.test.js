const { test } = require('node:test')
const assert = require('node:assert/strict')
const UILang = require('../src/services/uiLang')

test('center alert keys render in Korean and keep English fallback', () => {
  const cases = [
    ['alert.tl.dragonUp', undefined, '🐉 드래곤 등장 (5:00)'],
    ['alert.tl.baronUp', { clock: '20:00' }, '🟣 내셔 남작 등장 (20:00)'],
    ['alert.respawn.dragonIn', { secs: 15 }, '🐉 드래곤 15초 뒤 스폰'],
    ['alert.respawn.baronIn', { secs: 50 }, '🟣 내셔 남작 50초 뒤 리스폰'],
    ['alert.jg.missing', { champ: '야스오' }, '⚠ 야스오 위치 불명'],
    ['alert.intel.myLevel', { level: 6, note: '궁극기 해금' }, '📘 6레벨: 궁극기 해금'],
    ['alert.intel.enemyLevel', { champ: '제드', level: 11, note: '갱크 주의' }, '⚠ 적 제드 11레벨: 갱크 주의'],
    ['alert.item.completed', { champ: '제드', item: '무한의 대검' }, '⚔ 적 제드 무한의 대검 완성'],
    ['alert.early.behindPace', { n: 12 }, '페이스보다 CS 12개 부족'],
    ['alert.event.dragonAlly', { next: '10:00' }, '🐉 아군 드래곤. 다음 10:00'],
  ]
  for (const [key, params, expected] of cases) {
    assert.equal(UILang.t('ko', key, params), expected, key)
    assert.notEqual(UILang.t('ko', key, params), UILang.t('en', key, params), `${key} should differ in ko`)
  }
})

test('every alert.* key exists in both EN and KO', () => {
  const enKeys = Object.keys(UILang.STRINGS.en).filter(k => k.startsWith('alert.'))
  assert.ok(enKeys.length > 50, `expected many alert keys, got ${enKeys.length}`)
  for (const k of enKeys) assert.ok(UILang.STRINGS.ko[k], `ko missing ${k}`)
})
