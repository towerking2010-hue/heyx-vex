import { ApiKey } from '../types';

export class KeyManager {
  private keys: ApiKey[];
  private currentIndex: Map<string, number>;

  constructor(keys: ApiKey[]) {
    this.keys = keys;
    this.currentIndex = new Map();
    keys.forEach(k => {
      this.currentIndex.set(k.provider, 0);
    });
  }

  /**
   * Get the next available key for a provider
   * Implements round-robin with health-aware rotation
   */
  getNextKey(provider: string): ApiKey | null {
    const providerKeys = this.keys
      .filter(k => k.provider === provider && k.enabled && k.health !== 'exhausted')
      .sort((a, b) => a.priority - b.priority);

    if (providerKeys.length === 0) {
      return null;
    }

    const currentIndex = this.currentIndex.get(provider) ?? 0;
    const nextIndex = currentIndex % providerKeys.length;
    this.currentIndex.set(provider, nextIndex + 1);

    return providerKeys[nextIndex];
  }

  /**
   * Find a healthy backup key when primary fails
   */
  findFallbackKey(provider: string, excludeKey?: string): ApiKey | null {
    const fallbackKeys = this.keys
      .filter(k =>
        k.provider === provider &&
        k.enabled &&
        k.health !== 'exhausted' &&
        k.id !== excludeKey
      )
      .sort((a, b) => a.priority - b.priority);

    return fallbackKeys.length > 0 ? fallbackKeys[0] : null;
  }

  /**
   * Mark a key as exhausted when quota is reached
   */
  markExhausted(keyId: string): void {
    const key = this.keys.find(k => k.id === keyId);
    if (key) {
      key.health = 'exhausted';
    }
  }

  /**
   * Mark a key as healthy again
   */
  markHealthy(keyId: string): void {
    const key = this.keys.find(k => k.id === keyId);
    if (key) {
      key.health = 'healthy';
    }
  }

  /**
   * Check if any key is available for a provider
   */
  hasAvailableKey(provider: string): boolean {
    return this.keys.some(k =>
      k.provider === provider &&
      k.enabled === true &&
      k.health !== 'exhausted'
    );
  }

  /**
   * Get all keys for a provider
   */
  getKeys(provider: string): ApiKey[] {
    return this.keys.filter(k => k.provider === provider);
  }

  /**
   * Get all keys sorted by priority
   */
  getAllKeysSorted(): ApiKey[] {
    return [...this.keys].sort((a, b) => {
      // Primary sort: enabled vs disabled
      if (a.enabled !== b.enabled) {
        return a.enabled ? -1 : 1;
      }
      // Secondary sort: exhaustion status
      if (a.health === 'exhausted' && b.health !== 'exhausted') return 1;
      if (b.health === 'exhausted' && a.health !== 'exhausted') return -1;
      // Tertiary sort: priority
      return b.priority - a.priority;
    });
  }

  /**
   * Get status of all keys
   */
  getStatus(): { id: string; provider: string; health: string; quotaRemaining: number }[] {
    return this.keys.map(k => ({
      id: k.id,
      provider: k.provider,
      health: k.health || 'healthy',
      quotaRemaining: Math.max(0, (k.quota || 0) - (k.used || 0)),
    }));
  }

  /**
   * Reset all keys (useful for testing)
   */
  reset(): void {
    this.keys.forEach(k => {
      k.used = 0;
      k.health = 'healthy';
    });
  }
}