import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';

export interface StoredMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: StoredMessage[];
}

export interface ConversationDataCodec {
  encode(value: string): string;
  decode(value: string): string;
}

export class ConversationStore {
  private conversations: Conversation[];

  constructor(private readonly filePath: string, private readonly codec?: ConversationDataCodec) {
    this.conversations = this.load();
    // Persist through the codec on startup as well, migrating legacy plaintext
    // conversation files without replacing data when decryption fails.
    if (this.codec && fs.existsSync(this.filePath)) this.persist();
  }

  private load(): Conversation[] {
    try {
      if (!fs.existsSync(this.filePath)) return [];
      const serialized = fs.readFileSync(this.filePath, 'utf8');
      const data = JSON.parse(this.codec ? this.codec.decode(serialized) : serialized);
      return Array.isArray(data) ? data.filter(item => item && typeof item.id === 'string' && Array.isArray(item.messages)) : [];
    } catch (error) {
      if (this.codec) throw new Error('HeyVex could not decrypt or read its local conversation history. The original file was left untouched.');
      console.error('Unable to read conversation history; starting with an empty history.', error);
      return [];
    }
  }

  private persist(): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tempPath = this.filePath + '.tmp';
    const serialized = JSON.stringify(this.conversations, null, 2);
    fs.writeFileSync(tempPath, this.codec ? this.codec.encode(serialized) : serialized, { mode: 0o600 });
    fs.renameSync(tempPath, this.filePath);
  }

  create(title = 'New chat'): Conversation {
    const now = new Date().toISOString();
    const conversation: Conversation = {
      id: randomUUID(),
      title: title.trim().slice(0, 80) || 'New chat',
      createdAt: now,
      updatedAt: now,
      messages: []
    };
    this.conversations.unshift(conversation);
    this.conversations = this.conversations.slice(0, 200);
    this.persist();
    return conversation;
  }

  list() {
    return this.conversations
      .slice()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(({ id, title, createdAt, updatedAt, messages }) => ({
        id, title, createdAt, updatedAt, messageCount: messages.length
      }));
  }

  get(id: string): Conversation | undefined {
    return this.conversations.find(item => item.id === id);
  }

  saveMessages(id: string, messages: Array<{ id?: string; role: string; content: string; createdAt?: string }>): Conversation | undefined {
    const conversation = this.get(id);
    if (!conversation) return undefined;
    if (!Array.isArray(messages) || messages.length > 500) throw new Error('A conversation can contain at most 500 messages.');

    const now = new Date().toISOString();
    conversation.messages = messages.map(message => {
      if (!['user', 'assistant'].includes(message.role)) throw new Error('Unsupported conversation message role.');
      if (typeof message.content !== 'string' || message.content.length > 20000) throw new Error('Conversation message is invalid or too long.');
      return {
        id: typeof message.id === 'string' ? message.id.slice(0, 80) : randomUUID(),
        role: message.role as 'user' | 'assistant',
        content: message.content,
        createdAt: typeof message.createdAt === 'string' ? message.createdAt : now
      };
    });
    if (conversation.messages.length && conversation.title === 'New chat') {
      conversation.title = conversation.messages.find(message => message.role === 'user')?.content.slice(0, 64) || 'New chat';
    }
    conversation.updatedAt = now;
    this.persist();
    return conversation;
  }

  delete(id: string): boolean {
    const index = this.conversations.findIndex(item => item.id === id);
    if (index < 0) return false;
    this.conversations.splice(index, 1);
    this.persist();
    return true;
  }
}
