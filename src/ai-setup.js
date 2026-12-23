// ── DOM refs ─────────────────────────────────────────────────────────────────
const statusBar   = document.getElementById('status-bar')
const statusDot   = document.getElementById('status-dot')
const statusText  = document.getElementById('status-text')
const keyInput    = document.getElementById('key-input')
const saveBtn     = document.getElementById('save-btn')
const keyLabel    = document.getElementById('key-label')
const feedback    = document.getElementById('save-feedback')
const closeBtn    = document.getElementById('close-btn')
const activateBtn = document.getElementById('activate-btn')

const tabAnthropic = document.getElementById('tab-anthropic')
let uiLang = 'en'
const uiT = (k, p) => window.UILang?.t(uiLang, k, p) ?? k
function applyUiLang() { if (window.UILang) window.UILang.applyStatic(document, uiLang) }
window.aiSetup.getUiLang?.().then(l => { if (l) { uiLang = l; applyUiLang() } }).catch(() => {})
window.aiSetup.onUiLang?.(l => { uiLang = l; applyUiLang(); updateUI(); initRiotSection() })

const tabGemini    = document.getElementById('tab-gemini')
const howToAnthropic = document.getElementById('how-to-anthropic')
const howToGemini    = document.getElementById('how-to-gemini')

// ── State variables ──────────────────────────────────────────────────────────
let activeTab = 'gemini' // 'anthropic' | 'gemini'
let hasAnthropicKey = false
let hasGeminiKey = false
let aiProvider = 'gemini'

// ── Close button ──────────────────────────────────────────────────────────────
closeBtn.addEventListener('click', () => window.aiSetup.close())

// ── Link: open external URLs ─────────────────────────────────────────
document.querySelectorAll('.link').forEach(el => {
  const url = el.getAttribute('data-url') || 'https://console.anthropic.com'
  el.addEventListener('click', () => window.aiSetup.openUrl(url))
})

// ── Init: check current status ───────────────────────────────────────────────
async function init() {
  const status = await window.aiSetup.getStatus()
  hasAnthropicKey = status.hasAnthropicKey
  hasGeminiKey = status.hasGeminiKey
  aiProvider = status.aiProvider || 'gemini'
  
  // Set tab to currently active provider
  switchTab(aiProvider)
}

function switchTab(tab) {
  activeTab = tab
  
  // Toggle tab buttons CSS
  tabAnthropic.classList.toggle('active', tab === 'anthropic')
  tabGemini.classList.toggle('active', tab === 'gemini')
  
  // Toggle instructions visibility
  howToAnthropic.classList.toggle('hidden', tab !== 'anthropic')
  howToGemini.classList.toggle('hidden', tab !== 'gemini')
  
  updateUI()
}

// Bind tab click events
tabAnthropic.addEventListener('click', () => switchTab('anthropic'))
tabGemini.addEventListener('click', () => switchTab('gemini'))

function updateUI() {
  showFeedback('', '')
  keyInput.value = ''
  keyInput.classList.remove('error')

  const tabHasKey = activeTab === 'gemini' ? hasGeminiKey : hasAnthropicKey
  const tabIsActiveProvider = aiProvider === activeTab

  // Render provider status
  if (tabIsActiveProvider) {
    if (tabHasKey) {
      statusBar.className = `enabled ${activeTab}`
      statusDot.textContent = '●'
      statusText.textContent = uiT('aisetup.isActive', { name: activeTab === 'gemini' ? 'Gemini' : 'Claude' })
      keyLabel.textContent = uiT('aisetup.keyVerified')
      keyInput.placeholder = uiT('aisetup.pasteNewKey')
    } else {
      // Configured as active provider but key was deleted/not set
      statusBar.className = 'disabled'
      statusDot.textContent = '●'
      statusText.textContent = uiT('aisetup.statusOff')
      keyLabel.textContent = uiT('aisetup.noKeySet')
      keyInput.placeholder = uiT('aisetup.pasteKey')
    }
    activateBtn.classList.add('hidden')
  } else {
    // This tab is inactive (the other provider is running)
    statusBar.className = 'disabled'
    statusDot.textContent = '●'
    statusText.textContent = uiT('aisetup.isNotActive', { name: activeTab === 'gemini' ? 'Gemini' : 'Claude' })
    
    if (tabHasKey) {
      keyLabel.textContent = uiT('aisetup.keySavedBut', { active: aiProvider === 'gemini' ? 'Gemini' : 'Claude' })
      activateBtn.classList.remove('hidden')
      keyInput.placeholder = 'Paste new key to update'
    } else {
      keyLabel.textContent = uiT('aisetup.noKeySaved')
      activateBtn.classList.add('hidden')
      keyInput.placeholder = 'Paste key here'
    }
  }
}

// ── Activate provider ────────────────────────────────────────────────────────
activateBtn.addEventListener('click', async () => {
  activateBtn.disabled = true
  const res = await window.aiSetup.setProvider(activeTab)
  activateBtn.disabled = false
  
  if (res && res.success) {
    aiProvider = activeTab
    showFeedback(uiT('aisetup.nowActive', { name: activeTab === 'gemini' ? 'Gemini' : 'Claude' }), 'success')
    updateUI()
  } else {
    showFeedback(res?.error || uiT('aisetup.failedSwitch'), 'error')
  }
})

// ── Save key ──────────────────────────────────────────────────────────────────
saveBtn.addEventListener('click', async () => {
  const key = keyInput.value.trim()
  if (!key) {
    showFeedback(uiT('aisetup.enterKeyFirst'), 'error')
    keyInput.classList.add('error')
    return
  }
  
  // Custom validation per provider
  if (activeTab === 'anthropic' && !key.startsWith('sk-ant-')) {
    showFeedback(uiT('aisetup.invalidSkAnt'), 'error')
    keyInput.classList.add('error')
    return
  }
  if (activeTab === 'gemini' && key.startsWith('sk-ant-')) {
    showFeedback(uiT('aisetup.looksClaude'), 'error')
    keyInput.classList.add('error')
    return
  }

  saveBtn.disabled = true
  saveBtn.textContent = '...'
  const res = await window.aiSetup.saveKey(activeTab, key)
  saveBtn.disabled = false
  saveBtn.textContent = 'Save'

  if (res && res.success) {
    showFeedback(uiT('aisetup.keyVerifiedActive'), 'success')
    if (activeTab === 'gemini') {
      hasGeminiKey = true
    } else {
      hasAnthropicKey = true
    }
    aiProvider = activeTab
    updateUI()
  } else {
    const errMsg = res && res.error ? res.error : uiT('aisetup.failedSave')
    showFeedback(uiT('aisetup.error', { msg: errMsg }), 'error')
    keyInput.classList.add('error')
  }
})

keyInput.addEventListener('input', () => {
  keyInput.classList.remove('error')
  showFeedback('', '')
})

keyInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') saveBtn.click()
  if (e.key === 'Escape') window.aiSetup.close()
})

function showFeedback(msg, type) {
  feedback.textContent = msg
  feedback.className = type || ''
}

// ── Riot Scout key section ───────────────────────────────────────────────────
const riotStatusBar    = document.getElementById('riot-status-bar')
const riotStatusDot    = document.getElementById('riot-status-dot')
const riotStatusText   = document.getElementById('riot-status-text')
const riotRegionSelect = document.getElementById('riot-region-select')
const riotKeyInput     = document.getElementById('riot-key-input')
const riotSaveBtn      = document.getElementById('riot-save-btn')
const riotFeedback     = document.getElementById('riot-save-feedback')

async function initRiotSection() {
  const status = await window.aiSetup.getRiotStatus()
  riotRegionSelect.value = status.riotRegion || 'americas'
  if (status.hasRiotKey) {
    riotStatusBar.className = 'enabled'
    riotStatusText.textContent = uiT('aisetup.opponentScanOn')
    riotKeyInput.placeholder = uiT('aisetup.pasteNewKey')
  } else {
    riotStatusBar.className = 'disabled'
    riotStatusText.textContent = uiT('aisetup.notSetUp')
    riotKeyInput.placeholder = uiT('aisetup.pasteRiotKey')
  }
}

riotSaveBtn.addEventListener('click', async () => {
  const key = riotKeyInput.value.trim()
  if (!key) {
    showRiotFeedback(uiT('aisetup.enterRiotKey'), 'error')
    return
  }
  riotSaveBtn.disabled = true
  riotSaveBtn.textContent = '...'
  const res = await window.aiSetup.saveRiotKey(key, riotRegionSelect.value)
  riotSaveBtn.disabled = false
  riotSaveBtn.textContent = 'Save'

  if (res && res.success) {
    showRiotFeedback(uiT('aisetup.riotVerified'), 'success')
    riotKeyInput.value = ''
    initRiotSection()
  } else {
    showRiotFeedback(uiT('aisetup.error', { msg: res?.error || uiT('aisetup.failedSave') }), 'error')
  }
})

riotKeyInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') riotSaveBtn.click()
})

function showRiotFeedback(msg, type) {
  riotFeedback.textContent = msg
  riotFeedback.className = type || ''
}

initRiotSection()

init()

// Fit the window to its content (no scrollbar). Re-runs when switching provider changes the text.
function fitToContent() {
  const header = document.getElementById('header')
  const content = document.getElementById('content')
  if (!header || !content) return
  let bottom = 0
  for (const el of content.children) {
    if (el.offsetParent === null) continue           // hidden section
    bottom = Math.max(bottom, el.offsetTop + el.offsetHeight)
  }
  const pad = parseFloat(getComputedStyle(content).paddingBottom) || 0
  window.aiSetup?.fitHeight?.(header.offsetHeight + bottom + pad + 6)   // + window borders
}
let fitTimer = null
const scheduleFit = () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitToContent, 30) }
window.addEventListener('load', () => { fitToContent(); setTimeout(fitToContent, 300) })
document.fonts?.ready?.then(fitToContent)
new MutationObserver(scheduleFit).observe(document.getElementById('content'), { attributes: true, childList: true, subtree: true, characterData: true })
