const $ = (id) => document.getElementById(id)
let uiLang = 'en'
const uiT = (k, p) => window.UILang?.t(uiLang, k, p) ?? k
function applyUiLang() { if (window.UILang) window.UILang.applyStatic(document, uiLang) }
window.infoWindow.getUiLang?.().then(l => { if (l) { uiLang = l; applyUiLang() } }).catch(() => {})
window.infoWindow.onUiLang?.(l => { uiLang = l; applyUiLang(); if (typeof curLang !== 'undefined') { curLang = l; fillLangUI() } })

// Close window
$('close-btn').addEventListener('click', () => {
  window.infoWindow.close()
})

// Links
$('btn-yt').addEventListener('click', () => {
  window.infoWindow.openUrl('https://www.youtube.com/@DK_hobby')
})

$('btn-gh').addEventListener('click', () => {
  window.infoWindow.openUrl('https://github.com/dkyk0929/lol-coach-overlay')
})

$('btn-fym').addEventListener('click', () => {
  window.infoWindow.openUrl('https://dkhobby.com/games/lol-champion-selector/')
})

// Load version
window.infoWindow.getVersion().then((v) => {
  $('version-text').textContent = `v${v}`
}).catch(() => {
  $('version-text').textContent = 'v3.5'
})

// Climb mode toggles
function applyPrefs(prefs) {
  if (!prefs) return
  const chimeBtn = $('toggle-chime')
  const quietBtn = $('toggle-quiet')
  if (chimeBtn) {
    chimeBtn.textContent = prefs.minimapChime ? uiT('common.on') : uiT('common.off')
    chimeBtn.classList.toggle('active', !!prefs.minimapChime)
  }
  if (quietBtn) {
    quietBtn.textContent = prefs.quietClimbMode ? uiT('common.on') : uiT('common.off')
    quietBtn.classList.toggle('active', !!prefs.quietClimbMode)
  }
}

const setToggle = (id, on) => {
  const el = $(id); if (!el) return
  el.textContent = on ? uiT('common.on') : uiT('common.off')
  el.classList.toggle('active', !!on)
}
const applyPrefsBase = applyPrefs
applyPrefs = function (prefs) {
  applyPrefsBase(prefs)
  if (!prefs) return
  setToggle('toggle-loud', !!prefs.loudCoach)
  setToggle('toggle-clickthrough', prefs.clickThrough !== false)
  setToggle('toggle-autohide', prefs.autoHideMenu !== false)
  for (const n of ['full', 'minimal', 'voice']) $('preset-' + n)?.classList.toggle('active', prefs.barPreset === n)
  if (prefs.voice) syncVoiceUI(prefs.voice)
  if (typeof prefs.coachLanguage === 'string') { curLang = prefs.coachLanguage; uiLang = prefs.coachLanguage; applyUiLang(); fillLangUI() }
  if (Number.isFinite(prefs.barOpacity) && !opacityDragging) syncOpacityUI(prefs.barOpacity)
  for (const k of ['jg', 'cs', 'drake', 'coach']) {
    const on = prefs.barParts?.[k] !== false, el = $('part-' + k)
    if (el) { el.classList.toggle('active', on); el.setAttribute('aria-pressed', String(on)) }
  }
}
// ── Presets + voice ──
for (const n of ['full', 'minimal', 'voice']) {
  $('preset-' + n)?.addEventListener('click', async () => applyPrefs(await window.infoWindow.setBarPreset(n)))
}
let curVoice = { name: '', rate: 1.06, volume: 0.95 }
function syncVoiceUI(v) {
  curVoice = { ...curVoice, ...v }
  if ($('voice-rate')) $('voice-rate').value = curVoice.rate
  if ($('voice-vol')) $('voice-vol').value = curVoice.volume
  if ($('voice-rate-v')) $('voice-rate-v').textContent = curVoice.rate.toFixed(2) + 'x'
  if ($('voice-vol-v')) $('voice-vol-v').textContent = Math.round(curVoice.volume * 100) + '%'
}
// ── Coach language: AI text + a Windows voice for that language ──
const LANG_LABELS = {
  en: 'English', ko: '한국어 · Korean', es: 'Español · Spanish', pt: 'Português (Brasil)', fr: 'Français · French',
  de: 'Deutsch · German', it: 'Italiano · Italian', pl: 'Polski · Polish', tr: 'Türkçe · Turkish', ru: 'Русский · Russian',
  ja: '日本語 · Japanese', zh: '中文 (简体) · Chinese', vi: 'Tiếng Việt · Vietnamese', th: 'ไทย · Thai',
}
const LANG_SAMPLE = {
  ko: '드래곤이 30초 후에 등장합니다.', es: 'El dragón aparece en 30 segundos.', pt: 'O dragão nasce em 30 segundos.',
  fr: 'Le dragon apparaît dans 30 secondes.', de: 'Der Drache erscheint in 30 Sekunden.', it: 'Il drago appare tra 30 secondi.',
  pl: 'Smok pojawi się za 30 sekund.', tr: 'Ejderha 30 saniye içinde doğuyor.', ru: 'Дракон появится через 30 секунд.',
  ja: 'ドラゴンは30秒後に出現します。', zh: '小龙将在30秒后刷新。', vi: 'Rồng sẽ xuất hiện sau 30 giây.', th: 'มังกรจะเกิดในอีก 30 วินาที',
}
let curLang = 'en'
LANG_SAMPLE.en = 'Enemy jungler last seen top side. Dragon spawns in 30 seconds.'
const langVoices = () => speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().replace('_', '-').startsWith(curLang))
// One voice setting per language family: `name` for English, `langName` for the coach language otherwise
const voiceKey = () => (curLang === 'en' ? 'name' : 'langName')

// Coach language, then a single voice picker listing only that language's installed voices
function fillLangUI() {
  const sel = $('lang-select')
  if (sel && !sel.options.length) {
    sel.innerHTML = Object.entries(LANG_LABELS).map(([c, l]) => `<option value="${c}">${l}</option>`).join('')
  }
  if (sel) sel.value = curLang
  const voices = langVoices()
  if (!speechSynthesis.getVoices().length) return     // voice list not loaded yet: onvoiceschanged calls back
  $('voice-row').hidden = !voices.length
  $('voice-missing').hidden = voices.length > 0
  if (!voices.length) {
    $('voice-missing-text').textContent = uiT('settings.voiceMissing', { lang: LANG_LABELS[curLang].split(' · ').pop() })
  }
  const vs = $('voice-select')
  if (vs && voices.length) {
    vs.innerHTML = `<option value="">${uiT('settings.voiceAuto')}</option>` +
      voices.map(v => `<option value="${v.name.replace(/"/g, '&quot;')}">${v.name}</option>`).join('')
    const cur = curVoice[voiceKey()]
    vs.value = voices.some(v => v.name === cur) ? cur : ''
  }
}
$('lang-select')?.addEventListener('change', async (e) => {
  curLang = e.target.value
  fillLangUI()
  applyPrefs(await window.infoWindow.setCoachLanguage(curLang))
})

speechSynthesis.onvoiceschanged = fillLangUI
fillLangUI()
const saveVoice = () => window.infoWindow.setVoicePrefs(curVoice)
$('voice-select')?.addEventListener('change', (e) => { curVoice[voiceKey()] = e.target.value; saveVoice() })
$('voice-rate')?.addEventListener('input', (e) => { syncVoiceUI({ rate: parseFloat(e.target.value) }) })
$('voice-rate')?.addEventListener('change', saveVoice)
$('voice-vol')?.addEventListener('input', (e) => { syncVoiceUI({ volume: parseFloat(e.target.value) }) })
$('voice-vol')?.addEventListener('change', saveVoice)
$('voice-test')?.addEventListener('click', () => {
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(LANG_SAMPLE[curLang] || '')
  const v = langVoices().find(x => x.name === curVoice[voiceKey()]) || langVoices()[0]
  if (v) { u.voice = v; u.lang = v.lang }
  u.rate = curVoice.rate; u.volume = curVoice.volume
  speechSynthesis.speak(u)
})

// ── Bar opacity (live preview while dragging, saved on release) ──
let opacityDragging = false
function syncOpacityUI(v) {
  if ($('bar-opacity')) $('bar-opacity').value = v
  if ($('bar-opacity-v')) $('bar-opacity-v').textContent = v + '%'
}
$('bar-opacity')?.addEventListener('input', (e) => {
  opacityDragging = true
  const v = parseInt(e.target.value)
  syncOpacityUI(v)
  window.infoWindow.previewBarOpacity?.(v)
})
$('bar-opacity')?.addEventListener('change', async (e) => {
  opacityDragging = false
  applyPrefs(await window.infoWindow.setBarOpacity(parseInt(e.target.value)))
})

$('toggle-autohide')?.addEventListener('click', async () => applyPrefs(await window.infoWindow.toggleAutoHideMenu()))

// Learning mode (Auto / On / Off) and how many champions the coach has learned so far
function applyIntelStats(st) {
  if (!st) return
  const btn = $('toggle-learning')
  if (btn) {
    btn.textContent = String(st.learningMode || 'auto').toUpperCase()
    btn.classList.toggle('active', st.learningMode !== 'off')
  }
  const desc = $('learning-desc')
  if (desc && Number.isFinite(st.known)) {
    desc.textContent = st.known ? uiT('settings.learningDescKnown', { known: st.known, plural: st.known === 1 ? '' : 's' }) : uiT('settings.learningDesc')
  }
}
$('toggle-learning')?.addEventListener('click', async () => applyIntelStats(await window.infoWindow.cycleLearningMode()))
window.infoWindow.getIntelStats?.().then(applyIntelStats).catch(() => {})
$('toggle-clickthrough')?.addEventListener('click', async () => applyPrefs(await window.infoWindow.toggleClickThrough()))
for (const k of ['jg', 'cs', 'drake', 'coach']) {
  $('part-' + k)?.addEventListener('click', async () => applyPrefs(await window.infoWindow.toggleBarPart(k)))
}

window.infoWindow.getOverlayState?.().then(applyPrefs).catch(() => {})
window.infoWindow.onOverlayPrefs?.(applyPrefs)

$('test-chime')?.addEventListener('click', () => {
  window.infoWindow.testMinimapChime?.()
})

$('toggle-chime')?.addEventListener('click', async () => {
  const prefs = await window.infoWindow.toggleMinimapChime()
  applyPrefs(prefs)
})

$('toggle-loud')?.addEventListener('click', async () => applyPrefs(await window.infoWindow.toggleLoudCoach()))

$('toggle-quiet')?.addEventListener('click', async () => {
  const prefs = await window.infoWindow.toggleQuietClimb()
  applyPrefs(prefs)
})

// ── Tabs ──
function showTab(name) {
  document.querySelectorAll('.tab').forEach(t => {
    const on = t.dataset.tab === name
    t.classList.toggle('active', on)
    t.setAttribute('aria-selected', String(on))
  })
  document.querySelectorAll('.panel').forEach(p => { p.hidden = p.dataset.panel !== name })
}
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => showTab(t.dataset.tab)))

// Size the window once, to the tallest tab, so switching tabs or flipping a toggle never moves it.
// Each panel is measured at its natural height (not the stretched content area, which made the window
// grow a few pixels and creep upward on every toggle).
function fitToContent() {
  const header = $('header'), tabs = $('tabs'), content = $('content')
  if (!header || !tabs || !content) return
  const cs = getComputedStyle(content)
  const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
  let tallest = 0
  document.querySelectorAll('.panel').forEach(p => {
    const was = p.hidden
    p.hidden = false
    tallest = Math.max(tallest, p.offsetHeight)
    p.hidden = was
  })
  window.infoWindow?.fitHeight?.(header.offsetHeight + tabs.offsetHeight + tallest + pad + 8)
}
window.addEventListener('load', () => { fitToContent(); setTimeout(fitToContent, 300) })
document.fonts?.ready?.then(fitToContent)
