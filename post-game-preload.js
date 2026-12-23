const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('postGame', {
  onData:          (cb) => ipcRenderer.on('post-game-data', (_, d) => cb(d)),
  getUiLang: () => ipcRenderer.invoke('get-ui-lang'),
  onUiLang: (cb) => ipcRenderer.on('ui-lang', (_, l) => cb(l)),
  aiAnalysis:      (prompt) => ipcRenderer.invoke('ai-postgame', prompt),
  close:           () => ipcRenderer.send('close-post-game'),
  saveLog:         (entry) => ipcRenderer.send('save-battle-log', entry),
  updateDeathTags: (payload) => ipcRenderer.invoke('update-death-tags', payload),
  openCoffee:      () => ipcRenderer.send('open-coffee'),
})
