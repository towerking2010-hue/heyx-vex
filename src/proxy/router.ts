import { KeyManager } from './key-manager';
import { OpenAIProvider } from './providers/openai';
import { AnthropicProvider } from './providers/anthropic';
import { GoogleProvider } from './providers/google';
import { FrellmapiProvider } from './providers/frellmapi';
import { Config, ProxyRequest, ProxyResponse, ApiKey } from '../types';

export class ProxyRouter {
  private keyManager: KeyManager;
  private providers: {
    openai: OpenAIProvider;
    anthropic: AnthropicProvider;
    google: GoogleProvider;
    frellmapi: FrellmapiProvider;
  };

  constructor(config: Config) {
    this.keyManager = new KeyManager(config.apiKeys);

    this.providers = {
      openai: new OpenAIProvider(config),
      anthropic: new AnthropicProvider(config),
      google: new GoogleProvider(config),
      frellmapi: new FrellmapiProvider(config),
    };
  }

  async route(request: ProxyRequest, config: Config): Promise<ProxyResponse> {
    const failoverConfig = config.failover || {
      autoRotate: true,
      retryAttempts: 3,
      fallbackDelayMs: 100,
    };

    let attempt = 0;
    let lastUsedKey: ApiKey | null = null;
    let fallbackUsed = false;

    while (attempt < (failoverConfig.retryAttempts || 3)) {
      let key = this.keyManager.getNextKey(request.provider);

      // If primary key exhausted and auto-rotate enabled, try fallback
      if (lastUsedKey && key?.id === lastUsedKey.id) {
        const fallbackKey = this.keyManager.findFallbackKey(request.provider, lastUsedKey.id);
        if (!fallbackKey) {
          // No fallback available, mark current as exhausted
          this.keyManager.markExhausted(key.id);
          break;
        }
        key = fallbackKey;
        fallbackUsed = true;
      }

      if (!key) {
        // No keys available - try frellmapi as ultimate fallback
        if (config.frellmapi.enabled && config.frellmapi.apiKey) {
          try {
            const response = await this.providers.frellmapi.proxy(request, {
              id: 'frellmapi',
              provider: 'frellmapi',
              key: config.frellmapi.apiKey,
              quota: 0,
              used: 0,
              enabled: true,
              health: 'healthy',
              priority: 100,
            } as ApiKey);
            return { ...response, fallbackUsed: true };
          } catch {
            // Continue to next attempt
          }
        }

        throw new Error(`No available keys for provider: ${request.provider}`);
      }

      try {
        const response = await this.routeWithKey(request, key);

        // Update usage
        this.keyManager.incrementUsage(key.id, 1);

        return { ...response, fallbackUsed };
      } catch (error: any) {
        if (error.status === 429 || error.status === 503) {
          // Mark key as exhausted and try fallback
          this.keyManager.markExhausted(key.id);
          lastUsedKey = key;
          fallbackUsed = true;
          attempt++;

          // Small delay before retry
          await new Promise(resolve => setTimeout(resolve, config.failover.fallbackDelayMs || 100));
          continue;
        }

        throw error;
      }
    }

    throw new Error(`Failed to route request after ${attempt} attempts`);
  }

  private async routeWithKey(request: ProxyRequest, key: ApiKey): Promise<ProxyResponse> {
    const provider = this.providers[request.provider as keyof typeof this.providers];

    if (!provider) {
      throw new Error(`Provider not found: ${request.provider}`);
    }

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
    if (provider && typeof provider.testKey === 'function') {
      return provider.testKey(apiKey);
    }
    return false;
  }
}