const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('ctrl', {
  getState:           ()      => ipcRenderer.invoke('get-overlay-state'),
  getUiLang: () => ipcRenderer.invoke('get-ui-lang'),
  onUiLang: (cb) => ipcRenderer.on('ui-lang', (_, l) => cb(l)),
  ttsToggle:          ()      => ipcRenderer.invoke('tts-toggle'),
  toggleMinimapChime: ()      => ipcRenderer.invoke('toggle-minimap-chime'),
  toggleQuietClimb:   ()      => ipcRenderer.invoke('toggle-quiet-climb'),
  toggleLoudCoach:    ()      => ipcRenderer.invoke('toggle-loud-coach'),
  toggleClickThrough: ()      => ipcRenderer.invoke('toggle-click-through'),
  openLog:            ()      => ipcRenderer.send('open-battle-log'),
  openAI:             ()      => ipcRenderer.send('open-ai-setup'),
  openUrl:            (url)   => ipcRenderer.send('open-url', url),
  minimize:           ()      => ipcRenderer.send('minimize-window'),
  closeApp:           ()      => ipcRenderer.send('close-window'),
  close:              ()      => ipcRenderer.send('close-control-panel'),
  onStateChange:      (cb)    => ipcRenderer.on('overlay-state', (_, s) => cb(s)),
  windowResizeStart: (edge, x, y) => ipcRenderer.send('window-resize-start', edge, x, y),
  windowResizeMove:  (x, y)       => ipcRenderer.send('window-resize-move', x, y),
  windowResizeEnd:   ()           => ipcRenderer.send('window-resize-end'),
})
