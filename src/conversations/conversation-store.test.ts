import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { ConversationStore } from './conversation-store';

const directories: string[] = [];
function makeStore() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'heyvex-conversations-'));
  directories.push(directory);
  return new ConversationStore(path.join(directory, 'conversations.json'));
}
afterEach(() => directories.splice(0).forEach(directory => fs.rmSync(directory, { recursive: true, force: true })));

describe('ConversationStore', () => {
  it('creates and reloads a conversation', () => {
    const store = makeStore();
    const conversation = store.create('Research notes');
    store.saveMessages(conversation.id, [{ role: 'user', content: 'Hello', id: 'm1' }]);
    const reloaded = new ConversationStore(path.join(path.dirname((store as any).filePath), 'conversations.json'));
    expect(reloaded.get(conversation.id)?.messages[0].content).toBe('Hello');
  });

  it('derives a title from the first user message', () => {
    const store = makeStore();
    const conversation = store.create();
    store.saveMessages(conversation.id, [{ role: 'user', content: 'Help me plan a project' }]);
    expect(store.list()[0].title).toBe('Help me plan a project');
  });

  it('rejects unsupported roles and oversized histories', () => {
    const store = makeStore();
    const conversation = store.create();
    expect(() => store.saveMessages(conversation.id, [{ role: 'system', content: 'not allowed' }])).toThrow(/Unsupported/);
    expect(() => store.saveMessages(conversation.id, Array.from({ length: 501 }, () => ({ role: 'user', content: 'x' })))).toThrow(/500 messages/);
  });

  it('deletes conversations', () => {
    const store = makeStore();
    const conversation = store.create();
    expect(store.delete(conversation.id)).toBe(true);
    expect(store.get(conversation.id)).toBeUndefined();
  });
});
