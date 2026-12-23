const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('cs', {
  onUpdate:      (cb) => ipcRenderer.on('cs-update', (_, data) => cb(data)),
  getUiLang: () => ipcRenderer.invoke('get-ui-lang'),
  onUiLang: (cb) => ipcRenderer.on('ui-lang', (_, l) => cb(l)),
  getLocalNames: () => ipcRenderer.invoke('get-local-names'),
  onLocalNames: (cb) => ipcRenderer.on('local-names', (_, data) => cb(data)),
  aiRecommend:   (prompt) => ipcRenderer.invoke('ai-champ-select', prompt),
  getChampPool:  () => ipcRenderer.invoke('get-champ-pool'),
  saveChampPool: (payload) => ipcRenderer.invoke('save-champ-pool', payload),
  windowResizeStart: (edge, x, y) => ipcRenderer.send('window-resize-start', edge, x, y),
  windowResizeMove:  (x, y)       => ipcRenderer.send('window-resize-move', x, y),
  windowResizeEnd:   ()           => ipcRenderer.send('window-resize-end'),
})
