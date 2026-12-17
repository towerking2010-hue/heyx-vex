import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';

export interface Connector {
  id: string;
  name: string;
  endpoint: string;
  token: string;
  enabled: boolean;
  createdAt: string;
}
export interface ConnectorCodec { encode(value: string): string; decode(value: string): string; }

export class ConnectorStore {
  private items: Connector[];
  constructor(private readonly filePath: string, private readonly codec?: ConnectorCodec) {
    this.items = this.load();
    if (this.codec && fs.existsSync(this.filePath)) this.persist();
  }
  private load(): Connector[] {
    if (!fs.existsSync(this.filePath)) return [];
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const data = JSON.parse(this.codec ? this.codec.decode(raw) : raw);
      return Array.isArray(data) ? data.filter(item => item && typeof item.id === 'string' && typeof item.endpoint === 'string') : [];
    } catch {
      throw new Error('HeyVex could not read connector settings. The original file was left untouched.');
    }
  }
  private persist(): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temp = this.filePath + '.tmp';
    const data = JSON.stringify(this.items, null, 2);
    fs.writeFileSync(temp, this.codec ? this.codec.encode(data) : data, { mode: 0o600 });
    fs.renameSync(temp, this.filePath);
  }
  list(): Array<Omit<Connector, 'token'> & { configured: boolean }> {
    return this.items.map(({ token, ...item }) => ({ ...item, configured: Boolean(token) }));
  }
  get(id: string): Connector | undefined { return this.items.find(item => item.id === id); }
  add(input: { name: string; endpoint: string; token?: string }): Connector {
    const name = String(input.name || '').trim().slice(0, 80);
    let url: URL;
    try { url = new URL(String(input.endpoint || '').trim()); } catch { throw new Error('Enter a valid MCP server URL.'); }
    if (!['https:', 'http:'].includes(url.protocol) || (url.protocol === 'http:' && !['localhost', '127.0.0.1', '::1'].includes(url.hostname))) {
      throw new Error('Connector endpoints must use HTTPS. HTTP is allowed only for localhost MCP servers.');
    }
    if (!name) throw new Error('Give this connector a name.');
    if (this.items.some(item => item.endpoint === url.toString())) throw new Error('That MCP endpoint is already connected.');
    const item: Connector = { id: randomUUID(), name, endpoint: url.toString(), token: String(input.token || '').trim().slice(0, 4000), enabled: true, createdAt: new Date().toISOString() };
    this.items.unshift(item);
    this.items = this.items.slice(0, 50);
    this.persist();
    return item;
  }
  remove(id: string): boolean {
    const index = this.items.findIndex(item => item.id === id);
    if (index < 0) return false;
    this.items.splice(index, 1);
    this.persist();
    return true;
  }
}
