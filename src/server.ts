import express from 'express';
import cors from 'cors';
import { ConfigManager } from './config/config-manager';
import { ProxyRouter } from './proxy/router';
import { ProxyRequest } from './types';

const app = express();
const port = 8080;

// Initialize configuration
const configManager = new ConfigManager('./data/config.json');
const router = new ProxyRouter(configManager.getConfig());

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.raw({ type: 'application/octet-stream' }));

// API Routes

/**
 * Health check endpoint
 * HEY CLICKY/SKYDIVRE STYLE: GET /api/health
 */
app.get('/api/health', (_req, res) => {
  const stats = router.getKeyManager().getStatus();
  res.json({
    status: 'healthy',
    version: '1.0.0',
    uptime: process.uptime(),
    keys: stats,
    anime: {
      enabled: configManager.getConfig().anime.enabled,
      characterName: configManager.getConfig().anime.characterName,
    },
  });
});

/**
 * OpenAI proxy endpoint
 * Matches Skydive/Copy.ai style routing
 */
app.all('/openai/:path*', async (req, res) => {
  try {
    const endpoint = req.path.replace('/openai/', '');
    const request: ProxyRequest = {
      provider: 'openai',
      endpoint,
      method: req.method as any,
      headers: { ...req.headers } as any,
      body: req.body,
      params: req.query as any,
    };

    const response = await router.route(request, configManager.getConfig());

    res.status(response.status).json(response.data);
  } catch (error: any) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

/**
 * Anthropic proxy endpoint
 */
app.all('/anthropic/:path*', async (req, res) => {
  try {
    const endpoint = req.path.replace('/anthropic/', '');
    const request: ProxyRequest = {
      provider: 'anthropic',
      endpoint,
      method: req.method as any,
      headers: { ...req.headers } as any,
      body: req.body,
      params: req.query as any,
    };

    const response = await router.route(request, configManager.getConfig());

    res.status(response.status).json(response.data);
  } catch (error: any) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

/**
 * Google/Gemini proxy endpoint
 */
app.all('/google/:path*', async (req, res) => {
  try {
    const endpoint = req.path.replace('/google/', '');
    const request: ProxyRequest = {
      provider: 'google',
      endpoint,
      method: req.method as any,
      headers: { ...req.headers } as any,
      body: req.body,
      params: req.query as any,
    };

    const response = await router.route(request, configManager.getConfig());

    res.status(response.status).json(response.data);
  } catch (error: any) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

/**
 * Key management endpoints
 */
app.get('/api/keys', (req, res) => {
  res.json(configManager.getApiKeys());
});

app.get('/api/keys/:id', (req, res) => {
  const key = configManager.getKeyById(req.params.id);
  if (key) {
    res.json(key);
  } else {
    res.status(404).json({ error: 'Key not found' });
  }
});

app.post('/api/keys', (req, res) => {
  configManager.addKey(req.body);
  res.status(201).json({ message: 'Key added' });
});

app.put('/api/keys/:id', (req, res) => {
  if (configManager.updateKey(req.params.id, req.body)) {
    res.json({ message: 'Key updated' });
  } else {
    res.status(404).json({ error: 'Key not found' });
  }
});

app.delete('/api/keys/:id', (req, res) => {
  if (configManager.removeKey(req.params.id)) {
    res.json({ message: 'Key removed' });
  } else {
    res.status(404).json({ error: 'Key not found' });
  }
});

/**
 * Test key endpoint
 */
app.post('/api/keys/test', async (req, res) => {
  const { id, provider, key } = req.body;
  try {
    const valid = await router.testKey({
      id,
      provider,
      key,
      quota: 0,
      used: 0,
      enabled: true,
      health: 'healthy',
      priority: 1,
    });
    res.json({ valid });
  } catch (error) {
    res.json({ valid: false, error: 'Test failed' });
  }
});

/**
 * Status endpoint
 */
app.get('/api/status', (req, res) => {
  res.json({
    keys: router.getKeyManager().getStatus(),
    config: configManager.getConfig(),
  });
});

// Start server
app.listen(port, () => {
  console.log(`HeyVex proxy server running on port ${port}`);
});

export default app;