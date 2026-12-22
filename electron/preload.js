const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("pakdarDesktop", {
  getInfo: () => ipcRenderer.invoke("desktop:info"),
  setServerUrl: (url) => ipcRenderer.invoke("desktop:setServer", url),
  useLocalServer: () => ipcRenderer.invoke("desktop:useLocal"),
});
