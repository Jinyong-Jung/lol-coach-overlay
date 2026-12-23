// Run: node --test tests/
const test = require('node:test')
const assert = require('node:assert/strict')
const W = require('../src/services/enemyWards')

const me = { summonerName: 'Me', team: 'ORDER', championName: 'Ahri', scores: { wardScore: 1 }, items: [] }
const mkEnemy = (over = {}) => ({
  summonerName: 'Foe', team: 'CHAOS', championName: 'Thresh',
  scores: { wardScore: 2 }, items: [], ...over,
})
const items = (...ids) => ids.map(id => ({ itemID: id, displayName: `item-${id}` }))
const obs = (prev, players, t) => W.detectSignals(prev, [me, ...players], 'ORDER', t)

test('first poll only sets a baseline; allies are ignored', () => {
  const { detections, next } = obs({}, [mkEnemy({ items: items(2055, 2055) })], 60)
  assert.deepEqual(detections, [])
  assert.equal(next.Foe.counts[2055], 2)
  const ally = { summonerName: 'Ally', team: 'ORDER', championName: 'Jinx', scores: { wardScore: 9 }, items: items(2055) }
  assert.deepEqual(obs({ Foe: next.Foe }, [mkEnemy({ items: items(2055) })], 65).detections.length, 1)
  assert.equal(obs({}, [ally], 60).detections.length, 0)
})

test('control ward count drop is a placement signal with no natural expiry', () => {
  const prev = { Foe: W.snapshotFor(mkEnemy({ items: items(2055, 2055) })) }
  const { detections } = obs(prev, [mkEnemy({ items: items(2055) })], 120)
  assert.equal(detections.length, 1)
  assert.equal(detections[0].kind, 'control')
  assert.equal(detections[0].source, 'item')
  assert.equal(detections[0].confidence, 'high')
  assert.equal(detections[0].expiryMin, null)
  assert.equal(detections[0].detectedAt, 120)
  assert.equal(detections[0].removal, 'unknown')
  assert.match(W.describeWard(detections[0], 130).expiryText, /자연 소멸 없음/)
})

test('trinket ward drop estimates stealth 90-120s and farsight as indefinite', () => {
  const prevS = { Foe: W.snapshotFor(mkEnemy({ items: items(3340) })) }
  const s = obs(prevS, [mkEnemy({ items: [] })], 300).detections
  assert.equal(s[0].kind, 'stealth')
  assert.equal(s[0].expiryMin, 90)
  assert.equal(s[0].expiryMax, 120)
  assert.equal(s[0].confidence, 'low', 'trinket drop may be a swap, not a placement')
  const prevF = { Foe: W.snapshotFor(mkEnemy({ items: items(3363) })) }
  const f = obs(prevF, [mkEnemy({ items: [] })], 300).detections
  assert.equal(f[0].kind, 'farsight')
  assert.equal(f[0].expiryMax, null)
  assert.match(W.describeWard(f[0], 400).expiryText, /무기한|감지 시 3초/)
})

test('item gains and Oracle Lens changes are not placements', () => {
  const prev = { Foe: W.snapshotFor(mkEnemy({ items: items(2055) })) }
  assert.deepEqual(obs(prev, [mkEnemy({ items: items(2055, 2055) })], 120).detections, [])
  const prevO = { Foe: W.snapshotFor(mkEnemy({ items: [] })) }
  assert.deepEqual(obs(prevO, [mkEnemy({ items: items(3364) })], 120).detections, [])
})

test('wardScore increase alone is an unconfirmed signal, not a placement claim', () => {
  const prev = { Foe: W.snapshotFor(mkEnemy({ scores: { wardScore: 2.1 } })) }
  const { detections } = obs(prev, [mkEnemy({ scores: { wardScore: 2.5 } })], 240)
  assert.equal(detections.length, 1)
  assert.equal(detections[0].kind, 'unknown')
  assert.equal(detections[0].source, 'wardScore')
  assert.equal(detections[0].expiryMax, null)
  const d = W.describeWard(detections[0], 250)
  assert.equal(d.timeLabel, '신호 감지')
  assert.match(d.expiryText, /종류 미확인/)
  assert.match(d.removalText, /미확인/)
  // Small fractional accrual and drops make no signal.
  assert.deepEqual(obs(prev, [mkEnemy({ scores: { wardScore: 2.2 } })], 240).detections, [])
  assert.deepEqual(obs(prev, [mkEnemy({ scores: { wardScore: 2.0 } })], 240).detections, [])
  assert.deepEqual(obs(prev, [mkEnemy({ scores: { wardScore: null } })], 240).detections, [])
})

test('wardScore increase merges into a same-tick item detection instead of duplicating', () => {
  const prev = { Foe: W.snapshotFor(mkEnemy({ items: items(2055), scores: { wardScore: 1 } })) }
  const { detections } = obs(prev, [mkEnemy({ items: [], scores: { wardScore: 1.6 } })], 180)
  assert.equal(detections.length, 1)
  assert.equal(detections[0].source, 'both')
  assert.equal(detections[0].kind, 'control')
})

test('wardScore-only records are debounced per player', () => {
  const prev = { Foe: W.snapshotFor(mkEnemy({ scores: { wardScore: 1 } })) }
  const first = obs(prev, [mkEnemy({ scores: { wardScore: 1.5 } })], 200)
  assert.equal(first.detections.length, 1)
  const second = obs(first.next, [mkEnemy({ scores: { wardScore: 2.0 } })], 210)
  assert.deepEqual(second.detections, [], '10s later: debounced')
  const third = obs(second.next, [mkEnemy({ scores: { wardScore: 2.5 } })], 235)
  assert.equal(third.detections.length, 1, '35s after the first: allowed again')
})

test('only stealth wards expire, after their 90-120s window', () => {
  const stealth = { kind: 'stealth', detectedAt: 100, expiryMin: 90, expiryMax: 120 }
  const control = { kind: 'control', detectedAt: 100, expiryMin: null, expiryMax: null }
  assert.equal(W.isExpired(stealth, 220), false)
  assert.equal(W.isExpired(stealth, 221), true)
  assert.equal(W.isExpired(control, 9999), false)
  assert.deepEqual(W.activeWards([stealth, control], 300), [control])
})

test('chip shows the stealth window, then a plain unconfirmed count, then hides', () => {
  const stealth = { kind: 'stealth', detectedAt: 100, expiryMin: 90, expiryMax: 120, playerName: 'Foe', championName: 'Thresh' }
  const c = W.formatChip([stealth], 150)
  assert.match(c.text, /적와드 40s~1:10 후 소멸 가능/)
  assert.equal(W.formatChip([stealth], 185).urgent, true, 'within 30s of earliest expiry')
  assert.match(W.formatChip([stealth], 200).text, /소멸 가능 구간/)
  assert.equal(W.formatChip([stealth], 221), null, 'expired: hidden')
  const unknown = { kind: 'unknown', detectedAt: 100, expiryMin: null, expiryMax: null }
  assert.equal(W.formatChip([unknown], 150).text, '👁 적와드 1개 미확인')
  assert.equal(W.formatChip([], 150), null)
  assert.equal(W.formatChip(undefined, 150), null)
})

test('cap keeps only the newest records', () => {
  const wards = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, detectedAt: i * 10 }))
  assert.deepEqual(W.capWards(wards).map(w => w.id), [3, 4, 5, 6, 7])
})
