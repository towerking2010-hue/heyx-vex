import { describe, expect, it } from 'vitest';
import { KeyManager } from './key-manager';
import type { ApiKey } from '../types';

const key = (id: string, priority = 1, enabled = true, value = 'test-key'): ApiKey => ({
  id, provider: 'openai', key: value, quota: 0, used: 0, enabled, priority, health: 'healthy'
});

describe('KeyManager', () => {
  it('selects configured keys in priority order and rotates fairly', () => {
    const manager = new KeyManager([key('backup', 2), key('primary', 1)]);
    expect(manager.getNextKey('openai')?.id).toBe('primary');
    expect(manager.getNextKey('openai')?.id).toBe('backup');
    expect(manager.getNextKey('openai')?.id).toBe('primary');
  });

  it('ignores disabled, exhausted, and empty keys', () => {
    const manager = new KeyManager([
      key('disabled', 1, false),
      { ...key('exhausted', 2), health: 'exhausted' },
      key('empty', 3, true, '')
    ]);
    expect(manager.getNextKey('openai')).toBeNull();
  });

  it('replaces keys after settings changes', () => {
    const manager = new KeyManager([key('first')]);
    manager.replaceKeys([key('second')]);
    expect(manager.getNextKey('openai')?.id).toBe('second');
  });

  it('finds a different fallback key', () => {
    const manager = new KeyManager([key('first', 1), key('second', 2)]);
    expect(manager.findFallbackKey('openai', 'first')?.id).toBe('second');
  });

  it('skips keys that have reached their configured quota', () => {
    const exhausted = { ...key('quota-key'), quota: 2, used: 2 };
    const available = { ...key('available-key'), quota: 2, used: 1 };
    const manager = new KeyManager([exhausted, available]);
    expect(manager.getNextKey('openai')?.id).toBe('available-key');
    expect(manager.getStatus().find(item => item.id === 'quota-key')?.health).toBe('exhausted');
  });

  it('reports zero-quota keys as unlimited', () => {
    const manager = new KeyManager([key('unlimited')]);
    expect(manager.getStatus()[0].quotaRemaining).toBe(-1);
  });

  it('does not leak key material in status output', () => {
    const manager = new KeyManager([key('private-key-id', 1, true, 'secret-value')]);
    expect(JSON.stringify(manager.getStatus())).not.toContain('secret-value');
  });
});
