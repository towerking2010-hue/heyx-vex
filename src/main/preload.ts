import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopAnnotation, OverlayPayload } from '../types/annotations';

contextBridge.exposeInMainWorld('heyvex', {
  hideCompanion: () => ipcRenderer.send('heyvex:hide-companion'),
  setCompanionExpanded: (expanded: boolean) => ipcRenderer.send('heyvex:companion-expanded', expanded),
  showWorkspace: () => ipcRenderer.send('heyvex:show-workspace'),
  toggleCompanion: () => ipcRenderer.send('heyvex:toggle-companion'),
  setCompanionShortcut: (shortcut: string) => ipcRenderer.send('heyvex:set-companion-shortcut', shortcut),
  captureScreen: () => ipcRenderer.invoke('heyvex:capture-screen') as Promise<{ dataUrl: string; displayName: string; imageWidth: number; imageHeight: number; displayWidth: number; displayHeight: number }>,
  enableComputerControl: () => ipcRenderer.invoke('heyvex:enable-computer-control') as Promise<{ enabled: boolean }>,
  disableComputerControl: () => ipcRenderer.invoke('heyvex:disable-computer-control') as Promise<{ enabled: boolean }>,
  runComputerAction: (action: unknown) => ipcRenderer.invoke('heyvex:computer-action', action) as Promise<{ approved: boolean; reason?: string }>,
  notifyOverlayReady: () => ipcRenderer.send('heyvex:overlay-ready'),
  showAnnotations: (annotations: DesktopAnnotation[]) => ipcRenderer.invoke('heyvex:show-annotations', annotations),
  clearAnnotations: () => ipcRenderer.send('heyvex:clear-annotations'),
  onAnnotations: (callback: (payload: OverlayPayload) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: OverlayPayload) => callback(payload);
    ipcRenderer.on('heyvex:annotations', listener);
    return () => ipcRenderer.removeListener('heyvex:annotations', listener);
  },
  sendQuickPrompt: (prompt: string) => ipcRenderer.send('heyvex:quick-prompt', prompt),
  openConversation: (id: string) => ipcRenderer.send('heyvex:open-conversation', id),
  onQuickPrompt: (callback: (prompt: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, prompt: string) => callback(prompt);
    ipcRenderer.on('heyvex:quick-prompt', listener);
    return () => ipcRenderer.removeListener('heyvex:quick-prompt', listener);
  },
  onOpenConversation: (callback: (id: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, id: string) => callback(id);
    ipcRenderer.on('heyvex:open-conversation', listener);
    return () => ipcRenderer.removeListener('heyvex:open-conversation', listener);
  },
  onComputerControlStopped: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on('heyvex:computer-control-stopped', listener);
    return () => ipcRenderer.removeListener('heyvex:computer-control-stopped', listener);
  },
  getVersion: () => ipcRenderer.invoke('heyvex:version') as Promise<string>
});
