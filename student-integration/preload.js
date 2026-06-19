import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('proctorApi', {
  getScreenSource: () => ipcRenderer.invoke('get-screen-source'),
});
