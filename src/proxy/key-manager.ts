import { ApiKey } from '../types';

export class KeyManager {
  private keys: ApiKey[];
  private currentIndex = new Map<string, number>();

  constructor(keys: ApiKey[]) {
    this.keys = keys;
    this.resetIndexes();
  }

  replaceKeys(keys: ApiKey[]): void {
    this.keys = keys;
    this.resetIndexes();
  }

  private resetIndexes(): void {
    this.currentIndex.clear();
    this.keys.forEach(key => {
      if (!this.currentIndex.has(key.provider)) this.currentIndex.set(key.provider, 0);
    });
  }

  getNextKey(provider: string): ApiKey | null {
    const available = this.keys
      .filter(key => key.provider === provider && key.enabled && key.health !== 'exhausted' && Boolean(key.key) && (key.quota <= 0 || (key.used || 0) < key.quota))
      .sort((a, b) => a.priority - b.priority);
    if (!available.length) return null;
    const index = (this.currentIndex.get(provider) ?? 0) % available.length;
    this.currentIndex.set(provider, (index + 1) % available.length);
    return available[index];
  }

  findFallbackKey(provider: string, excludeKey?: string): ApiKey | null {
    return this.keys
      .filter(key => key.provider === provider && key.enabled && key.health !== 'exhausted' && Boolean(key.key) && (key.quota <= 0 || (key.used || 0) < key.quota) && key.id !== excludeKey)
      .sort((a, b) => a.priority - b.priority)[0] || null;
  }

  markExhausted(keyId: string): void {
    const key = this.keys.find(item => item.id === keyId);
    if (key) key.health = 'exhausted';
  }

  markHealthy(keyId: string): void {
    const key = this.keys.find(item => item.id === keyId);
    if (key) key.health = 'healthy';
  }

  getKeys(provider: string): ApiKey[] {
    return this.keys.filter(key => key.provider === provider);
  }

  getAllKeysSorted(): ApiKey[] {
    return [...this.keys].sort((a, b) => Number(b.enabled) - Number(a.enabled) || a.priority - b.priority);
  }

  getStatus() {
    return this.keys.map(key => ({
      id: key.id,
      provider: key.provider,
      health: key.quota > 0 && (key.used || 0) >= key.quota ? 'exhausted' : (key.health || 'healthy'),
      enabled: key.enabled,
      priority: key.priority,
      quotaRemaining: key.quota > 0 ? Math.max(0, key.quota - (key.used || 0)) : -1,
      lastUsed: key.lastUsed || null,
      configured: Boolean(key.key)
    }));
  }

  reset(): void {
    this.keys.forEach(key => { key.used = 0; key.health = 'healthy'; });
  }
}
