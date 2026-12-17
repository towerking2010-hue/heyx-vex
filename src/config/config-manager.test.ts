import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { ConfigManager } from './config-manager';

const directories: string[] = [];
function makeConfigPath() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'heyvex-config-'));
  directories.push(directory);
  return path.join(directory, 'config.json');
}
afterEach(() => directories.splice(0).forEach(directory => fs.rmSync(directory, { recursive: true, force: true })));

describe('ConfigManager', () => {
  it('persists and reloads provider keys', () => {
    const configPath = makeConfigPath();
    const manager = new ConfigManager(configPath);
    manager.addKey({ id: 'test-key', provider: 'openai', key: 'test-secret', quota: 0, used: 0, enabled: true, priority: 1 });
    const stored = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (process.platform === 'win32') {
      expect(stored.__heyvexEncrypted).toBe('aes-256-gcm-dpapi-v1');
      expect(JSON.stringify(stored)).not.toContain('test-secret');
    } else {
      expect(stored.apiKeys.some((key: any) => key.key === 'test-secret')).toBe(true);
    }
    const reloaded = new ConfigManager(configPath);
    expect(reloaded.getKeyById('test-key')?.key).toBe('test-secret');
  });

  it('round-trips local private data through the platform data vault', () => {
    const manager = new ConfigManager(makeConfigPath());
    const value = 'private conversation text';
    const encoded = manager.encodeLocalData(value);
    if (process.platform === 'win32') expect(encoded).not.toContain(value);
    else expect(encoded).toBe(value);
    expect(manager.decodeLocalData(encoded)).toBe(value);
  });

  it('increments usage without losing provider configuration', () => {
    const configPath = makeConfigPath();
    const manager = new ConfigManager(configPath);
    manager.addKey({ id: 'usage-key', provider: 'google', key: 'secret', quota: 0, used: 0, enabled: true, priority: 1 });
    manager.incrementUsage('usage-key');
    const reloaded = new ConfigManager(configPath);
    expect(reloaded.getKeyById('usage-key')?.used).toBe(1);
    expect(reloaded.getConfig().providers.google.baseUrl).toContain('generativelanguage');
  });
});
