const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('recentGames', {
  onData: (cb) => ipcRenderer.on('recent-data', (_, data) => cb(data)),
  getUiLang: () => ipcRenderer.invoke('get-ui-lang'),
  onUiLang: (cb) => ipcRenderer.on('ui-lang', (_, l) => cb(l)),
  close:  () => ipcRenderer.send('close-recent-games'),
})
