import React, { useEffect, useRef, useState } from 'react';
import './Pill.css';
import AnimeCharacter from './AnimeCharacter';
import VrmCharacter from './VrmCharacter';

interface Health {
  status: 'ok' | 'offline';
  keys?: Array<{ id: string; provider: string; enabled: boolean; configured: boolean; health: string; quotaRemaining: number; priority: number }>;
}

interface RecentConversation {
  id: string;
  title: string;
  messageCount: number;
}

const VexMark: React.FC = () => (
  <span className="vex-pill-mark" aria-hidden="true">
    <svg viewBox="0 0 32 32" className="vex-pill-avatar">
      <path d="M5 14 3 4 12 9 M27 14 29 4 20 9" fill="#e99acb" stroke="#b86ac2" strokeWidth="1.5" strokeLinejoin="round"/>
      <path d="M6 15 Q6 6 16 6 Q26 6 26 15 L23 24 Q16 29 9 24Z" fill="#ffdfe8" stroke="#b86ac2" strokeWidth="1"/>
      <path d="M6 14 Q6 4 17 4 Q24 4 26 13 Q21 10 17 8 Q13 13 6 14" fill="#f5a1d2"/>
      <ellipse cx="12" cy="17" rx="2" ry="3" fill="#9360c5"/><ellipse cx="20" cy="17" rx="2" ry="3" fill="#9360c5"/>
      <circle cx="11.5" cy="16" r=".7" fill="white"/><circle cx="19.5" cy="16" r=".7" fill="white"/>
      <path d="M14 22 Q16 24 18 22" fill="none" stroke="#bb7896" strokeWidth="1.2" strokeLinecap="round"/>
    </svg>
  </span>
);

const Pill: React.FC = () => {
  const [expanded, setExpanded] = useState(false);
  const [health, setHealth] = useState<Health>({ status: 'offline', keys: [] });
  const [recent, setRecent] = useState<RecentConversation[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const collapseTimer = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const resize = (next: boolean) => {
    setExpanded(next);
    window.heyvex.setCompanionExpanded(next);
  };

  const expand = () => {
    if (collapseTimer.current !== null) window.clearTimeout(collapseTimer.current);
    collapseTimer.current = null;
    if (!expanded) resize(true);
  };

  const scheduleCollapse = () => {
    if (collapseTimer.current !== null) window.clearTimeout(collapseTimer.current);
    collapseTimer.current = window.setTimeout(() => {
      resize(false);
      collapseTimer.current = null;
    }, 650);
  };

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const [healthResponse, historyResponse] = await Promise.all([
          fetch('/api/health'),
          fetch('/api/conversations')
        ]);
        if (healthResponse.ok && active) setHealth(await healthResponse.json());
        if (historyResponse.ok && active) setRecent((await historyResponse.json()).slice(0, 3));
      } catch {
        if (active) setHealth({ status: 'offline', keys: [] });
      }
    };
    void refresh();
    const interval = window.setInterval(() => void refresh(), 7000);
    return () => {
      active = false;
      window.clearInterval(interval);
      if (collapseTimer.current !== null) window.clearTimeout(collapseTimer.current);
    };
  }, []);

  useEffect(() => {
    if (expanded) {
      const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(focusTimer);
    }
  }, [expanded]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const prompt = draft.trim();
    if (!prompt || busy) return;
    setBusy(true);
    window.heyvex.sendQuickPrompt(prompt);
    setDraft('');
    window.setTimeout(() => setBusy(false), 350);
    resize(false);
  };

  const keys = health.keys || [];
  const available = keys.filter(key => key.enabled && key.configured && key.health !== 'exhausted').length;

  return (
    <main
      className={`vex-pill-root ${expanded ? 'is-expanded' : 'is-compact'}`}
      onMouseEnter={expand}
      onMouseLeave={scheduleCollapse}
      onFocusCapture={expand}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) scheduleCollapse();
      }}
    >
      {!expanded ? (
        <button className="vex-pill-compact" onClick={() => resize(true)} aria-label="Open Vex quick panel" aria-expanded="false">
          <VexMark />
          <span className="vex-pill-name">VEX</span>
          <span className="vex-pill-status">{health.status === 'ok' ? 'READY' : 'OFFLINE'}</span>
          <span className="vex-pill-equalizer" aria-hidden="true"><i /><i /><i /><i /></span>
        </button>
      ) : (
        <section className="vex-pill-panel" aria-label="Vex quick workspace">
          <header className="vex-pill-header">
            <div className="vex-pill-brand">
              <span className="vex-pill-mark"><span /></span>
              <div><strong>VEX</strong><small>{health.status === 'ok' ? 'At your service' : 'Gateway offline'}</small></div>
            </div>
            <div className="vex-pill-header-actions">
              <span className={`vex-pill-live ${health.status}`}>{health.status === 'ok' ? '● Online' : '● Offline'}</span>
              <button type="button" onClick={() => window.heyvex.showWorkspace()} title="Open full workspace" aria-label="Open full workspace">↗</button>
              <button type="button" onClick={() => resize(false)} title="Collapse Vex" aria-label="Collapse Vex">⌃</button>
            </div>
          </header>
          <div className="vex-pill-greeting">
            <VrmCharacter fallback={<AnimeCharacter enabled={true} characterName="Vex-chan" keys={keys} compact />} />
            <div><strong>I'm here.</strong><span>What are we tackling today?</span></div>
          </div>
          <form className="vex-pill-compose" onSubmit={submit}>
            <input
              ref={inputRef}
              value={draft}
              onChange={event => setDraft(event.target.value)}
              placeholder="Ask Vex anything…"
              maxLength={4000}
              aria-label="Ask Vex"
            />
            <button type="submit" disabled={!draft.trim() || busy} aria-label="Send to Vex">↑</button>
          </form>
          <div className="vex-pill-shortcuts">
            <button type="button" onClick={() => window.heyvex.showWorkspace()}>◎ Screen tools</button>
            <button type="button" onClick={() => window.heyvex.showWorkspace()}>Open workspace ↗</button>
            <span>{available} provider key{available === 1 ? '' : 's'} ready</span>
          </div>
          <div className="vex-pill-recent">
            <div className="vex-pill-section-title">RECENT</div>
            {recent.length === 0
              ? <p>No conversations yet. Start with a question above.</p>
              : recent.map(item => (
                <button type="button" key={item.id} onClick={() => window.heyvex.openConversation(item.id)}>
                  <span>{item.title}</span><small>{item.messageCount} messages</small>
                </button>
              ))}
          </div>
          <footer className="vex-pill-footer"><span>Alt + Shift + V</span><span>HeyVex · {available ? 'Ready' : 'Add a provider key in workspace'}</span></footer>
        </section>
      )}
    </main>
  );
};

export default Pill;
