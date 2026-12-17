import fs from 'fs';
import path from 'path';
import { Config } from '../types';

const DEFAULT_CONFIG: Config = {
  apiKeys: [],
  providers: {
    openai: { enabled: true, baseUrl: 'https://api.openai.com/v1' },
    anthropic: { enabled: true, baseUrl: 'https://api.anthropic.com' },
    google: { enabled: true, baseUrl: 'https://generativelanguage.googleapis.com/v1beta' }
  },
  frellmapi: { enabled: false, apiKey: '', providers: [] },
  port: 8080,
  anime: { enabled: true, characterName: 'Vex' },
  failover: { autoRotate: true, retryAttempts: 3, fallbackDelayMs: 100 }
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
      if (fs.existsSync(this.configPath)) {
        const loaded = JSON.parse(fs.readFileSync(this.configPath, 'utf-8')) as Partial<Config>;
        return {
          ...DEFAULT_CONFIG,
          ...loaded,
          providers: { ...DEFAULT_CONFIG.providers, ...(loaded.providers || {}) },
          frellmapi: { ...DEFAULT_CONFIG.frellmapi, ...(loaded.frellmapi || {}) },
          anime: { ...DEFAULT_CONFIG.anime, ...(loaded.anime || {}) },
          failover: { ...DEFAULT_CONFIG.failover, ...(loaded.failover || {}) },
          apiKeys: Array.isArray(loaded.apiKeys) ? loaded.apiKeys : []
        };
      }
    } catch (error) {
      console.error('Unable to read HeyVex config; using defaults.', error);
    }
    return JSON.parse(JSON.stringify(DEFAULT_CONFIG)) as Config;
  }

  private saveConfig(): void {
    const dir = path.dirname(this.configPath);
    fs.mkdirSync(dir, { recursive: true });
    const temporaryPath = `${this.configPath}.tmp`;
    fs.writeFileSync(temporaryPath, JSON.stringify(this.config, null, 2), { mode: 0o600 });
    fs.renameSync(temporaryPath, this.configPath);
  }

  getConfig(): Config {
    return this.config;
  }

  getApiKeys(): Config['apiKeys'] {
    return this.config.apiKeys.filter(key => key.enabled);
  }

  getKeyById(id: string) {
    return this.config.apiKeys.find(key => key.id === id);
  }

  updateKey(id: string, updates: Partial<Config['apiKeys'][number]>) {
    const key = this.getKeyById(id);
    if (!key) return false;
    Object.assign(key, updates);
    this.saveConfig();
    return true;
  }

  addKey(key: Config['apiKeys'][number]) {
    this.config.apiKeys.push(key);
    this.saveConfig();
  }

  removeKey(id: string) {
    const index = this.config.apiKeys.findIndex(key => key.id === id);
    if (index < 0) return false;
    this.config.apiKeys.splice(index, 1);
    this.saveConfig();
    return true;
  }

  updateSettings(updates: Partial<Pick<Config, 'anime' | 'frellmapi' | 'failover'>>) {
    if (updates.anime) this.config.anime = { ...this.config.anime, ...updates.anime };
    if (updates.frellmapi) this.config.frellmapi = { ...this.config.frellmapi, ...updates.frellmapi };
    if (updates.failover) this.config.failover = { ...this.config.failover, ...updates.failover };
    this.saveConfig();
  }

  incrementUsage(id: string, count = 1) {
    const key = this.getKeyById(id);
    if (!key) return;
    key.used = (key.used || 0) + count;
    key.lastUsed = new Date().toISOString();
    this.saveConfig();
  }

  markHealthy(id: string, status: 'healthy' | 'exhausted' | 'error' = 'healthy') {
    const key = this.getKeyById(id);
    if (!key) return;
    key.health = status;
    this.saveConfig();
  }

  createDefaultConfig() {
    this.config = JSON.parse(JSON.stringify(DEFAULT_CONFIG)) as Config;
    this.saveConfig();
  }
}