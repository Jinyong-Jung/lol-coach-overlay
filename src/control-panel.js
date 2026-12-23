const ttsBtnEl   = document.getElementById('tts-btn')
let uiLang = 'en'
const uiT = (k, p) => window.UILang?.t(uiLang, k, p) ?? k
function applyUiLang() { if (window.UILang) window.UILang.applyStatic(document, uiLang) }
window.ctrl.getUiLang?.().then(l => { if (l) { uiLang = l; applyUiLang() } }).catch(() => {})
window.ctrl.onUiLang?.(l => { uiLang = l; applyUiLang(); applyState(lastCtrlState) })
let lastCtrlState = null
const chimeBtnEl = document.getElementById('chime-btn')
const quietBtnEl = document.getElementById('quiet-btn')
const loudBtnEl  = document.getElementById('loud-btn')

// ── Init state ────────────────────────────────────────────────────────────────
async function init() {
  const state = await window.ctrl.getState()
  applyState(state)
}

function applyState(state) { const { ttsMuted, minimapChime, quietClimbMode, loudCoach } = state || {}; lastCtrlState = state
  if (ttsMuted) {
    ttsBtnEl.textContent = uiT('control.soundOff')
    ttsBtnEl.classList.add('muted')
  } else {
    ttsBtnEl.textContent = uiT('control.soundOn')
    ttsBtnEl.classList.remove('muted')
  }
  if (chimeBtnEl) {
    chimeBtnEl.textContent = minimapChime ? uiT('control.mapChimeOn') : uiT('control.mapChimeOff')
    chimeBtnEl.classList.toggle('active', !!minimapChime)
  }
  if (quietBtnEl) {
    quietBtnEl.textContent = quietClimbMode ? uiT('control.quietOn') : uiT('control.quietOff')
    quietBtnEl.classList.toggle('active', !!quietClimbMode)
  }
  if (loudBtnEl) {
    loudBtnEl.textContent = loudCoach ? uiT('control.loudOn') : uiT('control.loudOff')
    loudBtnEl.classList.toggle('active', !!loudCoach)
  }
}

window.ctrl.onStateChange(applyState)

// ── Buttons ───────────────────────────────────────────────────────────────────
ttsBtnEl.addEventListener('click', async () => {
  const state = await window.ctrl.ttsToggle()
  applyState(state)
})
chimeBtnEl.addEventListener('click', async () => {
  const state = await window.ctrl.toggleMinimapChime()
  applyState(state)
})
quietBtnEl.addEventListener('click', async () => {
  const state = await window.ctrl.toggleQuietClimb()
  applyState(state)
})

loudBtnEl?.addEventListener('click', async () => {
  const state = await window.ctrl.toggleLoudCoach()
  applyState(state)
})

document.getElementById('log-btn').addEventListener('click',    () => window.ctrl.openLog())
document.getElementById('ai-btn').addEventListener('click',     () => window.ctrl.openAI())
document.getElementById('coffee-btn').addEventListener('click', () => window.ctrl.openUrl('https://buymeacoffee.com/bdannykimt'))
document.getElementById('close-btn').addEventListener('click',  () => window.ctrl.close())

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.ctrl.close()
})

init()
