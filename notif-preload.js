const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('notif', {
  onNotif:   (cb) => ipcRenderer.on('notif',        (_, data) => cb(data)),
  getUiLang: () => ipcRenderer.invoke('get-ui-lang'),
  onUiLang: (cb) => ipcRenderer.on('ui-lang', (_, l) => cb(l)),
  onDismiss: (cb) => ipcRenderer.on('notif-dismiss', () => cb()),
})
