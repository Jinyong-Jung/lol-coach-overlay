const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('scout', {
  onData:   (cb) => ipcRenderer.on('scout-data', (_, data) => cb(data)),
  getUiLang: () => ipcRenderer.invoke('get-ui-lang'),
  onUiLang: (cb) => ipcRenderer.on('ui-lang', (_, l) => cb(l)),
  getStats: (summonerName) => ipcRenderer.invoke('scout-stats', { summonerName }),
  close:    () => ipcRenderer.send('close-scout'),
})
