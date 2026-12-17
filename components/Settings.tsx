import React, { useState } from 'react';
import { Config } from '../types';

interface SettingsProps {
  onClose: () => void;
  config: Config | null;
  onSave: () => void;
}

const Settings: React.FC<SettingsProps> = ({ onClose, config, onSave }) => {
  const [animeEnabled, setAnimeEnabled] = useState(true);
  const [characterName, setCharacterName] = useState('Vex');
  const [port, setPort] = useState(8080);
  const [frellmapiEnabled, setFrellmapiEnabled] = useState(false);
  const [frellmapiApiKey, setFrellmapiApiKey] = useState('');

  const handleSave = async () => {
    try {
      await fetch('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anime: {
            enabled: animeEnabled,
            characterName,
          },
          port,
          frellmapi: {
            enabled: frellmapiEnabled,
            apiKey: frellmapiApiKey,
          },
        }),
      });
      onSave();
      onClose();
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  };

  const addKey = () => {
    // Open key input modal
    alert('Add Key functionality would open here');
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="settings-modal" onClick={e => e.stopPropagation()}>
        <h2>Settings</h2>

        <div className="settings-section">
          <h3>Anime Character</h3>

          <div className="setting-control">
            <label>
              <input
                type="checkbox"
                checked={animeEnabled}
                onChange={e => setAnimeEnabled(e.target.checked)}
              />
              Enable Anime Character
            </label>
          </div>

          <div className="setting-control">
            <label>Character Name:</label>
            <input
              type="text"
              value={characterName}
              onChange={e => setCharacterName(e.target.value)}
              placeholder="Vex"
            />
          </div>
        </div>

        <div className="settings-section">
          <h3>Key Rotation</h3>

          <div className="setting-control">
            <label>
              <input
                type="checkbox"
                checked={frellmapiEnabled}
                onChange={e => setFrellmapiEnabled(e.target.checked)}
              />
              Enable Frellmapi Fallback
            </label>
          </div>

          {frellmapiEnabled && (
            <div className="setting-control">
              <label>Frellmapi API Key:</label>
              <input
                type="password"
                value={frellmapiApiKey}
                onChange={e => setFrellmapiApiKey(e.target.value)}
                placeholder="Enter your Frellmapi key"
              />
            </div>
          )}

          <button className="add-key-btn" onClick={addKey}>
            + Add API Key
          </button>
        </div>

        <div className="settings-section">
          <h3>Server</h3>

          <div className="setting-control">
            <label>Port:</label>
            <input
              type="number"
              value={port}
              onChange={e => setPort(parseInt(e.target.value) || 8080)}
              min={1}
              max={65535}
            />
          </div>
        </div>

        <div className="settings-actions">
          <button className="cancel-btn" onClick={onClose}>
            Cancel
          </button>
          <button className="save-btn" onClick={handleSave}>
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
};

export default Settings;