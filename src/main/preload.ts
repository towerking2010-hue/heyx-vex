import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('heyvex', {
  hideCompanion: () => ipcRenderer.send('heyvex:hide-companion'),
  showWorkspace: () => ipcRenderer.send('heyvex:show-workspace'),
  toggleCompanion: () => ipcRenderer.send('heyvex:toggle-companion'),
  captureScreen: () => ipcRenderer.invoke('heyvex:capture-screen') as Promise<{ dataUrl: string; displayName: string }>,
  getVersion: () => ipcRenderer.invoke('heyvex:version') as Promise<string>
});
