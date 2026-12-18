const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mask', {
  onChange: callback => ipcRenderer.on('mask:state', (_event, state) => callback(state)),
  onPick: callback => ipcRenderer.on('mask:pick', () => callback()),
  action: (name, value) => ipcRenderer.send('mask:action', name, value)
});
