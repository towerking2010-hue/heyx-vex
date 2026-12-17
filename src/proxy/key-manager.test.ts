import { describe, expect, it } from 'vitest';
import { KeyManager } from './key-manager';
import { ApiKey } from '../types';

const makeKey = (id: string, priority = 1, enabled = true, keyValue = 'test-key'): ApiKey => ({
  id, provider: 'openai', key: keyValue, quota: 0, used: 0, enabled, priority, health: 'healthy'
});

describe('KeyManager', () => {
  it('rotates through enabled keys in priority order', () => {
    const manager = new KeyManager([makeKey('b', 2), makeKey('a', 1)]);
    expect(manager.getNextKey('openai')?.id).toBe('a');
    expect(manager.getNextKey('openai')?.id).toBe('b');
    expect(manager.getNextKey('openai')?.id).toBe('a');
  });

  it('does not select disabled, exhausted, or unconfigured keys', () => {
    const manager = new KeyManager([
      makeKey('disabled', 1, false),
      { ...makeKey('exhausted', 2), health: 'exhausted' },
      makeKey('empty', 3, true, '')
    ]);
    expect(manager.getNextKey('openai')).toBeNull();
  });

  it('tracks usage and last-used time', () => {
    const key = makeKey('one');
    const manager = new KeyManager([key]);
    manager.incrementUsage('one', 2);
    expect(key.used).toBe(2);
    expect(key.lastUsed).toBeTruthy();
  });
});