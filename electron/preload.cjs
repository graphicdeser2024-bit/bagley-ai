const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bagleyDesktop', {
  isDesktop: true,
  getSystemStats: () => ipcRenderer.invoke('bagley:get-system-stats'),
  openExternal: (url) => ipcRenderer.invoke('bagley:open-external', url),
});
