import React, { useEffect, useState } from 'react';
import type { Config } from '../src/types';

interface SettingsProps {
  onClose: () => void;
  config: { anime?: Partial<Config['anime']>; frellmapi?: { enabled?: boolean; configured?: boolean }; providers?: { openai?: { baseUrl?: string } }; shortcut?: string } | null;
  onSave: () => void;
}

const Settings: React.FC<SettingsProps> = ({ onClose, config, onSave }) => {
  const [animeEnabled, setAnimeEnabled] = useState(true);
  const [characterName, setCharacterName] = useState('Vex-chan');
  const [frellmapiEnabled, setFrellmapiEnabled] = useState(false);
  const [frellmapiApiKey, setFrellmapiApiKey] = useState('');
  const [provider, setProvider] = useState<'openai' | 'anthropic' | 'google'>('openai');
  const [compatibleBaseUrl, setCompatibleBaseUrl] = useState('https://api.openai.com/v1');
  const [apiKey, setApiKey] = useState('');
  const [shortcut, setShortcut] = useState('Alt+Shift+V');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAnimeEnabled(config?.anime?.enabled ?? true);
    setCharacterName(config?.anime?.characterName ?? 'Vex-chan');
    setFrellmapiEnabled(config?.frellmapi?.enabled ?? false);
    setCompatibleBaseUrl(config?.providers?.openai?.baseUrl || 'https://api.openai.com/v1');
    setShortcut(config?.shortcut || 'Alt+Shift+V');
  }, [config]);

  const handleSave = async () => {
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anime: { enabled: animeEnabled, characterName },
          frellmapi: { enabled: frellmapiEnabled, apiKey: frellmapiApiKey || undefined },
          providers: { openai: { baseUrl: compatibleBaseUrl.trim() } },
          shortcut
        })
      });
      if (!response.ok) throw new Error((await response.json()).error || 'Could not save settings');
      window.heyvex.setCompanionShortcut(shortcut);
      await onSave();
      setMessage('Settings saved.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleAddKey = async () => {
    setMessage('');
    if (!apiKey.trim()) {
      setMessage('Enter an API key first.');
      return;
    }
    try {
      const response = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, key: apiKey.trim() })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not add key');
      setApiKey('');
      await onSave();
      setMessage(`${provider} key added.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not add key');
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={event => event.stopPropagation()}>
        <h2 id="settings-title">Settings</h2>

        <div className="settings-section">
          <h3>Vex companion</h3>
          <div className="setting-control">
            <label><input type="checkbox" checked={animeEnabled} onChange={event => setAnimeEnabled(event.target.checked)} /> Enable character</label>
          </div>
          <div className="setting-control">
            <label htmlFor="character-name">Character name</label>
            <input id="character-name" type="text" value={characterName} maxLength={32} onChange={event => setCharacterName(event.target.value)} />
          </div>
        </div>

        <div className="settings-section">
          <h3>Floating pill</h3>
          <div className="setting-control">
            <label htmlFor="companion-shortcut">Summon / hide shortcut</label>
            <select id="companion-shortcut" value={shortcut} onChange={event => setShortcut(event.target.value)}>
              <option value="Alt+Shift+V">Alt + Shift + V (default)</option>
              <option value="Alt+Shift+Space">Alt + Shift + Space</option>
              <option value="Ctrl+Alt+V">Ctrl + Alt + V</option>
              <option value="Ctrl+Shift+Space">Ctrl + Shift + Space</option>
              <option value="F8">F8</option>
              <option value="F9">F9</option>
            </select>
            <small>Changes apply immediately after saving. If another app already owns the shortcut, HeyVex keeps the previous shortcut.</small>
          </div>
        </div>

        <div className="settings-section">
          <h3>AI provider keys</h3>
          <div className="setting-control">
            <label htmlFor="provider-select">Provider</label>
            <select id="provider-select" value={provider} onChange={event => setProvider(event.target.value as typeof provider)}>
              <option value="openai">OpenAI-compatible (OpenAI, OpenRouter, Groq, Together, local gateways…)</option>
              <option value="anthropic">Anthropic</option>
              <option value="google">Google Gemini</option>
            </select>
          </div>
          {provider === 'openai' && <div className="setting-control">
            <label htmlFor="compatible-base-url">Compatible API base URL</label>
            <input id="compatible-base-url" type="url" value={compatibleBaseUrl} onChange={event => setCompatibleBaseUrl(event.target.value)} placeholder="https://api.example.com/v1" />
            <small>Uses the OpenAI Chat Completions format and Bearer authentication. For local models, use an HTTP localhost URL.</small>
          </div>}
          <div className="setting-control">
            <label htmlFor="provider-key">API key</label>
            <input id="provider-key" type="password" autoComplete="off" value={apiKey} onChange={event => setApiKey(event.target.value)} placeholder="Paste your API key" />
          </div>
          <button className="add-key-btn" type="button" onClick={handleAddKey}>Add provider key</button>
        </div>

        <div className="settings-section">
          <h3>Frellmapi fallback</h3>
          <div className="setting-control">
            <label><input type="checkbox" checked={frellmapiEnabled} onChange={event => setFrellmapiEnabled(event.target.checked)} /> Enable fallback</label>
          </div>
          {frellmapiEnabled && (
            <div className="setting-control">
              <label htmlFor="frellmapi-key">Frellmapi API key</label>
              <input id="frellmapi-key" type="password" autoComplete="off" value={frellmapiApiKey} onChange={event => setFrellmapiApiKey(event.target.value)} placeholder={config?.frellmapi?.configured ? 'Leave blank to keep saved key' : 'Enter your Frellmapi key'} />
            </div>
          )}
        </div>

        {message && <p role="status" aria-live="polite">{message}</p>}
        <div className="settings-actions">
          <button className="cancel-btn" type="button" onClick={onClose}>Close</button>
          <button className="save-btn" type="button" disabled={saving} onClick={handleSave}>{saving ? 'Saving…' : 'Save settings'}</button>
        </div>
      </div>
    </div>
  );
};

export default Settings;
