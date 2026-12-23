// Frameless edge/corner resize handles. Loaded after a page's preload API is
// exposed; finds whichever preload (lolCoach, ctrl, infoWindow, ...) carries
// windowResizeStart. The main process owns the geometry (min size, work-area
// clamp, opposite edge anchored) — this script only reports pointer coords.
(function () {
  const EDGES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
  const NAMES = ['lolCoach', 'ctrl', 'aiSetup', 'infoWindow', 'battleLog', 'cs', 'scout', 'dashboard', 'postGame', 'recentGames']
  const api = NAMES.map((n) => window[n]).find((a) => a && typeof a.windowResizeStart === 'function')
  if (!api || !document.body) return

  for (const edge of EDGES) {
    const handle = document.createElement('div')
    handle.className = 'window-resize-handle'
    handle.dataset.edge = edge
    handle.dataset.resizeHandle = edge
    handle.setAttribute('aria-label', '창 크기 조절')
    handle.title = '창 크기 조절'
    handle.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return
      e.preventDefault()
      api.windowResizeStart(edge, e.screenX, e.screenY)
      const move = (ev) => api.windowResizeMove(ev.screenX, ev.screenY)
      const up = () => {
        document.removeEventListener('mousemove', move)
        document.removeEventListener('mouseup', up)
        window.removeEventListener('blur', up)
        api.windowResizeEnd()
      }
      document.addEventListener('mousemove', move)
      document.addEventListener('mouseup', up)
      window.addEventListener('blur', up)
    })
    document.body.appendChild(handle)
  }
})()
