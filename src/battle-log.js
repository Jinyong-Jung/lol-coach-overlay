let activeTab = 'matches'
let uiLang = 'en'
const uiT = (k, p) => window.UILang?.t(uiLang, k, p) ?? k
function applyUiLang() { if (window.UILang) window.UILang.applyStatic(document, uiLang) }
window.battleLog.getUiLang?.().then(l => { if (l) { uiLang = l; applyUiLang() } }).catch(() => {})
window.battleLog.onUiLang?.(l => { uiLang = l; applyUiLang(); renderMatches(latestPayload.battleLog, latestPayload.history); renderTrends(latestPayload.trends) })

let latestPayload = { battleLog: [], history: [], trends: null, champRecs: null, hasAiKey: false, trendsFingerprint: '', skippedCount: 0 }
let recsLoading = false
let recsError = null
let skipError = null               // { idx, msg }: a failed Skip, shown inside that pick's card
const swappingSlots = new Map()   // slot index -> champion name being swapped out

const UNDO_MS = 8000
const pendingDeletes = new Map()   // entry date -> { timer, deadline, remaining, label }; the row is hidden until the timer commits
let undoPaused = false
let focusAfterDelete = null        // date of the row below the last deleted one, for focus when the bar goes away
let lastDeleted = null
let matchCount = 0
let barMode = null                 // null | 'undo' | 'confirm-clear'

function closeWindow() {
  flushPendingDeletes()
  window.battleLog.close()
}
document.getElementById('btn-close').addEventListener('click', closeWindow)
window.addEventListener('beforeunload', flushPendingDeletes)

// ── Bottom action bar: "Match deleted · Undo" and the Clear all confirmation share one slot.
const actionBar = document.getElementById('action-bar')
function hideBar() {
  barMode = null
  actionBar.classList.add('hidden')
  actionBar.innerHTML = ''
}
function showUndoBar() {
  const n = pendingDeletes.size
  if (!n) { hideBar(); return }
  barMode = 'undo'
  const only = n === 1 ? [...pendingDeletes.values()][0] : null
  // The rule drains with the last delete's remaining time; hovering the bar pauses it.
  const latest = Math.max(...[...pendingDeletes.values()].map(d => (undoPaused ? d.remaining : d.deadline - Date.now())))
  const left = Math.max(0, Math.min(UNDO_MS, latest))
  actionBar.innerHTML = `<span>${only ? escapeHtml(uiT('battlelog.deleted', { label: only.label })) : escapeHtml(uiT('battlelog.matchesDeleted', { n }))}</span>
    <button class="ui-btn" data-bar="undo">${uiT('battlelog.undo')}</button>
    <i class="undo-timer" aria-hidden="true" style="animation-duration:${UNDO_MS}ms; animation-delay:-${UNDO_MS - left}ms"></i>`
  actionBar.classList.toggle('paused', undoPaused)
  actionBar.classList.remove('hidden')
}
function startUndoTimer(date, ms) {
  const d = pendingDeletes.get(date)
  if (!d) return
  d.deadline = Date.now() + ms
  d.timer = setTimeout(() => {
    const hadFocus = actionBar.contains(document.activeElement)
    commitDelete(date)
    if (barMode === 'undo') showUndoBar()
    if (hadFocus) {
      if (barMode === 'undo') actionBar.querySelector('[data-bar="undo"]')?.focus()
      else focusRow(focusAfterDelete) || document.getElementById('log-list').focus()
    }
  }, ms)
}
function setUndoPaused(paused) {
  if (barMode !== 'undo' || paused === undoPaused) return
  undoPaused = paused
  for (const [date, d] of pendingDeletes) {
    if (paused) { clearTimeout(d.timer); d.remaining = Math.max(0, d.deadline - Date.now()) }
    else startUndoTimer(date, d.remaining)
  }
  actionBar.classList.toggle('paused', paused)
}
actionBar.addEventListener('mouseenter', () => setUndoPaused(true))
actionBar.addEventListener('mouseleave', () => setUndoPaused(false))
// Focus a row's expand button (or its delete button when it can't expand). Returns true if it found the row.
function focusRow(date) {
  if (!date) return false
  const del = document.querySelector(`#log-list .btn-delete[data-date="${CSS.escape(date)}"]`)
  if (!del) return false
  const t = del.closest('.entry-summary')?.querySelector('button.entry-toggle')
  ;(t || del).focus()
  return true
}
function showClearConfirm() {
  barMode = 'confirm-clear'
  actionBar.innerHTML = `<span><b>${escapeHtml(uiT('battlelog.deleteAllConfirm', { n: matchCount, word: matchCount === 1 ? 'match' : 'matches' }))}</b></span>
    <button class="ui-btn danger" data-bar="clear">${uiT('battlelog.deleteAll')}</button>
    <button class="ui-btn" data-bar="cancel">${uiT('common.cancel')}</button>`
  actionBar.classList.remove('hidden')
  actionBar.querySelector('[data-bar="cancel"]').focus()
}
actionBar.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-bar]')
  if (!b) return
  if (b.dataset.bar === 'undo') {
    for (const d of pendingDeletes.values()) clearTimeout(d.timer)
    pendingDeletes.clear()
    undoPaused = false
    hideBar()
    renderMatches(latestPayload.battleLog, latestPayload.history)
    focusRow(lastDeleted)
  } else if (b.dataset.bar === 'cancel') {
    hideBar()
    document.getElementById('btn-clear-all').focus()
  } else if (b.dataset.bar === 'clear') {
    for (const d of pendingDeletes.values()) clearTimeout(d.timer)
    pendingDeletes.clear()
    hideBar()
    await window.battleLog.clearAll()
  }
})

function commitDelete(date) {
  if (!pendingDeletes.has(date)) return
  clearTimeout(pendingDeletes.get(date).timer)
  pendingDeletes.delete(date)
  if (!pendingDeletes.size) undoPaused = false
  window.battleLog.deleteEntry(date)
}
function flushPendingDeletes() {
  for (const date of [...pendingDeletes.keys()]) commitDelete(date)
}
function deleteWithUndo(date, label = 'Match') {
  if (!date || pendingDeletes.has(date)) return
  const rows = [...document.querySelectorAll('#log-list .btn-delete')].map(b => b.dataset.date)
  const i = rows.indexOf(date)
  focusAfterDelete = rows[i + 1] || rows[i - 1] || null
  lastDeleted = date
  pendingDeletes.set(date, { timer: null, deadline: 0, remaining: UNDO_MS, label })
  if (undoPaused) pendingDeletes.get(date).remaining = UNDO_MS
  else startUndoTimer(date, UNDO_MS)
  renderMatches(latestPayload.battleLog, latestPayload.history)
  showUndoBar()
  actionBar.querySelector('[data-bar="undo"]')?.focus()
}

document.getElementById('btn-clear-all').addEventListener('click', () => {
  if (barMode === 'undo') flushPendingDeletes()
  showClearConfirm()
})

function requestTrendsFit() {
  if (activeTab !== 'trends') return
  requestAnimationFrame(() => {
    const header = document.getElementById('header')
    const board = document.querySelector('#trends-view .v-board')
    if (!board) return
    const h = (header?.offsetHeight || 42) + board.scrollHeight + 10
    window.battleLog.fitHeight?.(h)
  })
}
document.fonts?.ready?.then(() => requestTrendsFit())

function selectTab(tab, { focus = false } = {}) {
  activeTab = tab
  document.querySelectorAll('.tab-btn').forEach(b => {
    const on = b.dataset.tab === tab
    b.classList.toggle('active', on)
    b.setAttribute('aria-selected', String(on))
    b.tabIndex = on ? 0 : -1
    if (on && focus) b.focus()
  })
  document.getElementById('log-list').classList.toggle('hidden', activeTab !== 'matches')
  document.getElementById('trends-view').classList.toggle('hidden', activeTab !== 'trends')
  updateClearAll()
  if (barMode === 'confirm-clear' && activeTab !== 'matches') hideBar()
  if (activeTab === 'trends') requestTrendsFit()
}
document.getElementById('tab-bar').addEventListener('click', (e) => {
  const btn = e.target.closest('.tab-btn')
  if (btn) selectTab(btn.dataset.tab)
})
document.getElementById('tab-bar').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  selectTab(activeTab === 'matches' ? 'trends' : 'matches', { focus: true })
})
window.battleLog.onTab?.((tab) => selectTab(tab))

// Clear all only makes sense on the Matches list, and only when there is something to clear.
function updateClearAll() {
  document.getElementById('btn-clear-all').style.display = activeTab === 'matches' && matchCount > 0 ? '' : 'none'
}

// Keyboard: Esc backs out one step at a time: the Clear all confirmation, then the open row you're in,
// then the undo bar (the delete goes through), and only then closes the window. Ctrl+1 / Ctrl+2 switch tabs.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault()
    if (barMode === 'confirm-clear') { hideBar(); document.getElementById('btn-clear-all').focus(); return }
    const openRow = document.activeElement?.closest?.('.log-entry.expanded')
    if (openRow) {
      openRow.classList.remove('expanded')
      const t = openRow.querySelector('button.entry-toggle')
      t?.setAttribute('aria-expanded', 'false')
      t?.focus()
      return
    }
    if (barMode === 'undo') {
      const hadFocus = actionBar.contains(document.activeElement)
      flushPendingDeletes(); hideBar()
      if (hadFocus) focusRow(focusAfterDelete) || document.getElementById('log-list').focus()
      return
    }
    closeWindow()
    return
  }
  if (e.ctrlKey && !e.altKey && !e.shiftKey && (e.key === '1' || e.key === '2')) {
    e.preventDefault()
    selectTab(e.key === '1' ? 'matches' : 'trends', { focus: true })
  }
})

window.battleLog.onData((payload) => {
  const prev = latestPayload
  latestPayload = payload || { battleLog: [], history: [], trends: null }
  // An AI error belongs to the data it was about: new games or a key change make it stale.
  if (latestPayload.hasAiKey !== prev.hasAiKey || latestPayload.trendsFingerprint !== prev.trendsFingerprint) {
    recsError = null
    skipError = null
  }
  renderMatches(latestPayload.battleLog, latestPayload.history)
  renderTrends(latestPayload.trends)
})

// Event delegation: delete (with undo) and expand/collapse. The toggle is a real <button>, so Enter/Space work.
document.getElementById('log-list').addEventListener('click', (e) => {
  const delBtn = e.target.closest('.btn-delete')
  if (delBtn) {
    deleteWithUndo(delBtn.dataset.date, delBtn.dataset.label)
    return
  }
  const toggle = e.target.closest('.entry-toggle')
  if (!toggle) return
  const entry = toggle.closest('.log-entry')
  const open = entry.classList.toggle('expanded')
  toggle.setAttribute('aria-expanded', String(open))
})

function escapeHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function isGhostEntry(e) {
  return !e || (!e.champion && !(e.gameTime > 60))
}

function mergeEntries(battleLog = [], history = []) {
  const cleanBL = (battleLog || []).filter(e => !isGhostEntry(e))
  const cleanHist = (history || []).filter(e => !isGhostEntry(e))
  const usedBL = new Set()
  const matchedIdx = new Array(cleanHist.length).fill(-1)

  for (let hi = 0; hi < cleanHist.length; hi++) {
    const h = cleanHist[hi]
    if (!h.matchId) continue
    const idx = cleanBL.findIndex((b, bi) => !usedBL.has(bi) && b.matchId && b.matchId === h.matchId)
    if (idx !== -1) {
      usedBL.add(idx)
      matchedIdx[hi] = idx
    }
  }

  for (let hi = 0; hi < cleanHist.length; hi++) {
    if (matchedIdx[hi] !== -1) continue
    const h = cleanHist[hi]
    const hDate = new Date(h.date).getTime()
    if (isNaN(hDate)) continue
    const idx = cleanBL.findIndex((b, bi) => {
      if (usedBL.has(bi)) return false
      if (h.matchId && b.matchId && h.matchId !== b.matchId) return false
      if (h.champion && b.champion && h.champion !== b.champion) return false
      return Math.abs(new Date(b.date).getTime() - hDate) < 180000
    })
    if (idx !== -1) {
      usedBL.add(idx)
      matchedIdx[hi] = idx
    }
  }

  const merged = cleanHist.map((h, hi) => {
    const idx = matchedIdx[hi]
    if (idx !== -1) {
      const b = cleanBL[idx]
      return {
        ...h,
        ...b,
        result: b.result || h.result || null,
        analysis: b.analysis || h.analysis || null,
        deathLog: (Array.isArray(b.deathLog) && b.deathLog.length ? b.deathLog : h.deathLog) || [],
      }
    }
    return { ...h, deathLog: Array.isArray(h.deathLog) ? h.deathLog : [] }
  })

  for (let i = 0; i < cleanBL.length; i++) {
    if (!usedBL.has(i)) merged.push(cleanBL[i])
  }

  merged.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
  return merged
}

function renderMatches(battleLog = [], history = []) {
  const list = document.getElementById('log-list')
  const merged = mergeEntries(battleLog, history).filter(e => !pendingDeletes.has(e.date))
  matchCount = merged.length
  updateClearAll()

  if (!merged.length) {
    list.innerHTML = `<div id="empty-state">${uiT('battlelog.empty')}</div>`
    return
  }

  // Keep open rows open across re-renders (new data, undo).
  const open = new Set([...list.querySelectorAll('.log-entry.expanded .btn-delete')].map(b => b.dataset.date))
  // Group by day ("Today · 3 games · 2W 1L") so a session reads as one block.
  const groups = []
  for (const e of merged) {
    const key = dayKey(e.date)
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.items.push(e)
    else groups.push({ key, label: dayLabel(e.date), items: [e] })
  }
  // Leak marks only exist for games inside the Trends range: say where that range ends.
  const t = latestPayload.trends
  const reach = t?.windowSize ?? t?.sampleSize
  const cutAt = t?.gameLeaks && latestPayload.range !== 'all' && t.sampleSize && merged.length > reach ? reach : -1
  const cutHtml = `<div class="range-cut">${escapeHtml(uiT('battlelog.leakCut', { n: t?.sampleSize }))}</div>`
  let idx = 0
  list.innerHTML = groups.map(g => {
    const w = g.items.filter(e => e.result === 'Win').length
    const l = g.items.filter(e => e.result === 'Lose').length
    const n = g.items.length
    return `<div class="day-head" role="heading" aria-level="2"><b>${escapeHtml(g.label)}</b><span>${escapeHtml(uiT('battlelog.dayHead', { n, word: n === 1 ? 'game' : 'games', w, l }))}</span></div>`
      + g.items.map(e => (idx++ === cutAt ? cutHtml : '') + entryHTML(e, open.has(e.date))).join('')
  }).join('')
}

function dayKey(iso) {
  const d = new Date(iso)
  return isNaN(d) ? 'unknown' : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}
function dayLabel(iso) {
  const d = new Date(iso)
  if (isNaN(d)) return uiT('common.unknownDate')
  const today = new Date()
  const yest = new Date(today); yest.setDate(today.getDate() - 1)
  if (dayKey(d) === dayKey(today)) return uiT('common.today')
  if (dayKey(d) === dayKey(yest)) return uiT('common.yesterday')
  const opts = { weekday: 'short', month: 'short', day: 'numeric' }
  if (d.getFullYear() !== today.getFullYear()) opts.year = 'numeric'
  return d.toLocaleDateString(undefined, opts)
}
function fmtClock(iso) {
  const d = new Date(iso)
  return isNaN(d) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const EMPTY_MATCHES = 'No games saved yet. Play a game with Rift SensAI running and it shows up here when the game ends.'

function entryHTML(e, isOpen = false) {
  const result   = e.result === 'Win' ? 'win' : e.result === 'Lose' ? 'lose' : 'none'
  const badge    = e.result === 'Win' ? 'W'   : e.result === 'Lose' ? 'L'   : '?'
  const pos      = { TOP:'Top', JUNGLE:'JG', MIDDLE:'Mid', BOTTOM:'Bot', UTILITY:'Sup' }[e.position] ?? (e.isARAM ? 'ARAM' : '–')
  const kda      = `${e.kills ?? 0}/${e.deaths ?? 0}/${e.assists ?? 0}`
  const cspm     = e.cspm != null ? `${Number(e.cspm).toFixed(1)} cs/m`
                 : (e.cs != null && e.gameTime > 60 ? `${(e.cs / (e.gameTime / 60)).toFixed(1)} cs/m` : '')
  const dur      = fmtTime(e.gameTime ?? 0)
  const stats    = [cspm, dur].filter(Boolean).join(' · ')
  const date     = fmtDate(e.date)
  const dLog     = Array.isArray(e.deathLog) ? e.deathLog : []
  const hasAI    = !!e.analysis
  const hasResearch = !!e.matchupResearchUsed
  const expandable = hasAI || dLog.length > 0 || (e.earlyCspm && e.lateCspm) || !!latestPayload.trends?.gameLeaks?.[e.date] || hasResearch

  const analysisBlock = hasAI
    ? `<div class="entry-ai-text">${escapeHtml(e.analysis)}</div>`
    : ''

  const metaParts = []
  if (e.earlyCspm && e.lateCspm) metaParts.push(uiT('battlelog.csBeforeAfter', { early: e.earlyCspm, late: e.lateCspm }))
  if (e.avgGoldOnDeath != null)  metaParts.push(uiT('battlelog.unspentGoldDeath', { gold: e.avgGoldOnDeath }))
  if (hasResearch)               metaParts.push(uiT('battlelog.liveResearch'))
  const metaHtml = metaParts.length ? `<div class="entry-meta">${metaParts.join(' · ')}</div>` : ''

  const deathsHtml = dLog.length
    ? `<div class="entry-deaths">${uiT('battlelog.deathsLabel')}: ${dLog.map(d => {
        const g = typeof d.pocketGold === 'number' ? ` · ${uiT('battlelog.unspent', { gold: d.pocketGold })}` : ''
        const t = d.tag ? ` · ${escapeHtml(d.tag)}` : ''
        return `<span class="death-chip">${fmtTime(d.time ?? 0)} ${escapeHtml(uiT('battlelog.byKiller', { killer: d.killer || uiT('battlelog.unknownKiller') }))}${g}${t}</span>`
      }).join('')}</div>`
    : ''

  // Which of your top leaks this game repeated (amber ✕) or kept clean (teal ✓). Only games inside the Trends range have marks.
  const marks = [...(latestPayload.trends?.gameLeaks?.[e.date] ?? [])].sort((a, b) => a.rank - b.rank)
  const nAgain = marks.filter(m => m.again).length
  const nClean = marks.length - nAgain
  const leakCell = marks.length
    ? `<span class="entry-leaks"><span aria-hidden="true">${nAgain ? `<span class="again">✕ ${uiT('battlelog.leaksAgain', { n: nAgain })}</span>` : ''}${nAgain && nClean ? ' · ' : ''}${nClean ? `<span class="ok">✓ ${uiT('battlelog.clean', { n: nClean })}</span>` : ''}</span><span class="sr-only">${uiT('battlelog.leaksAgain', { n: nAgain })}, ${uiT('battlelog.clean', { n: nClean })}</span></span>`
    : '<span class="entry-leaks"></span>'
  const leaksBlock = marks.length
    ? `<div class="entry-leakmarks">${marks.map(m => `<span class="lk ${m.again ? 'again' : 'ok'}">${m.again ? '✕' : '✓'} ${escapeHtml(m.title)}</span>`).join('')}</div>`
    : ''

  const resultWord = e.result === 'Win' ? uiT('common.win') : e.result === 'Lose' ? uiT('common.loss') : uiT('common.noResult')
  const champName = escapeHtml(e.champion ?? uiT('battlelog.unknownChamp'))
  const panelId = `entry-${String(e.date || Math.random()).replace(/[^a-zA-Z0-9]/g, '')}`
  const cells = `
      <span class="result-badge ${result}"><span aria-hidden="true">${badge}</span><span class="sr-only">${resultWord}</span></span>
      <span class="entry-champ">${champName}</span>
      <span class="entry-pos">${escapeHtml(pos)}</span>
      <span class="entry-kda">${kda}</span>
      <span class="entry-stats">${stats}</span>
      ${leakCell}
      <span class="entry-date">${fmtClock(e.date)}</span>`
  const toggle = expandable
    ? `<button class="entry-toggle" aria-expanded="${isOpen}" aria-controls="${panelId}">${cells}<span class="entry-chevron" aria-hidden="true">▾</span></button>`
    : `<div class="entry-toggle static">${cells}<span class="entry-chevron"></span></div>`

  return `<div class="log-entry${expandable ? ' has-analysis' : ''}${isOpen ? ' expanded' : ''}">
    <div class="entry-summary">
      ${toggle}
      <button class="btn-delete" data-date="${escapeHtml(e.date)}" data-label="${escapeHtml(uiT('battlelog.gameLabel', { champ: e.champion ?? uiT('battlelog.unknownChamp'), date }))}" aria-label="${escapeHtml(uiT('battlelog.deleteAria', { champ: e.champion ?? uiT('battlelog.unknownChamp'), date }))}" title="${uiT('battlelog.deleteTitle')}"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5M7 7v4M9 7v4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    </div>
    ${expandable ? `<div class="entry-analysis" id="${panelId}">${leaksBlock}${analysisBlock}${metaHtml}${deathsHtml}</div>` : ''}
  </div>`
}

// Trends tab ("Box Score" design): the #1 leak as a headline, the rest ranked, then supporting data.
// Colour rule: amber = it happened again last game, teal = last game was clean of it.
const PORTRAIT_BASE = 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons'
const RANGES = [20, 50, 100, 'all']

function renderTrends(t) {
  const el = document.getElementById('trends-view')
  if (!el) return
  const range = latestPayload.range ?? 20
  const champIds = latestPayload.champIds ?? {}

  const rangeHtml = `<span class="v-range" role="group" aria-label="${uiT('battlelog.rangeGroup')}">
    ${RANGES.map(r => `<button data-range="${r}" class="${r === range ? 'on' : ''}" aria-pressed="${r === range}"${r === 'all' ? ` aria-label="${uiT('battlelog.rangeAllAria')}"` : ` aria-label="${uiT('battlelog.rangeLastAria', { r })}"`}>${r === 'all' ? uiT('battlelog.rangeAll') : r}</button>`).join('')}
  </span>`

  if (!t || !t.sampleSize) {
    // No range switch here: there is nothing to switch between yet.
    el.innerHTML = `<div class="v-board"><div class="v-head"><span class="v-rec">${uiT('battlelog.noMatchesYet')}</span></div>
      <p class="v-empty">${t?.aramSkipped ? escapeHtml(uiT('battlelog.leaksSrOnly', { n: t.aramSkipped, word: t.aramSkipped === 1 ? 'game is' : 'games are' })) : ''}</p></div>`
    requestTrendsFit()
    return
  }

  const covered = range === 'all' ? uiT('battlelog.coveredAll', { n: t.sampleSize }) : uiT('battlelog.coveredLast', { n: t.sampleSize })
  const wr = t.winRate != null ? `${t.winRate}%` : '—'
  const noResult = (t.undecided > 0 ? ` · ${uiT('battlelog.noResultPart', { n: t.undecided })}` : '')
    + (t.aramSkipped > 0 ? ` · ${uiT('battlelog.aramNotCounted', { n: t.aramSkipped })}` : '')
  const head = `<div class="v-head">
      <span class="v-rec"><b class="nar">${t.wins}–${t.losses}</b> <span class="nar">${wr}</span> <em>${covered}${noResult}</em></span>
      ${rangeHtml}
    </div>`

  // ── Top 5 leaks as cards. Amber = it happened again last game. Teal = you did it right last game.
  // Cards stay in rank order; the leak you're drilling is the wide one, wherever it ranks.
  const leaks = t.topLeaks ?? []
  const drill = t.activeDrill
  const drillKey = drill?.leakKey || drill?.id
  const drillIdx = drillKey ? leaks.findIndex(l => l.key === drillKey) : -1
  const order = leaks.map((_, i) => i)
  const cols = leaks.map((_, i) => (i === drillIdx && leaks.length > 1 ? 'minmax(0, 2fr)' : 'minmax(0, 1fr)')).join(' ') || 'minmax(0, 1fr)'
  // "Last game" only when the deciding game really is the newest one; otherwise name that game.
  const shortDay = (iso) => { const d = new Date(iso || ''); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).replace(' ', '\u00a0') }
  const lastWhen = (l) => {
    if (l.lastIsNewest !== false) return l.scope === 'session' ? 'last session' : 'last game'
    const g = l.lastGame || {}
    return ['on', [g.champion, shortDay(g.date)].filter(Boolean).join(', ')].join(' ').trim()
  }
  const MIN_GAMES = 3
  const unit = (l) => (l.unit ? `<span class="c-unit">${escapeHtml(l.unit)}</span>` : '')
  const cards = leaks.length ? `<div class="v-cards" style="grid-template-columns: ${cols}">
      ${order.map((i) => {
        const l = leaks[i]
        const state = l.repeated === false ? 'ok' : l.repeated === true ? 'again' : 'na'
        const word = state === 'ok' ? `Clean ${lastWhen(l)}` : state === 'again' ? `Again ${lastWhen(l)}` : 'Not measured yet'
        const mark = state === 'ok' ? '✓ ' : state === 'again' ? '✕ ' : ''
        const sr = l.text ? `<span class="sr-only">${escapeHtml(l.text)}</span>` : ''
        if (i === drillIdx) {
          const why = state === 'ok' ? `You kept it clean ${lastWhen(l)}. Make it stick.`
            : state === 'again' ? `It happened again ${lastWhen(l)}. This is the one to fix.`
            : 'Your one focus this game.'
          return `<div class="v-card ${state} drill">
          <div class="c-top"><span class="c-rank nar">${i + 1}</span><span class="c-state">${mark}${word}</span></div>
          <div class="c-drillrow">
            <div class="c-stat nar">${escapeHtml(l.stat)}${unit(l)}</div>
            <div class="c-main">
              <h3 class="c-title">${escapeHtml(l.title)}</h3>
              <div class="c-sub">${escapeHtml(l.sub)}</div>
            </div>
          </div>
          <div class="c-goal"><b>${uiT('battlelog.drillThisGame')}</b> ${escapeHtml(drill.title)}</div>
          <div class="c-tip">${why} ${escapeHtml(l.tip)}</div>
          ${sr}
        </div>`
        }
        return `<div class="v-card ${state}">
          <div class="c-top"><span class="c-rank nar">${i + 1}</span></div>
          <div class="c-stat nar">${escapeHtml(l.stat)}${unit(l)}</div>
          <h3 class="c-title">${escapeHtml(l.title)}</h3>
          <div class="c-sub">${escapeHtml(l.sub)}</div>
          <div class="c-tip">${escapeHtml(l.tip)}</div>
          <div class="c-state">${mark}${word}</div>
          ${sr}
        </div>`
      }).join('')}
    </div>` : t.sampleSize < MIN_GAMES
      ? `<div class="v-cards none"><div class="v-card na"><div class="c-stat nar">${t.sampleSize}/${MIN_GAMES}</div><div class="c-title">${uiT('battlelog.leaksAfter', { min: MIN_GAMES })}</div><div class="c-tip">${escapeHtml(uiT('battlelog.gamesSoFar', { n: t.sampleSize }))}</div></div></div>`
      : `<div class="v-cards none"><div class="v-card ok"><div class="c-stat nar">0</div><div class="c-title">${uiT('battlelog.noLeaks')}</div><div class="c-tip">${escapeHtml(uiT('battlelog.noLeaksTip', { covered }))}</div></div></div>`
  // Only when the drill isn't one of the cards does it need its own line.
  const drillLine = drill?.title && drillIdx < 0
    ? `<div class="v-drillbar"><b>${uiT('battlelog.drillThisGame')}</b> ${escapeHtml(drill.title)}<span>${escapeHtml(drill.detail || '')}</span></div>` : ''

  // ── Numbers strip: what isn't already a card
  const keys = new Set(leaks.map(l => l.key))
  const sb = t.sessionBreakdown
  const nums = []
  if (!keys.has('pocket_gold') && t.avgGoldOnDeath != null) nums.push([`${t.avgGoldOnDeath.toLocaleString('en-US')}g`, uiT('battlelog.statUnspent'), uiT('battlelog.statUnspentSub', { n: t.highGoldDeaths })])
  if (!keys.has('cs_dropoff') && t.avgEarlyCspm != null && t.avgLateCspm != null) nums.push([`${t.avgEarlyCspm} → ${t.avgLateCspm}`, uiT('battlelog.statCs'), uiT('battlelog.statCsSub')])
  // Win-rate splits need 3+ decided games on each side; below that one game swings it to 0% or 100%.
  const decided = (b) => (b ? (b.wins ?? 0) + (b.losses ?? 0) : 0)
  const enough = (a, b) => a?.wr != null && b?.wr != null && decided(a) >= 3 && decided(b) >= 3
  if (!keys.has('long_sessions') && enough(sb?.block1to3, sb?.block4Plus)) nums.push([`${sb.block1to3.wr}% → ${sb.block4Plus.wr}%`, uiT('battlelog.statSession'), uiT('battlelog.statSessionSub')])
  if (!keys.has('pre_obj_deaths') && t.srGamesWithTelemetry > 0) nums.push([String(t.preObjDeaths), uiT('battlelog.statPreObj'), uiT('battlelog.statPreObjSub')])
  if (!keys.has('early_deaths') && t.srGamesWithTelemetry > 0) nums.push([String(t.totalEarlyDeaths), uiT('battlelog.statEarlyDeaths'), uiT('battlelog.statEarlySub', { a: t.earlyDeathGames, b: t.srGamesWithTelemetry })])
  if (!keys.has('late_night') && enough(sb?.daytime, sb?.lateNight)) nums.push([`${sb.daytime.wr}% → ${sb.lateNight.wr}%`, uiT('battlelog.statLateNight'), uiT('battlelog.statLateNightSub')])
  const numCells = nums.slice(0, 4)
  const numsHtml = numCells.length ? `<div class="v-nums" style="grid-template-columns: repeat(${numCells.length}, minmax(0, 1fr))">${numCells.map(([v, k, s]) =>
    `<div><div class="n-v nar">${escapeHtml(v)}</div><div class="n-k">${escapeHtml(k)}</div><div class="n-s">${escapeHtml(s)}</div></div>`).join('')}</div>` : ''

  // ── How you die + Tough matchups (left) | Champion pool (right)
  const tags = (t.deathTags ?? []).filter(x => x.count > 0)
  const dp = t.deathPhases
  let phaseHtml = ''
  if (dp && dp.total > 0) {
    const items = [
      ['0–10m', Math.round((dp.early / dp.total) * 100)],
      ['10–20m', Math.round((dp.mid / dp.total) * 100)],
      ['20m+', Math.round((dp.late / dp.total) * 100)],
    ]
    const maxPct = Math.max(...items.map(x => x[1]))
    phaseHtml = `<div class="v-phases"><span class="ph-lbl">When</span>${items.map(([lbl, pct]) =>
      `<span class="ph-item${pct === maxPct && pct > 0 ? ' top' : ''}">${lbl} <b class="nar">${pct}%</b></span>`).join('')}</div>`
  }

  let deaths
  if (t.taggedDeathsTotal > 0) {
    const per = Math.max(1, Math.ceil(t.taggedDeathsTotal / 120))
    // If the top cause is already a leak card, point at that card instead of repeating it in red.
    const causeRank = leaks.findIndex(l => l.key === 'death_cause') + 1
    deaths = `<div class="v-panel"><h2 class="p-h">${uiT('battlelog.howYouDie')} <span>${uiT('battlelog.deathsCount', { n: t.taggedDeathsTotal })}</span></h2>
      ${tags.map((x, i) => {
        const pct = Math.round((x.count / t.taggedDeathsTotal) * 100)
        const ticks = Array(Math.max(1, Math.round(x.count / per))).fill('<i></i>').join('')
        const top = i === 0 ? (causeRank ? ' top linked' : ' top') : ''
        const ref = i === 0 && causeRank ? ` <em class="d-ref">leak ${causeRank}</em>` : ''
        return `<div class="d-row${top}"><span class="d-n">${escapeHtml(x.tag)}${ref}</span><span class="d-t">${ticks}</span><span class="d-v nar">${pct}%</span></div>`
      }).join('')}
      ${phaseHtml}
      <div class="p-foot">${per === 1 ? uiT('battlelog.oneTickPerDeath') : uiT('battlelog.oneTickPer', { per })} ${uiT('battlelog.tagsEditable')}</div></div>`
  } else {
    deaths = `<div class="v-panel"><h2 class="p-h">${uiT('battlelog.howYouDie')}</h2>${phaseHtml}<p class="v-empty">${uiT('battlelog.deathsTagged')}</p></div>`
  }

  const hard = (t.hardMatchups ?? []).slice(0, 3)
  const toughHtml = `<div class="v-panel v-tough">
    <h2 class="p-h">${uiT('battlelog.toughMatchups')} <span>${uiT('battlelog.toughSub')}</span></h2>
    ${hard.length ? hard.map(m => {
      const id = champIds[m.champion]
      const pic = id ? `<img src="${PORTRAIT_BASE}/${id}.png" alt="">` : `<span class="ph">${escapeHtml(String(m.champion).slice(0, 1))}</span>`
      const dec = m.wins + m.losses
      const wr = dec > 0 ? Math.round((m.wins / dec) * 100) : null
      const deathsStr = m.deathsTo > 0 ? ` · ${uiT(m.deathsTo === 1 ? 'battlelog.deathsTo' : 'battlelog.deathsToPlural', { n: m.deathsTo })}` : ''
      const wrCls = wr != null && wr <= 35 ? 'bad' : 'warn'
      return `<div class="v-tm">${pic}<div class="cp-mid"><div class="nm">${escapeHtml(m.champion)}</div><div class="g">${m.wins}W–${m.losses}L ${uiT('battlelog.against')}${deathsStr}</div></div>
        <div class="w nar ${wrCls}">${wr != null ? wr + '%' : '—'}</div></div>`
    }).join('') : `<p class="v-empty">${escapeHtml(uiT('battlelog.noRepeatEnemies', { covered }))}</p>`}
  </div>`

  const champs = (t.champStats ?? []).slice(0, 6)
  const champsHtml = `<div class="v-panel"><h2 class="p-h">${uiT('battlelog.championPool')} <span>${escapeHtml(covered)}</span></h2>
    ${champs.map(c => {
      const id = champIds[c.champion]
      const pic = id ? `<img src="${PORTRAIT_BASE}/${id}.png" alt="">` : `<span class="ph">${escapeHtml(String(c.champion).slice(0, 1))}</span>`
      const thin = c.games < 3
      const wrCls = thin ? 'thin' : c.wr >= 55 ? 'good' : c.wr != null && c.wr < 45 ? 'bad' : ''
      const extra = c.undecided > 0 ? ` · ${uiT('battlelog.noResultCount', { n: c.undecided })}` : ''
      // Under 3 games a win rate is noise (1–0 reads as 100%), so show the game count instead.
      const wrText = thin ? uiT('battlelog.gamesCount', { n: c.games, word: c.games === 1 ? 'game' : 'games' }) : c.wr != null ? c.wr + '%' : '—'
      return `<div class="v-cp">${pic}<div class="cp-mid"><div class="nm">${escapeHtml(c.champion)}</div><div class="g">${c.wins}W–${c.losses}L${extra} · avg ${c.avgK}/${c.avgD}/${c.avgA}</div></div>
        <div class="w ${thin ? '' : 'nar '}${wrCls}">${wrText}</div></div>`
    }).join('') || `<p class="v-empty">${uiT('battlelog.noGamesYet')}</p>`}
    <div class="p-foot">${uiT('battlelog.wrAfter3')}</div></div>`

  // ── AI Recommended picks (full-width bottom band)
  const recsHtml = renderChampionRecs(t, champIds)

  el.innerHTML = `<div class="v-board">${head}${cards}${drillLine}${numsHtml}<div class="v-two"><div class="v-col">${deaths}${toughHtml}</div>${champsHtml}</div>${recsHtml}</div>`
  el.querySelectorAll('.v-cp img, .v-tm img, .v-rec-card img').forEach(img => img.addEventListener('error', () => {
    const ph = document.createElement('span'); ph.className = 'ph'; ph.textContent = img.closest('.v-cp, .v-tm, .v-rec-card')?.querySelector('.nm')?.textContent?.slice(0, 1) || '?'
    img.replaceWith(ph)
  }))
  requestTrendsFit()
}

function renderChampionRecs(t, champIds) {
  const recs = latestPayload.champRecs
  const hasKey = !!latestPayload.hasAiKey
  const fp = latestPayload.trendsFingerprint || ''
  const hasPicks = !!(recs && Array.isArray(recs.picks) && recs.picks.length)
  const isStale = hasPicks && !!fp && recs.fingerprint !== fp
  const canRun = hasKey && (t?.sampleSize ?? 0) >= 3

  const sub = hasPicks
    ? [recs.primaryRole, isStale ? 'new games available' : `${recs.sampleSize || t.sampleSize} matches`].filter(Boolean).join(' · ')
    : 'AI'

  let btnHtml = ''
  if (recsLoading) {
    btnHtml = `<button class="v-ai-btn" disabled>Analyzing…</button>`
  } else if (canRun) {
    btnHtml = hasPicks
      ? `<button class="v-ai-btn${isStale ? ' stale' : ''}" data-action="recs-refresh">Refresh</button>`
      : `<button class="v-ai-btn primary" data-action="recs">Analyze pool</button>`
  }

  const errHtml = recsError ? `<div class="v-rec-err" role="alert">${escapeHtml(recsError)}</div>` : ''

  let bodyHtml = ''
  if (recsLoading && !hasPicks) {
    bodyHtml = `<p class="v-empty">Studying your habits, leaks, and champion pool…</p>`
  } else if (hasPicks) {
    const readBoxes = []
    if (recs.strength) readBoxes.push(`<div class="fit-box good"><b>Good at</b><span>${escapeHtml(recs.strength)}</span></div>`)
    if (recs.weakness) readBoxes.push(`<div class="fit-box warn"><b>Watch out</b><span>${escapeHtml(recs.weakness)}</span></div>`)
    const readHtml = readBoxes.length ? `<div class="v-fit-read">${readBoxes.join('')}</div>` : ''

    const cardsHtml = `<div class="v-rec-grid">${recs.picks.map((p, i) => {
      if (swappingSlots.has(i)) {
        return `<div class="v-rec-card swapping">
          <div class="rec-swap-msg">Skipping ${escapeHtml(swappingSlots.get(i))}…<br><span>Finding another fit</span></div>
        </div>`
      }
      const id = champIds[p.champion]
      const pic = id ? `<img src="${PORTRAIT_BASE}/${id}.png" alt="">` : `<span class="ph">${escapeHtml(String(p.champion).slice(0, 1))}</span>`
      const role = p.role ? `<span class="rec-role">${escapeHtml(p.role)}</span>` : ''
      const tag  = p.tag  ? `<div class="rec-tag">${escapeHtml(p.tag)}</div>` : ''
      const swappable = canRun && !recsLoading
      const skipBtn = swappable
        ? `<button class="rec-skip" data-action="recs-swap" data-idx="${i}" data-champ="${escapeHtml(p.champion)}" aria-label="Skip ${escapeHtml(p.champion)} and suggest another pick" title="Skip ${escapeHtml(p.champion)} for this session and get another pick">Skip</button>`
        : ''
      return `<div class="v-rec-card">
        <div class="rec-head">${pic}<div class="rec-meta"><div class="rec-top"><span class="nm">${escapeHtml(p.champion)}</span>${role}</div>${tag}</div>${skipBtn}</div>
        <div class="rec-why">${escapeHtml(p.reason)}</div>
        ${skipError?.idx === i ? `<div class="rec-err" role="alert">${escapeHtml(skipError.msg)}</div>` : ''}
      </div>`
    }).join('')}</div>`

    const skippedCount = latestPayload.skippedCount ?? 0
    const resetLink = skippedCount > 0
      ? ` · <button class="v-link-btn" data-action="recs-reset">Reset skipped (${skippedCount})</button>`
      : ''
    const foot = isStale
      ? `Saved from ${recs.sampleSize} matches · Click Refresh to update.${resetLink}`
      : `Not for you? Skip a pick to get another one.${resetLink}`
    bodyHtml = `${readHtml}${cardsHtml}<div class="p-foot">${foot}</div>`
  } else if (!hasKey) {
    bodyHtml = `<p class="v-empty">Add a Gemini or Claude key (click AI on the bar) and the AI will study your habits and suggest picks.</p>`
  } else if ((t?.sampleSize ?? 0) < 3) {
    bodyHtml = `<p class="v-empty">Play at least 3 matches so AI can study your habits and suggest picks.</p>`
  } else {
    bodyHtml = `<p class="v-empty">Studies your leaks, strengths, and pool to suggest 3 champions that fit your style.</p>`
  }

  return `<div class="v-panel v-recs">
    <div class="p-h"><span><h2 class="rec-h">Recommended picks</h2> <em>${escapeHtml(sub)}</em></span>${btnHtml}</div>
    ${errHtml}${bodyHtml}
  </div>`
}

document.getElementById('trends-view').addEventListener('click', async (e) => {
  const b = e.target.closest('.v-range button')
  if (b && !b.classList.contains('on')) {
    const r = b.dataset.range === 'all' ? 'all' : Number(b.dataset.range)
    e.currentTarget.querySelectorAll('.v-range button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)) })
    // Until the new numbers arrive, dim the board so it never shows 20-game data under a "100" label.
    const board = e.currentTarget.querySelector('.v-board')
    if (board) {
      board.classList.add('loading')
      board.setAttribute('aria-busy', 'true')
      const em = board.querySelector('.v-rec em')
      if (em) em.textContent = r === 'all' ? 'Loading all saved matches…' : `Loading last ${r} matches…`
    }
    // If fresh trends don't arrive, put the old range back and say so instead of hanging dimmed.
    const label = r === 'all' ? 'all saved matches' : `last ${r} matches`
    const fail = () => {
      const still = document.querySelector('#trends-view .v-board.loading')
      if (!still) return
      renderTrends(latestPayload.trends)
      const em = document.querySelector('#trends-view .v-rec em')
      if (em) em.textContent = `Couldn't load ${label}. Still showing ${latestPayload.range === 'all' ? 'all saved matches' : `last ${latestPayload.trends?.sampleSize ?? ''} matches`}.`
    }
    const guard = setTimeout(fail, 8000)
    try { await window.battleLog.setRange?.(r) }   // main saves it and sends fresh trends for that range
    catch { clearTimeout(guard); fail() }
    return
  }

  const resetBtn = e.target.closest('.v-link-btn[data-action="recs-reset"]')
  if (resetBtn && !recsLoading && swappingSlots.size === 0) {
    recsError = null
    await window.battleLog.resetSkippedRecs?.()
    return
  }

  const swapCard = e.target.closest('.rec-skip[data-action="recs-swap"]')
  if (swapCard && !recsLoading) {
    const idx = Number(swapCard.dataset.idx)
    const champ = swapCard.dataset.champ
    if (!champ || Number.isNaN(idx) || swappingSlots.has(idx)) return
    swappingSlots.set(idx, champ)
    recsError = null
    skipError = null
    renderTrends(latestPayload.trends)
    try {
      const res = await window.battleLog.swapRecommended?.({ champion: champ, index: idx })
      swappingSlots.delete(idx)
      if (res?.ok && res.data) {
        latestPayload.champRecs = res.data
        latestPayload.champIds = { ...(latestPayload.champIds || {}), ...(res.champIds || {}) }
        if (typeof res.skippedCount === 'number') latestPayload.skippedCount = res.skippedCount
      } else {
        if (typeof res?.skippedCount === 'number') latestPayload.skippedCount = res.skippedCount
        if (res?.error === 'parse-failed') recsError = `Skipped ${champ}, but the AI didn't send a clean replacement. Click Refresh.`
        else skipError = { idx, msg: `Couldn't skip ${champ}. ${friendlyAiError(res?.error, 'try Skip again')}` }
      }
    } catch (err) {
      swappingSlots.delete(idx)
      skipError = { idx, msg: `Couldn't skip ${champ}. ${friendlyAiError(err?.message, 'try Skip again')}` }
    }
    renderTrends(latestPayload.trends)
    document.querySelector(`#trends-view .rec-skip[data-idx="${idx}"]`)?.focus()
    return
  }

  const aiBtn = e.target.closest('.v-ai-btn[data-action]')
  if (!aiBtn || recsLoading) return
  const forceRefresh = aiBtn.dataset.action === 'recs-refresh'
  recsLoading = true
  recsError = null
  skipError = null
  renderTrends(latestPayload.trends)
  try {
    const res = await window.battleLog.recommendChampions?.(forceRefresh)
    recsLoading = false
    if (res?.ok && res.data) {
      latestPayload.champRecs = res.data
      latestPayload.champIds = { ...(latestPayload.champIds || {}), ...(res.champIds || {}) }
      if (typeof res.skippedCount === 'number') latestPayload.skippedCount = res.skippedCount
    } else {
      recsError = friendlyAiError(res?.error)
    }
  } catch (err) {
    recsLoading = false
    recsError = friendlyAiError(err?.message)
  }
  renderTrends(latestPayload.trends)
})

// Turn AI error codes and raw provider messages into a plain problem + what to do next.
// `next` is what to do afterwards ("click Refresh" for the band, "try Skip again" inside a pick).
function friendlyAiError(code, next = 'click Refresh') {
  const c = String(code || '').toLowerCase()
  const Next = next.charAt(0).toUpperCase() + next.slice(1)
  if (c === 'no-key') return 'No AI key yet. Click AI on the bar and paste a Gemini or Claude key.'
  if (c === 'too-few-games') return 'Play at least 3 matches so the AI has something to study.'
  if (c === 'parse-failed') return `The AI sent an answer it couldn't read. ${Next}.`
  if (c === 'invalid-swap') return 'That pick changed before it could be skipped. Click Refresh.'
  if (/401|403|invalid.*key|api[ _-]?key|unauthori|permission/.test(c)) return `Your AI key was rejected. Check it under AI on the bar, then ${next}.`
  if (/429|quota|rate|resource[ _-]?exhausted|overloaded|529/.test(c)) return `The AI is busy or out of quota right now. Wait a minute, then ${next}.`
  if (/fetch|network|enotfound|econn|etimedout|timeout|offline|socket/.test(c)) return `Couldn't reach the AI. Check your internet connection, then ${next}.`
  return `The AI didn't answer. ${Next}.`
}

function fmtTime(s) {
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}

function fmtDate(iso) {
  if (!iso) return ''
  try {
    const d  = new Date(iso)
    const mo = String(d.getMonth() + 1).padStart(2, '0')
    const da = String(d.getDate()).padStart(2, '0')
    const hh = String(d.getHours()).padStart(2, '0')
    const mm = String(d.getMinutes()).padStart(2, '0')
    return `${mo}/${da} ${hh}:${mm}`
  } catch { return '' }
}
