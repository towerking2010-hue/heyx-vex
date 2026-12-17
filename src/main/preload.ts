import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('heyvex', {
  hideCompanion: () => ipcRenderer.send('heyvex:hide-companion'),
  showWorkspace: () => ipcRenderer.send('heyvex:show-workspace'),
  toggleCompanion: () => ipcRenderer.send('heyvex:toggle-companion'),
  captureScreen: () => ipcRenderer.invoke('heyvex:capture-screen') as Promise<{ dataUrl: string; displayName: string; imageWidth: number; imageHeight: number; displayWidth: number; displayHeight: number }>,
  enableComputerControl: () => ipcRenderer.invoke('heyvex:enable-computer-control') as Promise<{ enabled: boolean }>,
  disableComputerControl: () => ipcRenderer.invoke('heyvex:disable-computer-control') as Promise<{ enabled: boolean }>,
  runComputerAction: (action: unknown) => ipcRenderer.invoke('heyvex:computer-action', action) as Promise<{ approved: boolean; reason?: string }>,
  onComputerControlStopped: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on('heyvex:computer-control-stopped', listener);
    return () => ipcRenderer.removeListener('heyvex:computer-control-stopped', listener);
  },
  getVersion: () => ipcRenderer.invoke('heyvex:version') as Promise<string>
});
