import React, { useState, useEffect, useCallback } from 'react';
import KeyManagerComponent from './KeyManager';
import SettingsComponent from './Settings';
import AnimeCharacter from './AnimeCharacter';
import Companion from './Companion';
import './App.css';

const App: React.FC = () => {
  const [keys, setKeys] = useState<any[]>([]);
  const [config, setConfig] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showCharacter, setShowCharacter] = useState(true);

  const fetchHealth = useCallback(async () => {
    try {
      const response = await fetch('/api/health');
      if (!response.ok) throw new Error(`Gateway returned ${response.status}`);
      const data = await response.json();
      setHealth(data);
      setKeys(data.keys || []);
      setConfig(data.config || {});
    } catch (error) {
      setHealth({ status: 'offline', error: error instanceof Error ? error.message : 'Gateway unavailable' });
    }
  }, []);

  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (['INPUT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable);
      if (typing) return;
      if (event.altKey && event.shiftKey && event.key.toLowerCase() === 'v') {
        event.preventDefault();
        setShowCharacter(value => !value);
      }
      if (event.altKey && event.shiftKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        setShowSettings(true);
      }
      if (event.key === 'Escape') setShowSettings(false);
    };
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, []);

  useEffect(() => {
    void fetchHealth();
    const interval = window.setInterval(() => void fetchHealth(), 5000);
    return () => window.clearInterval(interval);
  }, [fetchHealth]);

  if (new URLSearchParams(window.location.search).get('surface') === 'companion') return <Companion />;

  return (
    <div className="app">
      {showCharacter && (
        <div className="vex-overlay">
          <AnimeCharacter enabled={config?.anime?.enabled ?? true} characterName={config?.anime?.characterName ?? 'Vex'} keys={keys} compact />
          <div className="vex-hotkey"><kbd>Alt</kbd>+<kbd>Shift+V</kbd> to hide</div>
        </div>
      )}
      <header className="header">
        <h1><span className="hey-vex">Hey Vex!</span></h1>
        <p className="subtitle">Desktop companion foundation</p>
        <button className="settings-btn" onClick={() => setShowSettings(true)}>Settings</button>
      </header>
      <main className="main">
        <section className="dashboard">
          <h2>Provider keys</h2>
          <KeyManagerComponent keys={keys} onKeyUpdate={fetchHealth} />
          <p className="gateway-status" role="status">
            Gateway: {health?.status === 'ok' ? 'Connected' : 'Not connected'}
          </p>
        </section>
      </main>
      {showSettings && <SettingsComponent onClose={() => setShowSettings(false)} config={config} onSave={fetchHealth} />}
    </div>
  );
};

export default App;
