import React, { useState } from 'react';
import type { KeyStatus } from '../src/types';

interface KeyManagerProps {
  keys: KeyStatus[];
  onKeyUpdate: () => void;
}

const KeyManager: React.FC<KeyManagerProps> = ({ keys, onKeyUpdate }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newPriority, setNewPriority] = useState<number>(1);

  const updatePriority = async (id: string, priority: number) => {
    try {
      await fetch(`/api/keys/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priority }),
      });
      onKeyUpdate();
    } catch (error) {
      console.error('Failed to update key:', error);
    }
  };

  const toggleKey = async (id: string, enabled: boolean) => {
    try {
      await fetch(`/api/keys/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      onKeyUpdate();
    } catch (error) {
      console.error('Failed to toggle key:', error);
    }
  };

  const getHealthColor = (health: string) => {
    switch (health) {
      case 'healthy': return '#22c55e';
      case 'exhausted': return '#ef4444';
      case 'error': return '#f97316';
      case 'rotating': return '#3b82f6';
      default: return '#6b7280';
    }
  };

  const getHealthIcon = (health: string) => {
    switch (health) {
      case 'healthy': return '✓';
      case 'exhausted': return '⚠';
      case 'error': return '✗';
      case 'rotating': return '🔄';
      default: return '?';
    }
  };

  return (
    <div className="key-manager">
      <div className="key-grid">
        {keys.map((key) => (
          <div key={key.id} className="key-card">
            <div className="key-header">
              <span className={`health-indicator ${key.health}`}>
                {key.health === 'exhausted' ? (
                  <span className="pulse">⚠</span>
                ) : (
                  getHealthIcon(key.health)
                )}
              </span>
              <div>
                <h3>{key.provider.toUpperCase()}</h3>
                <p className="key-id">ID: {key.id.slice(0, 8)}...</p>
              </div>
            </div>

            <div className="key-body">
              <div className="key-stat">
                <span className="stat-label">Quota Remaining</span>
                <span className="stat-value">{key.quotaRemaining < 0 ? 'Unlimited' : Math.max(0, key.quotaRemaining)}</span>
              </div>

              <div className="priority-control">
                <span>Priority:</span>
                <select
                  value={key.priority}
                  onChange={(e) => updatePriority(key.id, parseInt(e.target.value))}
                >
                  <option value={1}>1 (Primary)</option>
                  <option value={2}>2 (Fallback)</option>
                  <option value={3}>3 (Backup)</option>
                  <option value={4}>4 (Low)</option>
                </select>
              </div>
            </div>

            <div className="key-footer">
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={key.enabled}
                  onChange={(e) => toggleKey(key.id, e.target.checked)}
                />
                <span className="slider"></span>
                {key.enabled ? 'Enabled' : 'Disabled'}
              </label>
            </div>
          </div>
        ))}
      </div>

      {keys.length === 0 && (
        <div className="empty-state">
          <h3>No keys configured</h3>
          <p>Add your API keys in Settings to get started.</p>
        </div>
      )}
    </div>
  );
};

export default KeyManager;