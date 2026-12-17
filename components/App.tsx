import React, { useState, useEffect } from 'react';
import { KeyManager } from '../types';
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
}

const App: React.FC = () => {
  const [keys, setKeys] = useState<KeyStatus[]>([]);
  const [config, setConfig] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showCharacter, setShowCharacter] = useState(true);

  // Keyboard shortcuts for Vex (non-conflicting combinations)
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      // Check if we're in an input field - only listen outside inputs
      const activeElement = document.activeElement;
      const isInInput = activeElement && (
        activeElement.tagName === 'INPUT' ||
        activeElement.tagName === 'TEXTAREA' ||
        activeElement.getContentEditable === 'true'
      );

      if (isInInput) return;

      // Alt+Shift+V to toggle Vex (instead of Ctrl+V)
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        setShowCharacter(prev => !prev);
      }
      // Alt+Shift+S to open settings (instead of Ctrl+S)
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setShowSettings(true);
      }
      // Esc to close settings
      if (e.key === 'Escape') {
        setShowSettings(false);
      }
      // F9 to toggle Vex (alternative)
      if (e.key === 'F9') {
        e.preventDefault();
        setShowCharacter(prev => !prev);
      }
      // F10 to open settings (alternative)
      if (e.key === 'F10') {
        e.preventDefault();
        setShowSettings(true);
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, []);

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, 3000);
    return () => clearInterval(interval);
  }, []);

  const fetchHealth = async () => {
    try {
      const response = await fetch('/api/health');
      const data = await response.json();
      setHealth(data);
      setKeys(data.keys || []);
      setConfig(data.config || {});
    } catch (error) {
      console.error('Failed to fetch health:', error);
    }
  };

  return (
    <div className="app">
      {/* Vex always in top-right corner */}
      {showCharacter && (
        <div className="vex-overlay">
          <AnimeCharacter
            enabled={config?.anime?.enabled ?? true}
            characterName={config?.anime?.characterName ?? 'Vex'}
            keys={keys}
            compact={true}
          />
          <div className="vex-hotkey">
            <kbd>Alt</kbd>+<kbd>Shift+V</kbd> to hide
          </div>
        </div>
      )}

      <header className="header">
        <h1>
          <span className="hey-vex">Hey Vex!</span>
        </h1>
        <p className="subtitle">AI API Key Rotation Proxy</p>
        <button className="settings-btn" onClick={() => setShowSettings(true)}>
          ⚙️ Settings
        </button>
      </header>

      <main className="main">
        <section className="dashboard">
          <h2>Key Management</h2>
          <KeyManagerComponent keys={keys} onKeyUpdate={fetchHealth} />
        </section>
      </main>

      {showSettings && (
        <SettingsComponent
          onClose={() => setShowSettings(false)}
          config={config}
          onSave={fetchHealth}
        />
      )}
    </div>
  );
};

export default App;