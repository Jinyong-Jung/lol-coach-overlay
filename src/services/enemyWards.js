/**
 * Enemy ward estimates from the Live Client Data API only (Riot third-party policy:
 * no memory reads, no game interaction, no hidden-information inference).
 *
 * The API exposes no ward-placement / ward-removal events and no ward position,
 * lifetime or expiry fields (see /liveclientdata/eventdata). The only ward-adjacent
 * signals on allPlayers are:
 *   - scores.wardScore (vision score): fractional, accrues ~1 point per minute of
 *     ward lifetime *provided* (credited when a ward ends) and *denied* (an enemy
 *     ward swept), plus ~0.33 per champion revealed by vision abilities. An
 *     increase therefore does NOT prove a placement at that moment.
 *   - items: Control Ward (2055) is a consumable whose inventory count drops when
 *     placed. Trinket wards (3340 Stealth, 3363 Farsight) appear as a single item
 *     entry with no charge field, so a count drop may be a placement or a trinket
 *     swap. Oracle Lens (3364) is a sweeper, never placed.
 *
 * Durations (LoL wiki, current patch rules):
 *   - Stealth Ward 3340: lasts 90-120s, based on average champion level.
 *   - Farsight Alteration 3363: lasts indefinitely until destroyed, or 3s after
 *     detecting an enemy champion.
 *   - Control Ward 2055: no natural expiry; stays until destroyed (health regens).
 *   - Direct removal by our sweeps is never visible in the API -> always 'unknown'.
 *
 * Pure logic only (no Electron, no DOM): renderer uses window.EnemyWards, tests
 * require() it directly.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory()
  else root.EnemyWards = factory()
})(typeof self !== 'undefined' ? self : this, function () {
  const WARD_ITEMS = {
    3340: { kind: 'stealth', label: 'Stealth Ward', expiryMin: 90, expiryMax: 120 },
    3363: { kind: 'farsight', label: 'Farsight Alteration', expiryMin: null, expiryMax: null },
    2055: { kind: 'control', label: 'Control Ward', expiryMin: null, expiryMax: null },
  }
  const KIND_LABEL = { stealth: '스텔스 와드', farsight: '파사이트 와드', control: '컨트롤 와드', unknown: '와드 종류 미확인' }
  const WARD_SCORE_THRESHOLD = 0.25   // below this, fractional accrual noise / rounding
  const UNKNOWN_DEBOUNCE_S = 30       // at most one wardScore-only record per player per 30s
  const MAX_WARDS = 5

  const fmtClock = (s) => {
    const v = Math.max(0, Math.floor(Number(s) || 0))
    return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`
  }
  const fmtCd = (s) => {
    const v = Math.max(0, Math.floor(Number(s) || 0))
    return v >= 60 ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` : `${v}s`
  }
  const countItems = (items, id) => (items ?? []).filter(i => i?.itemID === id).length
  const isFiniteNum = (v) => typeof v === 'number' && Number.isFinite(v)

  // Snapshot kept per enemy between polls: previous wardScore, ward-item counts,
  // and when the last wardScore-only record was made (debounce).
  function snapshotFor(p) {
    return {
      wardScore: isFiniteNum(p?.scores?.wardScore) ? p.scores.wardScore : null,
      counts: {
        2055: countItems(p?.items, 2055),
        3340: countItems(p?.items, 3340),
        3363: countItems(p?.items, 3363),
      },
      lastUnknownAt: -Infinity,
    }
  }

  // Compare one poll against the previous snapshot. Returns { detections, next }
  // where next is a fresh per-player snapshot map for the next poll.
  // First sight of a player only sets the baseline (no detections).
  function detectSignals(prevByName, players, myTeam, gameTime) {
    const next = {}
    const detections = []
    if (!myTeam || !Array.isArray(players)) return { detections, next }
    for (const p of players) {
      if (!p?.summonerName || p.team === myTeam) continue
      const cur = snapshotFor(p)
      const prev = prevByName?.[p.summonerName]
      if (!prev) { next[p.summonerName] = cur; continue }
      cur.lastUnknownAt = isFiniteNum(prev.lastUnknownAt) ? prev.lastUnknownAt : -Infinity

      const mine = []
      for (const id of [2055, 3340, 3363]) {
        if (cur.counts[id] < prev.counts[id]) {
          const def = WARD_ITEMS[id]
          mine.push({
            playerName: p.summonerName,
            championName: p.championName || '',
            kind: def.kind, itemId: id, label: def.label,
            detectedAt: gameTime, source: 'item',
            confidence: id === 2055 ? 'high' : 'low', // trinket drop may be a swap
            expiryMin: def.expiryMin, expiryMax: def.expiryMax,
            removal: 'unknown', location: 'unknown',
          })
        }
      }

      if (isFiniteNum(prev.wardScore) && isFiniteNum(cur.wardScore)) {
        const delta = cur.wardScore - prev.wardScore
        if (delta >= WARD_SCORE_THRESHOLD) {
          if (mine.length) {
            mine[0].source = 'both'
            mine[0].wardScoreDelta = Math.round(delta * 100) / 100
          } else if (gameTime - cur.lastUnknownAt >= UNKNOWN_DEBOUNCE_S) {
            cur.lastUnknownAt = gameTime
            mine.push({
              playerName: p.summonerName,
              championName: p.championName || '',
              kind: 'unknown', itemId: null, label: null,
              detectedAt: gameTime, source: 'wardScore',
              confidence: 'low',
              wardScoreDelta: Math.round(delta * 100) / 100,
              expiryMin: null, expiryMax: null,
              removal: 'unknown', location: 'unknown',
            })
          }
        }
      }
      detections.push(...mine)
      next[p.summonerName] = cur
    }
    return { detections, next }
  }

  // Only a stealth ward has a natural-expiry window; other kinds stay until the
  // list is capped or the game ends. Direct (swept) removal is never observed.
  const isExpired = (ward, gameTime) =>
    isFiniteNum(ward?.expiryMax) && gameTime > ward.detectedAt + ward.expiryMax
  const activeWards = (wards, gameTime) =>
    (wards ?? []).filter(w => w && !isExpired(w, gameTime))
  const capWards = (wards, max = MAX_WARDS) => (wards ?? []).slice(-max)

  function describeWard(ward, gameTime) {
    const kindLabel = KIND_LABEL[ward.kind] || KIND_LABEL.unknown
    let expiryText
    if (ward.kind === 'stealth' && isFiniteNum(ward.expiryMin)) {
      const toMin = ward.detectedAt + ward.expiryMin - gameTime
      const toMax = ward.detectedAt + ward.expiryMax - gameTime
      if (toMin > 0) expiryText = `소멸 가능 ${fmtCd(toMin)}~${fmtCd(toMax)} 후 (추정)`
      else if (toMax > 0) expiryText = '소멸 가능 구간 (직접 제거 여부 미확인)'
      else expiryText = '소멸 가능 구간 지남 (직접 제거 여부 미확인)'
    } else if (ward.kind === 'farsight') {
      expiryText = '자연 소멸 없음 · 적 챔피언 감지 시 3초 후 소멸 가능'
    } else if (ward.kind === 'control') {
      expiryText = '자연 소멸 없음 · 제거 전까지 유지'
    } else {
      expiryText = '종류 미확인 · 스텔스 기준이면 감지 후 90~120s, 컨트롤/파사이트면 무기한 가능'
    }
    return {
      kindLabel,
      // A wardScore-only signal is not proof of a placement at that moment.
      timeLabel: ward.kind === 'unknown' ? '신호 감지' : '설치 추정',
      timeText: fmtClock(ward.detectedAt),
      expiryText,
      removalText: '직접 제거(스윕) 시각: 미확인',
      locationText: '위치: 미확인',
    }
  }

  // Single compact chip for the in-game bar; null when nothing is worth showing.
  function formatChip(wards, gameTime) {
    const active = activeWards(wards, gameTime)
    if (!active.length) return null
    const stealth = active
      .filter(w => w.kind === 'stealth' && isFiniteNum(w.expiryMin))
      .sort((a, b) => a.detectedAt - b.detectedAt)[0]
    if (stealth) {
      const toMin = stealth.detectedAt + stealth.expiryMin - gameTime
      const toMax = stealth.detectedAt + stealth.expiryMax - gameTime
      return {
        text: toMin > 0
          ? `👁 적와드 ${fmtCd(toMin)}~${fmtCd(toMax)} 후 소멸 가능`
          : '👁 적 스텔스 와드 소멸 가능 구간',
        title: active.map(w => `${fmtClock(w.detectedAt)} ${KIND_LABEL[w.kind] || ''} · ${describeWard(w, gameTime).expiryText}`).join('\n'),
        urgent: toMin <= 30,
      }
    }
    return {
      text: `👁 적와드 ${active.length}개 미확인`,
      title: active.map(w => `${fmtClock(w.detectedAt)} ${KIND_LABEL[w.kind] || ''} · ${describeWard(w, gameTime).expiryText}`).join('\n'),
      urgent: false,
    }
  }

  return { WARD_ITEMS, KIND_LABEL, WARD_SCORE_THRESHOLD, UNKNOWN_DEBOUNCE_S, MAX_WARDS,
    fmtClock, fmtCd, snapshotFor, detectSignals, isExpired, activeWards, capWards, describeWard, formatChip }
})
