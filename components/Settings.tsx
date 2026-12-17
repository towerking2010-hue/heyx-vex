import React, { useEffect, useState } from 'react';
import { Config } from '../types';

interface SettingsProps {
  onClose: () => void;
  config: Config | null;
  onSave: () => void;
}

const Settings: React.FC<SettingsProps> = ({ onClose, config, onSave }) => {
  const [animeEnabled, setAnimeEnabled] = useState(true);
  const [characterName, setCharacterName] = useState('Vex');
  const [frellmapiEnabled, setFrellmapiEnabled] = useState(false);
  const [frellmapiApiKey, setFrellmapiApiKey] = useState('');
  const [provider, setProvider] = useState('openai');
  const [newApiKey, setNewApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!config) return;
    setAnimeEnabled(config.anime?.enabled ?? true);
    setCharacterName(config.anime?.characterName ?? 'Vex');
    setFrellmapiEnabled(config.frellmapi?.enabled ?? false);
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
          frellmapi: { enabled: frellmapiEnabled, apiKey: frellmapiApiKey || undefined }
        })
      });
      if (!response.ok) throw new Error('Settings could not be saved.');
      setMessage('Settings saved.');
      onSave();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const addKey = async () => {
    if (!newApiKey.trim()) {
      setMessage('Enter an API key first.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, key: newApiKey.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to add API key.');
      setNewApiKey('');
      setMessage('API key added.');
      onSave();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to add API key.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="settings-modal" onClick={event => event.stopPropagation()}>
        <h2>Settings</h2>
        <div className="settings-section">
          <h3>Vex companion</h3>
          <div className="setting-control">
            <label><input type="checkbox" checked={animeEnabled} onChange={event => setAnimeEnabled(event.target.checked)} /> Enable character</label>
          </div>
          <div className="setting-control">
            <label>Character name</label>
            <input value={characterName} maxLength={32} onChange={event => setCharacterName(event.target.value)} />
          </div>
        </div>
        <div className="settings-section">
          <h3>Provider keys</h3>
          <div className="setting-control">
            <label>Provider</label>
            <select value={provider} onChange={event => setProvider(event.target.value)}>
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
              <option value="google">Google Gemini</option>
              <option value="frellmapi">Frellmapi</option>
            </select>
          </div>
          <div className="setting-control">
            <label>API key</label>
            <input type="password" autoComplete="off" value={newApiKey} onChange={event => setNewApiKey(event.target.value)} placeholder="Paste provider API key" />
          </div>
          <button className="add-key-btn" disabled={saving} onClick={addKey}>Add API key</button>
        </div>
        <div className="settings-section">
          <h3>Frellmapi fallback</h3>
          <div className="setting-control">
            <label><input type="checkbox" checked={frellmapiEnabled} onChange={event => setFrellmapiEnabled(event.target.checked)} /> Enable Frellmapi fallback</label>
          </div>
          {frellmapiEnabled && (
            <div className="setting-control">
              <label>Frellmapi API key</label>
              <input type="password" autoComplete="off" value={frellmapiApiKey} onChange={event => setFrellmapiApiKey(event.target.value)} placeholder="Leave blank to keep the saved key" />
            </div>
          )}
        </div>
        {message && <p role="status">{message}</p>}
        <div className="settings-actions">
          <button className="cancel-btn" onClick={onClose}>Close</button>
          <button className="save-btn" disabled={saving} onClick={handleSave}>{saving ? 'Saving…' : 'Save settings'}</button>
        </div>
      </div>
    </div>
  );
};

export default Settings;