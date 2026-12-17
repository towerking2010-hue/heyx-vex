import React, { useEffect, useState } from 'react';
import AnimeCharacter from './AnimeCharacter';
import './Companion.css';

interface CompanionHealth {
  status: 'ok' | 'offline';
  keys?: Array<{ id: string; provider: string; health: string; quotaRemaining: number; priority: number; enabled: boolean; configured: boolean }>;
  config?: { anime?: { enabled?: boolean; characterName?: string } };
}

const Companion: React.FC = () => {
  const [health, setHealth] = useState<CompanionHealth>({ status: 'offline', keys: [] });
  const [version, setVersion] = useState('');

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch('/api/health');
        if (!response.ok) throw new Error('Gateway unavailable');
        const data = await response.json();
        if (active) setHealth(data);
      } catch {
        if (active) setHealth({ status: 'offline', keys: [] });
      }
    };
    void refresh();
    const interval = window.setInterval(() => void refresh(), 8000);
    void window.heyvex.getVersion().then(value => { if (active) setVersion(value); }).catch(() => undefined);
    return () => { active = false; window.clearInterval(interval); };
  }, []);

  const keys = health.keys || [];
  const configuredKeys = keys.filter(key => key.enabled && key.configured && key.health !== 'exhausted').length;
  const character = health.config?.anime;

  return (
    <main className="companion-shell">
      <header className="companion-topbar">
        <div className="companion-brand"><span className="companion-orb" /> HeyVex</div>
        <button className="companion-icon-button" onClick={() => window.heyvex.hideCompanion()} aria-label="Hide companion" title="Hide companion">—</button>
      </header>
      <section className="companion-presence">
        <div className="companion-character">
          <AnimeCharacter enabled={character?.enabled ?? true} characterName={character?.characterName ?? 'Vex'} keys={keys} compact />
        </div>
        <h1>{character?.characterName || 'Vex'}</h1>
        <p>Your desktop companion</p>
        <div className={`companion-connection ${health.status}`}>
          <span />
          {health.status === 'ok' ? 'HeyVex is connected' : 'Waiting for local gateway'}
        </div>
      </section>
      <section className="companion-status">
        <div><span>Provider keys</span><strong>{keys.length}</strong></div>
        <div><span>Available</span><strong>{configuredKeys}</strong></div>
      </section>
      <button className="companion-workspace-button" onClick={() => window.heyvex.showWorkspace()}>
        Open HeyVex workspace <span aria-hidden="true">↗</span>
      </button>
      <footer className="companion-footer">
        <span>Alt + Shift + V to show or hide</span>
        {version && <span>v{version}</span>}
      </footer>
    </main>
  );
};

export default Companion;
