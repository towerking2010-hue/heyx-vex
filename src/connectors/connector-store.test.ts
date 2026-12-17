import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { ConnectorStore } from './connector-store';

const dirs: string[] = [];
function file() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heyvex-connectors-'));
  dirs.push(dir);
  return path.join(dir, 'connectors.json');
}
afterEach(() => dirs.splice(0).forEach(dir => fs.rmSync(dir, { recursive: true, force: true })));

describe('ConnectorStore', () => {
  it('stores connector metadata without exposing bearer tokens in list results', () => {
    const store = new ConnectorStore(file());
    const connector = store.add({ name: 'Local tools', endpoint: 'http://localhost:3333/mcp', token: 'secret-token' });
    expect(store.get(connector.id)?.token).toBe('secret-token');
    expect(JSON.stringify(store.list())).not.toContain('secret-token');
    expect(store.list()[0].configured).toBe(true);
  });
  it('requires HTTPS for non-local MCP servers', () => {
    const store = new ConnectorStore(file());
    expect(() => store.add({ name: 'Unsafe', endpoint: 'http://example.com/mcp' })).toThrow('HTTPS');
    expect(() => store.add({ name: 'Invalid', endpoint: 'not a url' })).toThrow('valid MCP server URL');
  });
  it('persists and removes connectors', () => {
    const location = file();
    const store = new ConnectorStore(location);
    const connector = store.add({ name: 'Docs', endpoint: 'https://example.com/mcp' });
    expect(new ConnectorStore(location).list()).toHaveLength(1);
    expect(store.remove(connector.id)).toBe(true);
    expect(new ConnectorStore(location).list()).toHaveLength(0);
  });
});
