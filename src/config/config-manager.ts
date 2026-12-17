import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { Config } from '../types';

const DEFAULT_CONFIG: Config = {
  apiKeys: [
    { id: 'default-openai', provider: 'openai', key: '', quota: 0, used: 0, enabled: true, priority: 1 },
    { id: 'default-anthropic', provider: 'anthropic', key: '', quota: 0, used: 0, enabled: true, priority: 1 },
    { id: 'default-google', provider: 'google', key: '', quota: 0, used: 0, enabled: true, priority: 1 }
  ],
  providers: {
    openai: { enabled: true, baseUrl: 'https://api.openai.com/v1' },
    anthropic: { enabled: true, baseUrl: 'https://api.anthropic.com' },
    google: { enabled: true, baseUrl: 'https://generativelanguage.googleapis.com/v1beta' }
  },
  frellmapi: { enabled: false, apiKey: '', providers: [] },
  port: 8080,
  shortcut: 'Alt+Shift+V',
  anime: { enabled: true, characterName: 'Vex-chan' },
  failover: { autoRotate: true, retryAttempts: 3, fallbackDelayMs: 150 }
};

const ENCRYPTED_FORMAT = 'aes-256-gcm-dpapi-v1';

function protectForCurrentWindowsUser(value: string): string {
  const script = "Add-Type -AssemblyName System.Security; " +
    "$plain=[Text.Encoding]::UTF8.GetBytes([Console]::In.ReadToEnd().Trim()); " +
    "$protected=[System.Security.Cryptography.ProtectedData]::Protect($plain, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser); " +
    "[Console]::Write([Convert]::ToBase64String($protected))";
  return execFileSync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], {
    input: value,
    encoding: 'utf8', windowsHide: true, timeout: 10000, maxBuffer: 1024 * 1024
  }).trim();
}

function unprotectForCurrentWindowsUser(value: string): string {
  const script = "Add-Type -AssemblyName System.Security; " +
    "$protected=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()); " +
    "$plain=[System.Security.Cryptography.ProtectedData]::Unprotect($protected, $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser); " +
    "[Console]::Write([Convert]::ToBase64String($plain))";
  const decoded = execFileSync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], {
    input: value,
    encoding: 'utf8', windowsHide: true, timeout: 10000, maxBuffer: 1024 * 1024
  }).trim();
  return Buffer.from(decoded, 'base64').toString('utf8');
}

export class ConfigManager {
  private config: Config;
  private configPath: string;
  private encryptionKey: Buffer | null = null;
  private needsEncryptionMigration = false;

  constructor(configPath = './data/config.json') {
    this.configPath = configPath;
    this.config = this.loadConfig();
    if (this.needsEncryptionMigration) this.saveConfig();
  }

  private getEncryptionKey(createIfMissing: boolean): Buffer {
    if (this.encryptionKey) return this.encryptionKey;
    if (process.platform !== 'win32') throw new Error('Windows DPAPI encryption is unavailable on this platform.');

    const keyPath = this.configPath + '.key.dpapi';
    if (fs.existsSync(keyPath)) {
      const protectedKey = fs.readFileSync(keyPath, 'utf8');
      const key = Buffer.from(unprotectForCurrentWindowsUser(protectedKey), 'base64');
      if (key.length !== 32) throw new Error('The HeyVex encryption key is invalid.');
      this.encryptionKey = key;
      return key;
    }

    if (!createIfMissing) throw new Error('The HeyVex DPAPI key file is missing.');
    const key = randomBytes(32);
    const directory = path.dirname(keyPath);
    fs.mkdirSync(directory, { recursive: true });
    const temporaryPath = keyPath + '.tmp';
    fs.writeFileSync(temporaryPath, protectForCurrentWindowsUser(key.toString('base64')), { mode: 0o600 });
    fs.renameSync(temporaryPath, keyPath);
    this.encryptionKey = key;
    return key;
  }

  private encryptConfig(plainText: string): object {
    const key = this.getEncryptionKey(true);
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    return {
      __heyvexEncrypted: ENCRYPTED_FORMAT,
      iv: iv.toString('base64'),
      tag: cipher.getAuthTag().toString('base64'),
      payload: encrypted.toString('base64')
    };
  }

  private decryptConfig(envelope: Record<string, string>): string {
    try {
      if (process.platform !== 'win32') throw new Error('This encrypted configuration belongs to a Windows user account.');
      const key = this.getEncryptionKey(false);
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(envelope.iv, 'base64'));
      decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
      return Buffer.concat([
        decipher.update(Buffer.from(envelope.payload, 'base64')),
        decipher.final()
      ]).toString('utf8');
    } catch (error) {
      const failure = new Error('HeyVex could not decrypt its local configuration. The Windows user account or DPAPI key may have changed; the encrypted file was left untouched.');
      (failure as Error & { code?: string }).code = 'HEYVEX_CONFIG_DECRYPTION_FAILED';
      (failure as Error & { cause?: unknown }).cause = error;
      throw failure;
    }
  }

  private loadConfig(): Config {
    try {
      if (!fs.existsSync(this.configPath)) return structuredClone(DEFAULT_CONFIG);
      const raw = JSON.parse(fs.readFileSync(this.configPath, 'utf8')) as Record<string, any>;
      let loaded: Partial<Config>;
      if (raw.__heyvexEncrypted) {
        if (raw.__heyvexEncrypted !== ENCRYPTED_FORMAT) {
          const failure = new Error('Unsupported HeyVex encrypted configuration format.');
          (failure as Error & { code?: string }).code = 'HEYVEX_CONFIG_DECRYPTION_FAILED';
          throw failure;
        }
        loaded = JSON.parse(this.decryptConfig(raw)) as Partial<Config>;
      } else {
        loaded = raw as Partial<Config>;
        if (process.platform === 'win32') this.needsEncryptionMigration = true;
      }
      return {
        ...structuredClone(DEFAULT_CONFIG),
        ...loaded,
        apiKeys: Array.isArray(loaded.apiKeys) ? loaded.apiKeys : structuredClone(DEFAULT_CONFIG.apiKeys),
        providers: { ...DEFAULT_CONFIG.providers, ...loaded.providers },
        frellmapi: { ...DEFAULT_CONFIG.frellmapi, ...loaded.frellmapi },
        anime: { ...DEFAULT_CONFIG.anime, ...loaded.anime },
        failover: { ...DEFAULT_CONFIG.failover, ...loaded.failover }
      };
    } catch (error) {
      if ((error as Error & { code?: string }).code === 'HEYVEX_CONFIG_DECRYPTION_FAILED') throw error;
      console.error('Unable to read HeyVex configuration; defaults loaded.', error);
      return structuredClone(DEFAULT_CONFIG);
    }
  }

  private saveConfig(): void {
    const directory = path.dirname(this.configPath);
    fs.mkdirSync(directory, { recursive: true });
    const temporaryPath = this.configPath + '.tmp';
    const serialized = JSON.stringify(this.config, null, 2);
    const persisted = process.platform === 'win32'
      ? JSON.stringify(this.encryptConfig(serialized), null, 2)
      : serialized;
    fs.writeFileSync(temporaryPath, persisted, { mode: 0o600 });
    fs.renameSync(temporaryPath, this.configPath);
    this.needsEncryptionMigration = false;
  }

  encodeLocalData(plainText: string): string {
    return process.platform === 'win32' ? JSON.stringify(this.encryptConfig(plainText)) : plainText;
  }

  decodeLocalData(serialized: string): string {
    let envelope: Record<string, string>;
    try { envelope = JSON.parse(serialized) as Record<string, string>; }
    catch { return serialized; }
    if (!envelope || typeof envelope !== 'object' || !envelope.__heyvexEncrypted) return serialized;
    if (envelope.__heyvexEncrypted !== ENCRYPTED_FORMAT) throw new Error('Unsupported HeyVex local data encryption format.');
    return this.decryptConfig(envelope);
  }

  getConfig(): Config { return this.config; }

  getApiKeys(): Config['apiKeys'] {
    return this.config.apiKeys.filter(key => key.enabled);
  }

  getKeyById(id: string) {
    return this.config.apiKeys.find(key => key.id === id);
  }

  updateSettings(updates: Partial<Pick<Config, 'anime' | 'frellmapi' | 'failover' | 'port' | 'providers' | 'shortcut'>>): void {
    this.config = {
      ...this.config,
      ...updates,
      providers: updates.providers ? { ...this.config.providers, ...updates.providers } : this.config.providers,
      anime: updates.anime ? { ...this.config.anime, ...updates.anime } : this.config.anime,
      frellmapi: updates.frellmapi ? { ...this.config.frellmapi, ...updates.frellmapi } : this.config.frellmapi,
      failover: updates.failover ? { ...this.config.failover, ...updates.failover } : this.config.failover
    };
    this.saveConfig();
  }

  replaceProviders(providers: Config['providers']): void {
    this.config.providers = providers;
    this.saveConfig();
  }

  updateKey(id: string, updates: Partial<Config['apiKeys'][number]>): boolean {
    const key = this.getKeyById(id);
    if (!key) return false;
    Object.assign(key, updates);
    this.saveConfig();
    return true;
  }

  addKey(key: Config['apiKeys'][number]): void {
    this.config.apiKeys.push(key);
    this.saveConfig();
  }

  removeKey(id: string): boolean {
    const index = this.config.apiKeys.findIndex(key => key.id === id);
    if (index < 0) return false;
    this.config.apiKeys.splice(index, 1);
    this.saveConfig();
    return true;
  }

  incrementUsage(id: string, count = 1): void {
    const key = this.getKeyById(id);
    if (!key) return;
    key.used = (key.used || 0) + count;
    key.lastUsed = new Date().toISOString();
    this.saveConfig();
  }

  markHealthy(id: string, status: 'healthy' | 'exhausted' | 'error' = 'healthy'): void {
    const key = this.getKeyById(id);
    if (!key) return;
    key.health = status;
    this.saveConfig();
  }

  createDefaultConfig(): void {
    this.config = structuredClone(DEFAULT_CONFIG);
    this.saveConfig();
  }
}
