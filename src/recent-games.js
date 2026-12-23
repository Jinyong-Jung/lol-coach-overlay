let uiLang = 'en'
const uiT = (k, p) => window.UILang?.t(uiLang, k, p) ?? k
function applyUiLang() { if (window.UILang) window.UILang.applyStatic(document, uiLang); if (lastRecentGames) render(lastRecentGames) }
window.recentGames.getUiLang?.().then(l => { if (l) { uiLang = l; applyUiLang() } }).catch(() => {})
window.recentGames.onUiLang?.(l => { uiLang = l; applyUiLang() })
let lastRecentGames = null
function esc(v) { return String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])) }
document.getElementById('close-btn').addEventListener('click', () => window.recentGames.close())

function fmtTime(s) {
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}

function render(games) {
  lastRecentGames = games
  const list = document.getElementById('game-list')
  if (!games || !games.length) {
    list.innerHTML = `<div class="no-games">${uiT('recent.noGames')}</div>`
    return
  }

  list.innerHTML = games.map(g => {
    const result  = g.result === 'Win' ? 'win' : g.result === 'Lose' ? 'lose' : 'none'
    const badge   = g.result === 'Win' ? 'W' : g.result === 'Lose' ? 'L' : '?'
    const champ   = esc(g.champion ?? '?')
    const pos     = g.position ? ` · ${esc(g.position.slice(0,3))}` : ''
    const kda     = `${g.kills ?? 0}/${g.deaths ?? 0}/${g.assists ?? 0}`
    const cspm    = g.gameTime > 60 ? `${(g.cs / (g.gameTime / 60)).toFixed(1)} cs/m` : '—'
    const dur     = g.gameTime > 0 ? fmtTime(g.gameTime) : '—'
    return `
      <div class="game-row">
        <span class="badge ${result}">${badge}</span>
        <span class="champ">${champ}${pos}</span>
        <span class="kda">${kda}</span>
        <span class="cspm">${cspm}</span>
        <span class="dur">${dur}</span>
      </div>`
  }).join('')
}

window.recentGames.onData(render)
