const { test } = require('node:test')
const assert = require('node:assert/strict')
const UILang = require('../src/services/uiLang')

test('ko covers every EN key and adds no extras', () => {
  assert.deepEqual(UILang.missingKeys('ko'), [])
  assert.deepEqual(UILang.extraKeys('ko'), [])
})

test('ko placeholders are a subset of EN placeholders per key', () => {
  for (const key of Object.keys(UILang.STRINGS.en)) {
    const ko = UILang.placeholders(UILang.STRINGS.ko[key])
    const en = UILang.placeholders(UILang.STRINGS.en[key])
    for (const p of ko) assert.ok(en.includes(p), `${key}: ko uses {${p}} but en does not`)
  }
})

test('resolve: only ko is translated, everything else falls back to en', () => {
  assert.equal(UILang.resolve('ko'), 'ko')
  assert.equal(UILang.resolve('es'), 'en')
  assert.equal(UILang.resolve('fr'), 'en')
  assert.equal(UILang.resolve('en'), 'en')
  assert.equal(UILang.resolve(undefined), 'en')
})

test('t returns Korean for ko, English for untranslated languages, key for unknown', () => {
  assert.equal(UILang.t('ko', 'common.settings'), '설정')
  assert.equal(UILang.t('es', 'common.settings'), 'Settings')
  assert.equal(UILang.t('ko', 'no.such.key'), 'no.such.key')
  assert.equal(UILang.t('ko', 'common.on'), '켜짐')
})

test('t interpolates params and leaves missing params as-is', () => {
  assert.equal(UILang.t('ko', 'bar.csVsTarget', { delta: '+12' }), '목표 페이스 대비 CS: +12')
  assert.equal(UILang.t('en', 'bar.csVsTarget', { delta: '+12' }), 'CS vs Target Pace: +12')
  assert.match(UILang.t('en', 'bar.csVsTarget'), /\{delta\}/)
})

test('has reports per-language presence', () => {
  assert.equal(UILang.has('common.settings', 'ko'), true)
  assert.equal(UILang.has('no.such.key', 'ko'), false)
})
