const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('aiSetup', {
  getStatus:   ()              => ipcRenderer.invoke('get-ai-status'),
  getUiLang: () => ipcRenderer.invoke('get-ui-lang'),
  onUiLang: (cb) => ipcRenderer.on('ui-lang', (_, l) => cb(l)),
  saveKey:     (provider, key) => ipcRenderer.invoke('save-api-key-from-setup', provider, key),
  setProvider: (provider)      => ipcRenderer.invoke('set-ai-provider', provider),
  close:       ()              => ipcRenderer.send('close-ai-setup'),
  fitHeight:   (h)             => ipcRenderer.send('ai-setup-fit-height', h),
  openUrl:     (url)           => ipcRenderer.send('open-url', url),
  getRiotStatus:  ()                   => ipcRenderer.invoke('get-riot-status'),
  saveRiotKey:    (key, region)        => ipcRenderer.invoke('save-riot-api-key', key, region),
  windowResizeStart: (edge, x, y) => ipcRenderer.send('window-resize-start', edge, x, y),
  windowResizeMove:  (x, y)       => ipcRenderer.send('window-resize-move', x, y),
  windowResizeEnd:   ()           => ipcRenderer.send('window-resize-end'),
})
