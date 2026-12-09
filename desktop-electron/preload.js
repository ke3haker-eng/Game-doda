const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('DesktopBridge', {
  startLanServer: (port) => ipcRenderer.invoke('lan:start', port),
  stopLanServer: () => ipcRenderer.invoke('lan:stop')
});
