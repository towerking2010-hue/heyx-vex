import React from 'react';
import { KeyStatus } from '../types';

interface KeyManagerProps {
  keys: KeyStatus[];
  onKeyUpdate: () => void;
}

const KeyManager: React.FC<KeyManagerProps> = ({ keys, onKeyUpdate }) => {
  const updateKey = async (id: string, updates: Record<string, unknown>) => {
    try {
      const response = await fetch(`/api/keys/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (!response.ok) throw new Error('Key update failed.');
      onKeyUpdate();
    } catch (error) {
      console.error('Failed to update key:', error);
    }
  };

  const healthIcon = (health: string) => {
    switch (health) {
      case 'healthy': return '✓';
      case 'exhausted': return '⚠';
      case 'error': return '!';
      default: return '•';
    }
  };

  return (
    <div className="key-manager">
      <div className="key-grid">
        {keys.map(key => (
          <div key={key.id} className="key-card">
            <div className="key-header">
              <span className={`health-indicator ${key.health}`}>{healthIcon(key.health)}</span>
              <div>
                <h3>{key.provider.toUpperCase()}</h3>
                <p className="key-id">ID: {key.id.slice(0, 12)}</p>
              </div>
            </div>
            <div className="key-body">
              <div className="key-stat">
                <span className="stat-label">Quota remaining</span>
                <span className="stat-value">{key.quotaRemaining > 0 ? key.quotaRemaining : 'Not tracked'}</span>
              </div>
              <div className="priority-control">
                <label htmlFor={`priority-${key.id}`}>Priority</label>
                <select id={`priority-${key.id}`} value={key.priority} onChange={event => updateKey(key.id, { priority: Number(event.target.value) })}>
                  <option value={1}>1 — Highest</option>
                  <option value={2}>2 — High</option>
                  <option value={3}>3 — Normal</option>
                  <option value={4}>4 — Low</option>
                </select>
              </div>
            </div>
            <div className="key-footer">
              <label className="toggle-switch">
                <input type="checkbox" checked={key.enabled} onChange={event => updateKey(key.id, { enabled: event.target.checked })} />
                <span className="slider"></span>
                {key.enabled ? 'Enabled' : 'Disabled'}
              </label>
            </div>
          </div>
        ))}
      </div>
      {keys.length === 0 && (
        <div className="empty-state">
          <h3>No API keys configured</h3>
          <p>Add a provider key in Settings to connect HeyVex to an AI service.</p>
        </div>
      )}
    </div>
  );
};

export default KeyManager;