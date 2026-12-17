import axios, { AxiosInstance } from 'axios';
import { ApiKey, ProxyRequest, ProxyResponse, Config, FrellmapiConfig } from '../../types';

export class FrellmapiProvider {
  private client: AxiosInstance;
  private config: Config;
  private frellmapiConfig: FrellmapiConfig;

  constructor(config: Config) {
    this.config = config;
    this.frellmapiConfig = config.frellmapi;
    this.client = axios.create({
      baseURL: 'https://api.frellmapi.com/v1',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': '',
      },
      timeout: 60000,
    });

    this.client.interceptors.request.use((config) => {
      config.headers = config.headers || {};
      config.headers['User-Agent'] = 'HeyVex/1.0';
      if (this.frellmapiConfig.apiKey) {
        config.headers['x-api-key'] = this.frellmapiConfig.apiKey;
      }
      return config;
    });
  }

  async proxy(request: ProxyRequest, apiKey: ApiKey): Promise<ProxyResponse> {
    const startTime = Date.now();

    try {
      const response = await this.client({
        method: request.method,
        url: request.endpoint,
        headers: {
          ...request.headers,
          'x-api-key': this.frellmapiConfig.apiKey,
        },
        data: request.body,
        params: request.params,
      });

      return {
        status: response.status,
        headers: Object.fromEntries(Object.entries(response.headers).map(([name, value]) => [name, String(value)])),
        data: response.data,
        usedKey: 'frellmapi',
        fallbackUsed: false,
        latencyMs: Date.now() - startTime,
      };
    } catch (error: any) {
      return this.handleError(error, apiKey);
    }
  }

  private handleError(error: any, apiKey: ApiKey): ProxyResponse {
    const startTime = Date.now();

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

    return {
      status: error.response?.status || 500,
      headers: {},
      data: error.response?.data || { error: 'Internal error' },
      usedKey: apiKey.id,
      fallbackUsed: false,
      latencyMs: Date.now() - startTime,
    };
  }

  /**
   * Get available providers from Frellmapi
   */
  async getAvailableProviders(): Promise<string[]> {
    if (!this.frellmapiConfig.enabled || !this.frellmapiConfig.apiKey) {
      return [];
    }

    try {
      const response = await this.client.get('/providers');
      return response.data.providers || [];
    } catch {
      return this.frellmapiConfig.providers || [];
    }
  }
}