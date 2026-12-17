import path from 'path';
import fs from 'fs';
import express from 'express';
import cors from 'cors';
import { ConfigManager } from './config/config-manager';
import { ProxyRouter } from './proxy/router';
import { Config, ProxyRequest } from './types';
import { ConversationStore } from './conversations/conversation-store';

const app = express();
const configPath = process.env.HEYVEX_CONFIG_PATH ||
  path.join(process.env.HEYVEX_USER_DATA || path.join(process.cwd(), 'data'), 'config.json');
const configManager = new ConfigManager(configPath);
const conversationStore = new ConversationStore(path.join(path.dirname(configPath), 'conversations.json'));
const router = new ProxyRouter(configManager.getConfig(), (id, count) => configManager.incrementUsage(id, count));

app.disable('x-powered-by');
app.use(cors({ origin: process.env.HEYVEX_ALLOWED_ORIGIN || 'http://127.0.0.1:3000' }));
app.use(express.json({ limit: '20mb' }));

function publicConfig() {
  const config = configManager.getConfig();
  return {
    port: config.port,
    anime: config.anime,
    failover: config.failover,
    frellmapi: { enabled: config.frellmapi.enabled, configured: Boolean(config.frellmapi.apiKey) },
    providers: Object.fromEntries(Object.entries(config.providers).map(([name, value]) => [name, { enabled: value.enabled, baseUrl: value.baseUrl }]))
  };
}

function forwardHeaders(headers: Record<string, unknown>): Record<string, string> {
  const blocked = new Set(['authorization', 'x-api-key', 'api-key', 'host', 'content-length', 'connection', 'cookie', 'set-cookie']);
  return Object.fromEntries(
    Object.entries(headers)
      .filter(([name, value]) => !blocked.has(name.toLowerCase()) && typeof value === 'string')
      .map(([name, value]) => [name, value as string])
  );
}

function refreshRouter(): void {
  router.updateConfig(configManager.getConfig());
}

async function proxyRequest(provider: ProxyRequest['provider'], req: express.Request, res: express.Response) {
  try {
    let endpoint = req.path.replace(new RegExp('^/' + provider + '/?'), '');
    const config = configManager.getConfig();
    const baseUrl = provider === 'frellmapi' ? 'https://api.frellmapi.com/v1' : config.providers[provider].baseUrl;
    const basePath = baseUrl ? new URL(baseUrl).pathname.replace(/\/+$/, '') : '';
    const versionPrefix = basePath.replace(/^\/+/, '');
    if (versionPrefix && endpoint.startsWith(versionPrefix + '/')) {
      endpoint = endpoint.slice(versionPrefix.length + 1);
    }
    const params = { ...req.query } as Record<string, string>;
    delete params.key;
    const request: ProxyRequest = {
      provider,
      endpoint,
      method: req.method as ProxyRequest['method'],
      headers: forwardHeaders(req.headers as Record<string, unknown>),
      body: req.body,
      params
    };
    const response = await router.route(request, configManager.getConfig());
    res.status(response.status).json(response.data);
  } catch (error) {
    const err = error as Error & { status?: number };
    res.status(err.status || 500).json({ error: err.message || 'Proxy request failed' });
  }
}

app.get('/api/health', (_req, res) => {
  refreshRouter();
  res.json({ status: 'ok', version: appVersion(), uptime: process.uptime(), keys: router.getKeyManager().getStatus(), config: publicConfig() });
});
app.get('/api/status', (_req, res) => {
  refreshRouter();
  res.json({ keys: router.getKeyManager().getStatus(), config: publicConfig() });
});
app.get('/api/config', (_req, res) => res.json(publicConfig()));
app.put('/api/config', (req, res) => {
  const updates = req.body || {};
  const safeUpdates: Partial<Pick<Config, 'anime' | 'frellmapi' | 'failover'>> = {};
  if (updates.anime && typeof updates.anime === 'object') {
    safeUpdates.anime = {
      enabled: Boolean(updates.anime.enabled),
      characterName: typeof updates.anime.characterName === 'string' ? updates.anime.characterName.slice(0, 32) : 'Vex'
    };
  }
  if (updates.frellmapi && typeof updates.frellmapi === 'object') {
    safeUpdates.frellmapi = {
      enabled: Boolean(updates.frellmapi.enabled),
      apiKey: typeof updates.frellmapi.apiKey === 'string' ? updates.frellmapi.apiKey.trim() : configManager.getConfig().frellmapi.apiKey,
      providers: configManager.getConfig().frellmapi.providers || []
    };
  }
  if (updates.failover && typeof updates.failover === 'object') {
    safeUpdates.failover = {
      autoRotate: updates.failover.autoRotate !== false,
      retryAttempts: Math.max(1, Math.min(10, Number(updates.failover.retryAttempts) || 3)),
      fallbackDelayMs: Math.max(0, Math.min(5000, Number(updates.failover.fallbackDelayMs) || 150))
    };
  }
  configManager.updateSettings(safeUpdates);
  refreshRouter();
  res.json({ message: 'Settings saved', config: publicConfig() });
});

app.get('/api/conversations', (_req, res) => {
  res.json(conversationStore.list());
});
app.post('/api/conversations', (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title : 'New chat';
  res.status(201).json(conversationStore.create(title));
});
app.get('/api/conversations/:id', (req, res) => {
  const conversation = conversationStore.get(req.params.id);
  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }
  res.json(conversation);
});
app.put('/api/conversations/:id', (req, res) => {
  try {
    const conversation = conversationStore.saveMessages(req.params.id, req.body?.messages || []);
    if (!conversation) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }
    res.json({ id: conversation.id, updatedAt: conversation.updatedAt, messageCount: conversation.messages.length });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid conversation data' });
  }
});
app.delete('/api/conversations/:id', (req, res) => {
  if (!conversationStore.delete(req.params.id)) {
    res.status(404).json({ error: 'Conversation not found' });
    return;
  }
  res.json({ deleted: true });
});

app.get('/api/keys', (_req, res) => {
  res.json(configManager.getConfig().apiKeys.map(({ key, ...safe }) => ({ ...safe, configured: Boolean(key) })));
});
app.post('/api/keys', (req, res) => {
  const { provider, key, quota = 0, enabled = true, priority = 1 } = req.body || {};
  if (!['openai', 'anthropic', 'google'].includes(provider) || typeof key !== 'string' || !key.trim()) {
    res.status(400).json({ error: 'A supported provider and non-empty API key are required.' });
    return;
  }
  const id = `${provider}-${Date.now().toString(36)}`;
  configManager.addKey({ id, provider, key: key.trim(), quota: Math.max(0, Number(quota) || 0), used: 0, enabled: Boolean(enabled), priority: Math.max(1, Number(priority) || 1), health: 'healthy' });
  refreshRouter();
  res.status(201).json({ id, provider, configured: true });
});
app.put('/api/keys/:id', (req, res) => {
  const updates: Partial<Config['apiKeys'][number]> = {};
  if (typeof req.body?.enabled === 'boolean') { updates.enabled = req.body.enabled; if (req.body.enabled) updates.health = 'healthy'; }
  if (Number.isInteger(req.body?.priority) && req.body.priority > 0) updates.priority = req.body.priority;
  if (typeof req.body?.key === 'string' && req.body.key.trim()) updates.key = req.body.key.trim();
  if (Object.keys(updates).length === 0 || !configManager.updateKey(req.params.id, updates)) {
    res.status(404).json({ error: 'Key not found or no valid fields supplied.' });
    return;
  }
  refreshRouter();
  res.json({ message: 'Key updated' });
});
app.delete('/api/keys/:id', (req, res) => {
  if (!configManager.removeKey(req.params.id)) {
    res.status(404).json({ error: 'Key not found' });
    return;
  }
  refreshRouter();
  res.json({ message: 'Key removed' });
});
app.post('/api/keys/test', async (req, res) => {
  const key = configManager.getKeyById(req.body?.id);
  if (!key) {
    res.status(404).json({ valid: false, error: 'Key not found' });
    return;
  }
  refreshRouter();
  res.json({ valid: await router.testKey(key) });
});

app.all('/openai/*', (req, res) => void proxyRequest('openai', req, res));
app.all('/anthropic/*', (req, res) => void proxyRequest('anthropic', req, res));
app.all('/google/*', (req, res) => void proxyRequest('google', req, res));

const rendererDir = path.join(__dirname, '../renderer');
if (fs.existsSync(path.join(rendererDir, 'index.html'))) {
  app.use(express.static(rendererDir));
  app.get('*', (_req, res) => res.sendFile(path.join(rendererDir, 'index.html')));
}

function appVersion() {
  return process.env.npm_package_version || '2.1.0';
}

const port = Number(process.env.HEYVEX_PORT || configManager.getConfig().port || 8080);
if (require.main === module) {
  app.listen(port, '127.0.0.1', () => console.log(`HeyVex local gateway listening on 127.0.0.1:${port}`));
}

export default app;
