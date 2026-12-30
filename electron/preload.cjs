const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ontorageDesktop', {
  isDesktop: true,
  getInfo: () => ipcRenderer.invoke('desktop:get-info'),
  checkForUpdates: () => ipcRenderer.invoke('desktop:check-updates'),
  installUpdate: () => ipcRenderer.invoke('desktop:install-update'),
  onUpdateStatus: (callback) => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('desktop:update-status', listener);
    return () => ipcRenderer.removeListener('desktop:update-status', listener);
  },
  onToggleOntAi: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('desktop:toggle-ont-ai', listener);
    return () => ipcRenderer.removeListener('desktop:toggle-ont-ai', listener);
  },
});
