'use strict';

const { contextBridge, ipcRenderer, webUtils } = require('electron');

function subscribe(channel, callback) {
  const listener = (_event, payload) => {
    try {
      callback(payload);
    } catch (err) {
      console.error(`[preload] listener for ${channel} failed`, err);
    }
  };
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('nyanko', {
  engineState: () => ipcRenderer.invoke('engine:state'),
  restartEngine: () => ipcRenderer.invoke('engine:restart'),
  request: (req) => ipcRenderer.invoke('api:request', req),
  appInfo: () => ipcRenderer.invoke('app:info'),
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),
  openDataDir: () => ipcRenderer.invoke('app:open-data-dir'),
  openEngineLog: () => ipcRenderer.invoke('app:open-engine-log'),
  onEngineState: (cb) => subscribe('engine:state', cb),
  onStatus: (cb) => subscribe('engine:status', cb),
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file) || '';
    } catch {
      return '';
    }
  },
});
