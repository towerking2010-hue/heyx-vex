import fs from 'fs';
import path from 'path';
import { Config } from '../types';

const DEFAULT_CONFIG: Config = {
  apiKeys: [
    {
      id: 'default-openai',
      provider: 'openai',
      key: '',
      quota: 100,
      used: 0,
      enabled: true,
      priority: 1,
    },
    {
      id: 'default-anthropic',
      provider: 'anthropic',
      key: '',
      quota: 100,
      used: 0,
      enabled: true,
      priority: 1,
    },
  ],
  providers: {
    openai: {
      enabled: true,
      baseUrl: 'https://api.openai.com/v1',
    },
    anthropic: {
      enabled: true,
      baseUrl: 'https://api.anthropic.com',
    },
    google: {
      enabled: true,
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    },
  },
  frellmapi: {
    enabled: false,
    apiKey: '',
  },
  port: 8080,
  anime: {
    enabled: true,
    characterName: 'Vex',
  },
  failover: {
    autoRotate: true,
    retryAttempts: 3,
    fallbackDelayMs: 100,
  },
};

export class ConfigManager {
  private config: Config;
  private configPath: string;

  constructor(configPath: string = './data/config.json') {
    this.configPath = configPath;
    this.config = this.loadConfig();
  }

  private loadConfig(): Config {
    try {
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf-8');
        const loadedConfig = JSON.parse(data) as Partial<Config>;
        return { ...DEFAULT_CONFIG, ...loadedConfig };
      }
    } catch (error) {
      console.error('Error loading config:', error);
    }
    return DEFAULT_CONFIG;
  }

  private saveConfig(): void {
    try {
      const dir = path.dirname(this.configPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2));
    } catch (error) {
      console.error('Error saving config:', error);
    }
  }

  getConfig(): Config {
    return this.config;
  }

  getApiKeys(): Config['apiKeys'] {
    return this.config.apiKeys.filter(k => k.enabled);
  }

  getKeyById(id: string) {
    return this.config.apiKeys.find(k => k.id === id);
  }

  updateKey(id: string, updates: Partial<Config['apiKeys'][number]>) {
    const key = this.config.apiKeys.find(k => k.id === id);
    if (key) {
      Object.assign(key, updates);
      this.saveConfig();
      return true;
    }
    return false;
  }

  addKey(key: Config['apiKeys'][number]) {
    this.config.apiKeys.push(key);
    this.saveConfig();
  }

  removeKey(id: string) {
    const index = this.config.apiKeys.findIndex(k => k.id === id);
    if (index !== -1) {
      this.config.apiKeys.splice(index, 1);
      this.saveConfig();
      return true;
    }
    return false;
  }

  incrementUsage(id: string, count: number = 1) {
    const key = this.config.apiKeys.find(k => k.id === id);
    if (key) {
      key.used = (key.used || 0) + count;
      key.lastUsed = new Date().toISOString();
      this.saveConfig();
    }
  }

  markHealthy(id: string, status: 'healthy' | 'exhausted' | 'error' = 'healthy') {
    const key = this.config.apiKeys.find(k => k.id === id);
    if (key) {
      key.health = status;
      this.saveConfig();
    }
  }

  createDefaultConfig() {
    fs.writeFileSync(this.configPath, JSON.stringify(DEFAULT_CONFIG, null, 2));
    this.config = DEFAULT_CONFIG;
  }
}