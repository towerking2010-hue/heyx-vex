import React, { useEffect, useState } from 'react';
import AnimeCharacter from './AnimeCharacter';
import VrmCharacter from './VrmCharacter';
import './Companion.css';

interface RecentConversation { id: string; title: string; messageCount: number; }

interface CompanionHealth {
  status: 'ok' | 'offline';
  keys?: Array<{ id: string; provider: string; health: string; quotaRemaining: number; priority: number; enabled: boolean; configured: boolean }>;
  config?: { anime?: { enabled?: boolean; characterName?: string } };
}

const Companion: React.FC = () => {
  const [health, setHealth] = useState<CompanionHealth>({ status: 'offline', keys: [] });
  const [version, setVersion] = useState('');
  const [quickPrompt, setQuickPrompt] = useState('');
  const [recentConversations, setRecentConversations] = useState<RecentConversation[]>([]);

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
      try {
        const historyResponse = await fetch('/api/conversations');
        if (historyResponse.ok && active) setRecentConversations((await historyResponse.json()).slice(0, 3));
      } catch {
        // Keep the last known recent-chat list if history is temporarily unavailable.
      }
    };
    void refresh();
    const interval = window.setInterval(() => void refresh(), 8000);
    void window.heyvex.getVersion().then(value => { if (active) setVersion(value); }).catch(() => undefined);
    return () => { active = false; window.clearInterval(interval); };
  }, []);

  const submitQuickPrompt = (event: React.FormEvent) => {
    event.preventDefault();
    const prompt = quickPrompt.trim();
    if (!prompt) return;
    window.heyvex.sendQuickPrompt(prompt);
    setQuickPrompt('');
  };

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
          <VrmCharacter fallback={<AnimeCharacter enabled={character?.enabled ?? true} characterName={character?.characterName ?? 'Vex-chan'} keys={keys} compact />} />
        </div>
        <h1>{character?.characterName || 'Vex-chan'}</h1>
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
      <form className="companion-quick-ask" onSubmit={submitQuickPrompt}>
        <label htmlFor="companion-prompt">Ask Vex</label>
        <div className="companion-quick-row">
          <input id="companion-prompt" value={quickPrompt} onChange={event => setQuickPrompt(event.target.value)} placeholder="What can I help with?" maxLength={4000} />
          <button type="submit" disabled={!quickPrompt.trim()} aria-label="Send prompt">↑</button>
        </div>
      </form>
      <section className="companion-recent">
        <div className="companion-recent-heading"><span>Recent chats</span><button onClick={() => window.heyvex.showWorkspace()}>View all</button></div>
        {recentConversations.length === 0
          ? <p className="companion-recent-empty">Your recent conversations will appear here.</p>
          : recentConversations.map(item => <button className="companion-recent-item" key={item.id} onClick={() => window.heyvex.openConversation(item.id)}><span>{item.title}</span><small>{item.messageCount} messages</small></button>)}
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
