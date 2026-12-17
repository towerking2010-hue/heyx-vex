import type { DesktopAnnotation, OverlayAnnotation } from './annotations';

export {};

declare global {
  interface Window {
    heyvex: {
      hideCompanion: () => void;
      showWorkspace: () => void;
      toggleCompanion: () => void;
      captureScreen: () => Promise<{ dataUrl: string; displayName: string; imageWidth: number; imageHeight: number; displayWidth: number; displayHeight: number }>;
      enableComputerControl: () => Promise<{ enabled: boolean }>;
      disableComputerControl: () => Promise<{ enabled: boolean }>;
      runComputerAction: (action: unknown) => Promise<{ approved: boolean; reason?: string }>;
      showAnnotations: (annotations: DesktopAnnotation[]) => void;
      clearAnnotations: () => void;
      onAnnotations: (callback: (annotations: OverlayAnnotation[]) => void) => () => void;
      sendQuickPrompt: (prompt: string) => void;
      openConversation: (id: string) => void;
      onQuickPrompt: (callback: (prompt: string) => void) => () => void;
      onOpenConversation: (callback: (id: string) => void) => () => void;
      onComputerControlStopped: (callback: () => void) => () => void;
      getVersion: () => Promise<string>;
    };
  }
}
