import { KeyManager } from './key-manager';
import { OpenAIProvider } from './providers/openai';
import { AnthropicProvider } from './providers/anthropic';
import { GoogleProvider } from './providers/google';
import { FrellmapiProvider } from './providers/frellmapi';
import { Config, ProxyRequest, ProxyResponse, ApiKey } from '../types';

export class ProxyRouter {
  private keyManager: KeyManager;
  private onUsage?: (keyId: string, count: number) => void;
  private providers: {
    openai: OpenAIProvider;
    anthropic: AnthropicProvider;
    google: GoogleProvider;
    frellmapi: FrellmapiProvider;
  };

  constructor(config: Config, onUsage?: (keyId: string, count: number) => void) {
    this.keyManager = new KeyManager(config.apiKeys);
    this.onUsage = onUsage;
    this.providers = {
      openai: new OpenAIProvider(config),
      anthropic: new AnthropicProvider(config),
      google: new GoogleProvider(config),
      frellmapi: new FrellmapiProvider(config)
    };
  }

  async route(request: ProxyRequest, config: Config): Promise<ProxyResponse> {
    const failover = config.failover;
    const maxAttempts = Math.max(1, Math.min(10, failover.retryAttempts || 3));
    let attempt = 0;
    let lastUsedKey: ApiKey | null = null;
    let fallbackUsed = false;

    while (attempt < maxAttempts) {
      let key = this.keyManager.getNextKey(request.provider);
      if (lastUsedKey && key?.id === lastUsedKey.id) {
        key = this.keyManager.findFallbackKey(request.provider, lastUsedKey.id);
      }

      if (!key) {
        if (config.frellmapi.enabled && config.frellmapi.apiKey && request.provider !== 'frellmapi') {
          const fallbackKey = {
            id: 'frellmapi', provider: 'frellmapi', key: config.frellmapi.apiKey,
            quota: 0, used: 0, enabled: true, health: 'healthy', priority: 100
          } as ApiKey;
          const response = await this.providers.frellmapi.proxy(request, fallbackKey);
          return { ...response, fallbackUsed: true };
        }
        throw Object.assign(new Error(`No available keys for provider: ${request.provider}`), { status: 503 });
      }

      try {
        const response = await this.routeWithKey(request, key);
        if (this.onUsage) this.onUsage(key.id, 1);
        else this.keyManager.incrementUsage(key.id, 1);
        return { ...response, fallbackUsed };
      } catch (error) {
        const err = error as Error & { status?: number };
        if (err.status === 429 || err.status === 503) {
          this.keyManager.markExhausted(key.id);
          lastUsedKey = key;
          fallbackUsed = true;
          attempt += 1;
          if (attempt < maxAttempts && failover.fallbackDelayMs > 0) {
            await new Promise(resolve => setTimeout(resolve, Math.min(failover.fallbackDelayMs, 5000)));
          }
          continue;
        }
        throw error;
      }
    }
    throw Object.assign(new Error(`Failed to route request after ${attempt} attempts`), { status: 503 });
  }

  private async routeWithKey(request: ProxyRequest, key: ApiKey): Promise<ProxyResponse> {
    const provider = this.providers[request.provider as keyof typeof this.providers];
    if (!provider) throw Object.assign(new Error(`Provider not found: ${request.provider}`), { status: 400 });
    return provider.proxy(request, key);
  }

  getKeyManager(): KeyManager {
    return this.keyManager;
  }

  getProviders() {
    return this.providers;
  }

  async testKey(apiKey: ApiKey): Promise<boolean> {
    const provider = this.providers[apiKey.provider as keyof typeof this.providers];
    return provider && typeof provider.testKey === 'function' ? provider.testKey(apiKey) : false;
  }
}