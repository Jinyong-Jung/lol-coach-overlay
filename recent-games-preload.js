const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('recentGames', {
  onData: (cb) => ipcRenderer.on('recent-data', (_, data) => cb(data)),
  getUiLang: () => ipcRenderer.invoke('get-ui-lang'),
  onUiLang: (cb) => ipcRenderer.on('ui-lang', (_, l) => cb(l)),
  close:  () => ipcRenderer.send('close-recent-games'),
  windowResizeStart: (edge, x, y) => ipcRenderer.send('window-resize-start', edge, x, y),
  windowResizeMove:  (x, y)       => ipcRenderer.send('window-resize-move', x, y),
  windowResizeEnd:   ()           => ipcRenderer.send('window-resize-end'),
})
