import fs from 'fs';
import path from 'path';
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
  anime: { enabled: true, characterName: 'Vex' },
  failover: { autoRotate: true, retryAttempts: 3, fallbackDelayMs: 150 }
};

export class ConfigManager {
  private config: Config;
  private configPath: string;

  constructor(configPath = './data/config.json') {
    this.configPath = configPath;
    this.config = this.loadConfig();
  }

  private loadConfig(): Config {
    try {
      if (!fs.existsSync(this.configPath)) return structuredClone(DEFAULT_CONFIG);
      const loaded = JSON.parse(fs.readFileSync(this.configPath, 'utf8')) as Partial<Config>;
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
      console.error('Unable to read HeyVex configuration; defaults loaded.', error);
      return structuredClone(DEFAULT_CONFIG);
    }
  }

  private saveConfig(): void {
    const directory = path.dirname(this.configPath);
    fs.mkdirSync(directory, { recursive: true });
    const temporaryPath = this.configPath + '.tmp';
    fs.writeFileSync(temporaryPath, JSON.stringify(this.config, null, 2), { mode: 0o600 });
    fs.renameSync(temporaryPath, this.configPath);
  }

  getConfig(): Config { return this.config; }

  getApiKeys(): Config['apiKeys'] {
    return this.config.apiKeys.filter(key => key.enabled);
  }

  getKeyById(id: string) {
    return this.config.apiKeys.find(key => key.id === id);
  }

  updateSettings(updates: Partial<Pick<Config, 'anime' | 'frellmapi' | 'failover' | 'port'>>): void {
    this.config = {
      ...this.config,
      ...updates,
      anime: updates.anime ? { ...this.config.anime, ...updates.anime } : this.config.anime,
      frellmapi: updates.frellmapi ? { ...this.config.frellmapi, ...updates.frellmapi } : this.config.frellmapi,
      failover: updates.failover ? { ...this.config.failover, ...updates.failover } : this.config.failover
    };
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
