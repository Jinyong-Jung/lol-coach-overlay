const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('callout', {
  onCallout: (cb) => ipcRenderer.on('callout', (_, c) => cb(c)),
  getUiLang: () => ipcRenderer.invoke('get-ui-lang'),
  onUiLang: (cb) => ipcRenderer.on('ui-lang', (_, l) => cb(l)),
})
