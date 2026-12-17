export {};

declare global {
  interface Window {
    heyvex: {
      hideCompanion: () => void;
      showWorkspace: () => void;
      toggleCompanion: () => void;
      getVersion: () => Promise<string>;
    };
  }
}
