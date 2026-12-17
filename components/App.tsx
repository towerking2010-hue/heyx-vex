import React, { useState, useEffect, useCallback } from 'react';
import KeyManagerComponent from './KeyManager';
import SettingsComponent from './Settings';
import Companion from './Companion';
import Pill from './Pill';
import Overlay from './Overlay';
import ChatWorkspace from './ChatWorkspace';
import AgentWorkbench from './AgentWorkbench';
import Connectors from './Connectors';
import './App.css';

const App: React.FC = () => {
  const [keys, setKeys] = useState<any[]>([]);
  const [config, setConfig] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'providers' | 'agents' | 'connectors'>('chat');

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
    void fetchHealth();
    const interval = window.setInterval(() => void fetchHealth(), 5000);
    return () => window.clearInterval(interval);
  }, [fetchHealth]);

  useEffect(() => {
    const removePromptListener = window.heyvex.onQuickPrompt(() => setActiveTab('chat'));
    const removeConversationListener = window.heyvex.onOpenConversation(() => setActiveTab('chat'));
    return () => { removePromptListener(); removeConversationListener(); };
  }, []);

  const surface = new URLSearchParams(window.location.search).get('surface');
  if (surface === 'overlay') return <Overlay />;
  if (surface === 'companion') return <Companion />;
  if (surface === 'pill') return <Pill />;

  return (
    <div className="app">
      <header className="header">
        <h1><span className="hey-vex">Hey Vex!</span></h1>
        <p className="subtitle">Desktop companion foundation</p>
        <div className="header-actions"><button className="settings-btn" onClick={() => window.heyvex.toggleCompanion()}>Show Vex</button><button className="settings-btn" onClick={() => setShowSettings(true)}>Settings</button></div>
      </header>
      <nav className="workspace-tabs" aria-label="Workspace sections">
        <button className={activeTab === 'chat' ? 'active' : ''} onClick={() => setActiveTab('chat')}>Chat</button>
        <button className={activeTab === 'providers' ? 'active' : ''} onClick={() => setActiveTab('providers')}>Providers & keys</button>
        <button className={activeTab === 'agents' ? 'active' : ''} onClick={() => setActiveTab('agents')}>Agents & memory</button>
        <button className={activeTab === 'connectors' ? 'active' : ''} onClick={() => setActiveTab('connectors')}>Connectors</button>
      </nav>
      <main className="main">
        <div style={{ display: activeTab === 'chat' ? 'block' : 'none' }}>
          <ChatWorkspace keys={keys} onOpenSettings={() => setShowSettings(true)} />
        </div>
        {activeTab === 'agents' && <AgentWorkbench />}
        {activeTab === 'connectors' && <Connectors />}
        {activeTab === 'providers' && (
          <section className="dashboard">
            <h2>Provider keys</h2>
            <KeyManagerComponent keys={keys} onKeyUpdate={fetchHealth} />
            <p className="gateway-status" role="status">
              Gateway: {health?.status === 'ok' ? 'Connected' : 'Not connected'}
            </p>
          </section>
        )}
      </main>
      {showSettings && <SettingsComponent onClose={() => setShowSettings(false)} config={config} onSave={fetchHealth} />}
    </div>
  );
};

export default App;
