export interface ApiKey {
  id: string;
  provider: 'openai' | 'anthropic' | 'google' | 'frellmapi';
  key: string;
  quota: number;
  used: number;
  enabled: boolean;
  lastUsed?: string;
  health?: 'healthy' | 'exhausted' | 'error' | 'rotating';
  priority: number;
}

export interface ProviderConfig {
  enabled: boolean;
  baseUrl?: string;
  headers?: Record<string, string>;
}

export interface FrellmapiConfig {
  enabled: boolean;
  apiKey: string;
  providers?: string[];
}

export interface Config {
  apiKeys: ApiKey[];
  providers: {
    openai: ProviderConfig;
    anthropic: ProviderConfig;
    google: ProviderConfig;
  };
  frellmapi: FrellmapiConfig;
  port: number;
  shortcut: string;
  anime: { enabled: boolean; characterName: string };
  failover: { autoRotate: boolean; retryAttempts: number; fallbackDelayMs: number };
}

export interface ProxyRequest {
  provider: 'openai' | 'anthropic' | 'google' | 'frellmapi';
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers: Record<string, string>;
  body?: unknown;
  params?: Record<string, string>;
}

export interface ProxyResponse {
  status: number;
  headers: Record<string, string>;
  data: unknown;
  usedKey: string;
  fallbackUsed: boolean;
  latencyMs: number;
}

export interface UsageStats {
  provider: string;
  totalRequests: number;
  totalTokens: number;
  totalKb: number;
  errors: number;
  keyUsage: Record<string, number>;
}

export interface KeyStatus {
  id: string;
  provider: string;
  health: string;
  enabled: boolean;
  quotaRemaining: number;
  priority: number;
  lastUsed: string | null;
  configured: boolean;
}
