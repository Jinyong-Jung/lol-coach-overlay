const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('battleLog', {
  onData:             (cb)      => ipcRenderer.on('log-data', (_, data) => cb(data)),
  getUiLang: () => ipcRenderer.invoke('get-ui-lang'),
  onUiLang: (cb) => ipcRenderer.on('ui-lang', (_, l) => cb(l)),
  onTab:              (cb)      => ipcRenderer.on('log-tab', (_, tab) => cb(tab)),
  close:              ()        => ipcRenderer.send('close-battle-log'),
  deleteEntry:        (date)    => ipcRenderer.invoke('delete-log-entry', date),
  clearAll:           ()        => ipcRenderer.invoke('clear-all-logs'),
  setRange:           (r)       => ipcRenderer.invoke('set-trends-range', r),
  recommendChampions: (refresh) => ipcRenderer.invoke('ai-trends-recommend', !!refresh),
  swapRecommended:    (payload) => ipcRenderer.invoke('ai-trends-swap', payload),
  resetSkippedRecs:   ()        => ipcRenderer.invoke('ai-trends-reset-skipped'),
  fitHeight:          (height)  => ipcRenderer.send('fit-battle-log-height', height),
  windowResizeStart: (edge, x, y) => ipcRenderer.send('window-resize-start', edge, x, y),
  windowResizeMove:  (x, y)       => ipcRenderer.send('window-resize-move', x, y),
  windowResizeEnd:   ()           => ipcRenderer.send('window-resize-end'),
})
