const $ = (id) => document.getElementById(id)
let lastDashboardData = null
let uiLang = 'en'
const uiT = (k, p) => window.UILang?.t(uiLang, k, p) ?? k
function applyUiLang() { if (window.UILang) window.UILang.applyStatic(document, uiLang) }
window.dashboard.getUiLang?.().then(l => { if (l) { uiLang = l; applyUiLang() } }).catch(() => {})
window.dashboard.onUiLang?.(l => { uiLang = l; applyUiLang(); if (lastDashboardData) renderDashboard(lastDashboardData) })
window.dashboard.onData(renderDashboard)


document.getElementById('btn-close').addEventListener('click', () => window.dashboard.close())

function fmtClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds ?? 0))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function escapeHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function renderDashboard(data) {
  lastDashboardData = data
  const waitingEl = $('waiting-msg')
  const contentEl = $('content')

  if (!data?.running) {
    waitingEl.classList.remove('hidden')
    contentEl.classList.add('hidden')
    return
  }
  waitingEl.classList.add('hidden')
  contentEl.classList.remove('hidden')

  $('jg-text').textContent = data.jgLine || uiT('dashboard.detecting')
  $('jg-text').style.color = data.jgColor || ''

  $('cs-text').textContent = data.csText || '—'
  $('cs-text').style.color = data.csColor || ''
  $('wave-text').textContent = data.waveTrend || ''
  const goldParts = []
  if (data.goldText) goldParts.push(data.goldText)
  if (data.pocketGold >= 1000) goldParts.push(`💰${Math.floor(data.pocketGold / 100) * 100}g`)
  if (data.objCountdown) goldParts.push(data.objCountdown)
  if (data.allyDrakes != null || data.enemyDrakes != null) {
    goldParts.push(`🐉 ${data.allyDrakes ?? 0}·${data.enemyDrakes ?? 0}`)
  }
  if (data.dmgSplit) goldParts.push(`🛡 ${data.dmgSplit}`)
  if (data.enemyTpCount > 0) goldParts.push(`TP:${data.enemyTpCount}`)
  $('gold-text').textContent = goldParts.join('  ·  ')
  $('gold-text').style.color = data.goldColor || ''

  const drillCard = $('drill-card')
  if (drillCard && data.activeDrill?.title) {
    $('drill-text').textContent = uiT('dashboard.drill', { title: data.activeDrill.title })
    drillCard.classList.remove('hidden')
  } else if (drillCard) {
    drillCard.classList.add('hidden')
  }

  const cdList = $('enemy-cd-list')
  if (cdList) {
    const lines = data.enemyCooldowns ?? []
    cdList.innerHTML = lines.map(l => `<div class="enemy-cd-row">${escapeHtml(l)}</div>`).join('')
    $('enemy-cd-card')?.classList.toggle('hidden', !lines.length)
  }

  $('focus-text').textContent = data.focusText || ''
  $('focus-text').style.color = data.focusColor || ''

  const allinCard = $('allin-card')
  if (data.allIn) {
    $('allin-text').textContent = '⚔ ' + data.allIn
    allinCard.classList.remove('hidden')
  } else {
    allinCard.classList.add('hidden')
  }


  // Risk score: heuristic only. Reasons say what drove it; "positions not
  // reported" is shown as-is when the API gives no enemy coordinates.
  const riskCard = $('risk-card')
  if (riskCard && data.risk) {
    const g = $('risk-grade')
    g.textContent = data.risk.dead ? uiT('bar.riskDead') : `${uiT({ SAFE: 'bar.riskSafe', CAREFUL: 'bar.riskCareful', DANGER: 'bar.riskDanger' }[String(data.risk.grade).toUpperCase()] || 'bar.riskSafe')} ${data.risk.score}`
    g.className = `risk-${data.risk.grade.toLowerCase()}`
    $('risk-reasons').textContent = (data.risk.reasons || []).join(' · ')
    riskCard.classList.remove('hidden')
  } else if (riskCard) {
    riskCard.classList.add('hidden')
  }

  // Spacing: live positions only. Stale entries are labelled last-seen, never
  // presented as current; unknown entries are omitted rather than guessed.
  const distCard = $('distance-card')
  const threats = Array.isArray(data.distances) ? data.distances : []
  const inRange = threats.filter((t) => t.inRange === true)
  const live = threats.filter((t) => t.distance != null && t.threat !== 'dead')
    .sort((a, b) => a.distance - b.distance)
  const stale = threats.filter((t) => t.stale)
  if (distCard) {
    if (inRange.length) {
      $('distance-text').textContent = inRange.map((t) => uiT('dashboard.distanceInRange', { champ: t.champion, dist: t.distance, safe: t.safeDistance })).join(' · ')
      distCard.classList.remove('hidden')
    } else if (live.length) {
      $('distance-text').textContent = uiT('dashboard.distanceNearest', { champ: live[0].champion, dist: live[0].distance, stale: stale.length ? uiT('dashboard.distanceStalePart', { list: stale.map((t) => uiT('dashboard.distanceStaleEntry', { champ: t.champion, age: t.ageSec })).join(', ') }) : '' })
      distCard.classList.remove('hidden')
    } else if (stale.length) {
      $('distance-text').textContent = uiT('dashboard.distanceLastSeen', { list: stale.map((t) => uiT('dashboard.distanceStaleEntry', { champ: t.champion, age: t.ageSec })).join(', ') })
      distCard.classList.remove('hidden')
    } else {
      distCard.classList.add('hidden')
    }
  }

  // Jungle location is always an ESTIMATE (schedule + last-seen heuristics).
  const jungleCard = $('jungle-card')
  if (jungleCard && data.jungle?.estimate) {
    const j = data.jungle
    const zones = (j.zones || []).map((z) => uiT('dashboard.jungleZone', { label: z.label, basis: z.basis })).join(', ') || uiT('dashboard.jungleNoZone')
    const due = (j.camps || []).filter((c) => c.dueSoon).map((c) => c.label)
    $('jungle-text').textContent = uiT('dashboard.jungleEstimate', { label: j.label, zones, due: due.length ? uiT('dashboard.jungleCampsDue', { list: due.join(', ') }) : '' })
    jungleCard.classList.remove('hidden')
  } else if (jungleCard) {
    jungleCard.classList.add('hidden')
  }

  const wardCard = $('ward-card')
  const wards = data.enemyWards ?? []
  if (wardCard && wards.length) {
    $('ward-list').innerHTML = wards.slice(-3).reverse().map(w => {
      const d = window.EnemyWards?.describeWard(w, data.gameTime) ?? { kindLabel: '', timeLabel: '', timeText: '', expiryText: '', removalText: '', locationText: '' }
      const who = w.championName ? `${escapeHtml(w.championName)} (${escapeHtml(w.playerName)})` : escapeHtml(w.playerName)
      return `<div class="ward-row"><span class="ward-time">${d.timeText}</span> <span class="ward-kind">${escapeHtml(d.kindLabel)}</span> ${who} — ${escapeHtml(d.timeLabel)} · ${escapeHtml(d.expiryText)} · ${escapeHtml(d.removalText)} · ${escapeHtml(d.locationText)}</div>`
    }).join('')
    wardCard.classList.remove('hidden')
  } else if (wardCard) {
    wardCard.classList.add('hidden')
  }

  const feedList = $('feed-list')
  const alerts = data.alerts ?? []
  feedList.innerHTML = alerts.map(a => `
    <div class="feed-row pri-${a.pri || 'normal'}">
      <span class="feed-time">${fmtClock(a.time)}</span>
      <span class="feed-msg">${escapeHtml(a.msg)}</span>
    </div>`).join('')
}
