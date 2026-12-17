import React, { useState, useEffect, useCallback } from 'react';
import KeyManagerComponent from './KeyManager';
import SettingsComponent from './Settings';
import AnimeCharacter from './AnimeCharacter';
import './App.css';

interface KeyStatus {
  id: string;
  provider: string;
  health: string;
  quotaRemaining: number;
  priority: number;
  enabled: boolean;
}

const App: React.FC = () => {
  const [keys, setKeys] = useState<KeyStatus[]>([]);
  const [config, setConfig] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showCharacter, setShowCharacter] = useState(true);

  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;
      if (event.altKey && event.shiftKey && event.key.toLowerCase() === 'v') {
        event.preventDefault();
        setShowCharacter(previous => !previous);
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

  const fetchHealth = useCallback(async () => {
    try {
      const response = await fetch('/api/health');
      if (!response.ok) throw new Error('Gateway health request failed.');
      const data = await response.json();
      setHealth(data);
      setKeys(data.keys || []);
      setConfig(data.config || null);
    } catch (error) {
      console.error('Failed to fetch health:', error);
      setHealth({ status: 'offline' });
    }
  }, []);

  useEffect(() => {
    void fetchHealth();
    const interval = window.setInterval(() => void fetchHealth(), 5000);
    return () => window.clearInterval(interval);
  }, [fetchHealth]);

  return (
    <div className="app">
      {showCharacter && (
        <div className="vex-overlay">
          <AnimeCharacter
            enabled={config?.anime?.enabled ?? true}
            characterName={config?.anime?.characterName ?? 'Vex'}
            keys={keys}
            compact={true}
          />
          <div className="vex-hotkey"><kbd>Alt</kbd> + <kbd>Shift + V</kbd> to hide</div>
        </div>
      )}
      <header className="header">
        <h1><span className="hey-vex">Hey Vex!</span></h1>
        <p className="subtitle">Your desktop AI companion</p>
        <button className="settings-btn" onClick={() => setShowSettings(true)}>⚙️ Settings</button>
      </header>
      <main className="main">
        <section className="dashboard">
          <h2>Gateway &amp; API keys</h2>
          {health?.status === 'offline' && <p role="alert">The local gateway is not responding.</p>}
          <KeyManagerComponent keys={keys} onKeyUpdate={fetchHealth} />
        </section>
      </main>
      {showSettings && (
        <SettingsComponent onClose={() => setShowSettings(false)} config={config} onSave={fetchHealth} />
      )}
    </div>
  );
};

export default App;