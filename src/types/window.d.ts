export {};

declare global {
  interface Window {
    heyvex: {
      hideCompanion: () => void;
      showWorkspace: () => void;
      toggleCompanion: () => void;
      captureScreen: () => Promise<{ dataUrl: string; displayName: string }>;
      getVersion: () => Promise<string>;
    };
  }
}
