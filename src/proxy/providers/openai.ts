import axios, { AxiosInstance } from 'axios';
import { ApiKey, ProxyRequest, ProxyResponse, Config } from '../../types';

export class OpenAIProvider {
  private client: AxiosInstance;
  private config: Config;

  constructor(config: Config) {
    this.config = config;
    this.client = axios.create({
      baseURL: config.providers.openai.baseUrl || 'https://api.openai.com/v1',
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 60000,
    });

    this.client.interceptors.request.use((config) => {
      config.headers = config.headers || {};
      config.headers['User-Agent'] = 'HeyVex/1.0';
      return config;
    });
  }

  async proxy(request: ProxyRequest, apiKey: ApiKey): Promise<ProxyResponse> {
    const startTime = Date.now();

    try {
      const headers: Record<string, string> = {
        ...request.headers,
        ...(apiKey.key.startsWith('sk-') ? { Authorization: `Bearer ${apiKey.key}` } : {}),
      };

      const response = await this.client({
        method: request.method,
        url: request.endpoint,
        headers,
        data: request.body,
        params: request.params,
      });

      return {
        status: response.status,
        headers: Object.fromEntries(Object.entries(response.headers).map(([name, value]) => [name, String(value)])),
        data: response.data,
        usedKey: apiKey.id,
        fallbackUsed: false,
        latencyMs: Date.now() - startTime,
      };
    } catch (error: any) {
      return this.handleError(error, apiKey);
    }
  }

  private handleError(error: any, apiKey: ApiKey): ProxyResponse {
    const startTime = Date.now();

    // Check for quota exhaustion signs
    if (error.response?.status === 429) {
      return {
        status: 429,
        headers: {},
        data: {
          error: 'Rate limit exceeded',
          message: 'Quota exhausted, switching to fallback key',
        },
        usedKey: apiKey.id,
        fallbackUsed: true,
        latencyMs: Date.now() - startTime,
      };
    }

    if (error.code === 'ECONNABORTED') {
      return {
        status: 504,
        headers: {},
        data: {
          error: 'Request timeout',
          message: 'Request timed out, will retry with fallback key',
        },
        usedKey: apiKey.id,
        fallbackUsed: true,
        latencyMs: Date.now() - startTime,
      };
    }

    return {
      status: error.response?.status || 500,
      headers: {},
      data: error.response?.data || { error: 'Internal error' },
      usedKey: apiKey.id,
      fallbackUsed: false,
      latencyMs: Date.now() - startTime,
    };
  }

  async testKey(apiKey: ApiKey): Promise<boolean> {
    try {
      const response = await this.client.get('/models', {
        headers: { Authorization: `Bearer ${apiKey.key}` },
        timeout: 5000,
      });
      return response.status === 200;
    } catch {
      return false;
    }
  }
}