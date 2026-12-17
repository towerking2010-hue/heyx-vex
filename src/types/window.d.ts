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
      onComputerControlStopped: (callback: () => void) => () => void;
      getVersion: () => Promise<string>;
    };
  }
}
