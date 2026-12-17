import type { DesktopAnnotation, OverlayPayload } from './annotations';

export {};

declare global {
  interface Window {
    heyvex: {
      hideCompanion: () => void;
      setCompanionExpanded: (expanded: boolean) => void;
      showWorkspace: () => void;
      toggleCompanion: () => void;
      setCompanionExpanded: (expanded: boolean) => void;
      captureScreen: () => Promise<{ dataUrl: string; displayName: string; imageWidth: number; imageHeight: number; displayWidth: number; displayHeight: number }>;
      enableComputerControl: () => Promise<{ enabled: boolean }>;
      disableComputerControl: () => Promise<{ enabled: boolean }>;
      runComputerAction: (action: unknown) => Promise<{ approved: boolean; reason?: string }>;
      notifyOverlayReady: () => void;
      showAnnotations: (annotations: DesktopAnnotation[]) => Promise<{ shown: boolean; count: number }>;
      clearAnnotations: () => void;
      onAnnotations: (callback: (payload: OverlayPayload) => void) => () => void;
      sendQuickPrompt: (prompt: string) => void;
      openConversation: (id: string) => void;
      onQuickPrompt: (callback: (prompt: string) => void) => () => void;
      onOpenConversation: (callback: (id: string) => void) => () => void;
      onComputerControlStopped: (callback: () => void) => () => void;
      getVersion: () => Promise<string>;
    };
  }
}
