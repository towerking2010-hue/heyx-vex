import { KeyManager } from './key-manager';
import { OpenAIProvider } from './providers/openai';
import { AnthropicProvider } from './providers/anthropic';
import { GoogleProvider } from './providers/google';
import { FrellmapiProvider } from './providers/frellmapi';
import { Config, ProxyRequest, ProxyResponse, ApiKey } from '../types';

type UsageCallback = (keyId: string, count: number) => void;

export class ProxyRouter {
  private keyManager: KeyManager;
  private providers: {
    openai: OpenAIProvider;
    anthropic: AnthropicProvider;
    google: GoogleProvider;
    frellmapi: FrellmapiProvider;
  };

  constructor(config: Config, private readonly onUsage?: UsageCallback) {
    this.keyManager = new KeyManager(config.apiKeys);
    this.providers = this.createProviders(config);
  }

  private createProviders(config: Config) {
    return {
      openai: new OpenAIProvider(config),
      anthropic: new AnthropicProvider(config),
      google: new GoogleProvider(config),
      frellmapi: new FrellmapiProvider(config)
    };
  }

  updateConfig(config: Config): void {
    this.keyManager.replaceKeys(config.apiKeys);
    this.providers = this.createProviders(config);
  }

  async route(request: ProxyRequest, config: Config): Promise<ProxyResponse> {
    this.updateConfig(config);
    const maxAttempts = Math.max(1, Math.min(10, config.failover.retryAttempts || 3));
    let attempt = 0;
    let fallbackUsed = false;

    while (attempt < maxAttempts) {
      const key = this.keyManager.getNextKey(request.provider);
      if (!key) {
        if (config.frellmapi.enabled && config.frellmapi.apiKey) {
          const fallbackKey: ApiKey = {
            id: 'frellmapi-fallback', provider: 'frellmapi', key: config.frellmapi.apiKey,
            quota: 0, used: 0, enabled: true, health: 'healthy', priority: 999
          };
          return { ...(await this.providers.frellmapi.proxy(request, fallbackKey)), fallbackUsed: true };
        }
        const error = new Error(`No configured, enabled keys for provider: ${request.provider}`) as Error & { status: number };
        error.status = 503;
        throw error;
      }

      const response = await this.routeWithKey(request, key);
      if (response.status === 429 || response.status === 503) {
        this.keyManager.markExhausted(key.id);
        fallbackUsed = true;
        attempt += 1;
        if (config.failover.fallbackDelayMs > 0) {
          await new Promise(resolve => setTimeout(resolve, Math.min(config.failover.fallbackDelayMs, 5000)));
        }
        continue;
      }

      if (response.status >= 200 && response.status < 400) this.onUsage?.(key.id, 1);
      return { ...response, fallbackUsed };
    }

    const error = new Error(`No healthy fallback key succeeded after ${attempt} attempts.`) as Error & { status: number };
    error.status = 503;
    throw error;
  }

  private async routeWithKey(request: ProxyRequest, key: ApiKey): Promise<ProxyResponse> {
    const provider = this.providers[request.provider as keyof typeof this.providers];
    if (!provider) {
      const error = new Error(`Provider not found: ${request.provider}`) as Error & { status: number };
      error.status = 400;
      throw error;
    }
    return provider.proxy(request, key);
  }

  getKeyManager(): KeyManager { return this.keyManager; }

  async testKey(apiKey: ApiKey): Promise<boolean> {
    const provider = this.providers[apiKey.provider as keyof typeof this.providers];
    if (!provider || !('testKey' in provider) || typeof provider.testKey !== 'function') return false;
    return provider.testKey(apiKey);
  }
}
