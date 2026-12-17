import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';

export type TaskStatus = 'queued' | 'running' | 'paused' | 'completed' | 'cancelled' | 'failed';
export interface AgentTask {
  id: string;
  title: string;
  instruction: string;
  agent: string;
  status: TaskStatus;
  result: string;
  error: string;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  completedAt?: string;
}
export interface MemoryEntry {
  id: string;
  title: string;
  content: string;
  category: string;
  createdAt: string;
  updatedAt: string;
}
export interface Routine {
  id: string;
  name: string;
  instruction: string;
  intervalMinutes: number;
  enabled: boolean;
  nextRunAt: string;
  lastRunAt?: string;
  createdAt: string;
}
interface WorkspaceData { tasks: AgentTask[]; memories: MemoryEntry[]; routines: Routine[]; }

export interface WorkspaceDataCodec { encode(value: string): string; decode(value: string): string; }

export class WorkspaceStore {
  private data: WorkspaceData;
  constructor(private readonly filePath: string, private readonly codec?: WorkspaceDataCodec) {
    this.data = this.load();
    let recovered = false;
    const now = new Date().toISOString();
    this.data.tasks = this.data.tasks.map(task => {
      if (task.status !== 'running') return task;
      recovered = true;
      return { ...task, status: 'queued', error: 'The previous run was interrupted. Start this task again to retry.', updatedAt: now };
    });
    if (recovered || (this.codec && fs.existsSync(this.filePath))) this.persist();
  }

  private load(): WorkspaceData {
    try {
      if (!fs.existsSync(this.filePath)) return { tasks: [], memories: [], routines: [] };
      const serialized = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(this.codec ? this.codec.decode(serialized) : serialized) as Partial<WorkspaceData>;
      return {
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        memories: Array.isArray(parsed.memories) ? parsed.memories : [],
        routines: Array.isArray(parsed.routines) ? parsed.routines : []
      };
    } catch {
      throw new Error('HeyVex could not read its workspace data. The original file was left untouched.');
    }
  }

  private persist(): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temp = this.filePath + '.tmp';
    const serialized = JSON.stringify(this.data, null, 2);
    fs.writeFileSync(temp, this.codec ? this.codec.encode(serialized) : serialized, { mode: 0o600 });
    fs.renameSync(temp, this.filePath);
  }

  listTasks(): AgentTask[] { return [...this.data.tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); }
  createTask(input: { title: string; instruction: string; agent?: string }): AgentTask {
    const title = String(input.title || '').trim().slice(0, 100);
    const instruction = String(input.instruction || '').trim().slice(0, 8000);
    if (!title || !instruction) throw new Error('A task title and instruction are required.');
    const now = new Date().toISOString();
    const task: AgentTask = { id: randomUUID(), title, instruction, agent: String(input.agent || 'Vex').slice(0, 40), status: 'queued', result: '', error: '', createdAt: now, updatedAt: now };
    this.data.tasks.unshift(task);
    this.data.tasks = this.data.tasks.slice(0, 250);
    this.persist();
    return task;
  }
  updateTask(id: string, action: 'start' | 'pause' | 'resume' | 'cancel' | 'complete' | 'fail', result?: string): AgentTask | undefined {
    const task = this.data.tasks.find(item => item.id === id);
    if (!task) return undefined;
    const allowed: Record<typeof action, TaskStatus[]> = {
      start: ['queued'], pause: ['running'], resume: ['paused'], cancel: ['queued', 'running', 'paused'], complete: ['running'], fail: ['running']
    };
    if (!allowed[action].includes(task.status)) throw new Error('That task cannot make this state transition.');
    const now = new Date().toISOString();
    const next: Record<typeof action, TaskStatus> = { start: 'running', pause: 'paused', resume: 'running', cancel: 'cancelled', complete: 'completed', fail: 'failed' };
    task.status = next[action];
    task.updatedAt = now;
    if (action === 'start' || action === 'resume') task.startedAt ||= now;
    if (action === 'complete' || action === 'cancel' || action === 'fail') task.completedAt = now;
    if (typeof result === 'string') task.result = result.slice(0, 20000);
    this.persist();
    return task;
  }
  listMemories(): MemoryEntry[] { return [...this.data.memories].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); }
  saveMemory(input: { id?: string; title: string; content: string; category?: string }): MemoryEntry {
    const title = String(input.title || '').trim().slice(0, 100);
    const content = String(input.content || '').trim().slice(0, 4000);
    if (!title || !content) throw new Error('A memory title and content are required.');
    const now = new Date().toISOString();
    const existing = input.id ? this.data.memories.find(item => item.id === input.id) : undefined;
    if (input.id && !existing) throw new Error('Memory entry not found.');
    if (existing) {
      existing.title = title; existing.content = content;
      existing.category = String(input.category || 'General').slice(0, 40);
      existing.updatedAt = now; this.persist(); return existing;
    }
    const entry: MemoryEntry = { id: randomUUID(), title, content, category: String(input.category || 'General').slice(0, 40), createdAt: now, updatedAt: now };
    this.data.memories.unshift(entry);
    this.data.memories = this.data.memories.slice(0, 500);
    this.persist(); return entry;
  }
  deleteMemory(id: string): boolean {
    const index = this.data.memories.findIndex(item => item.id === id);
    if (index < 0) return false;
    this.data.memories.splice(index, 1); this.persist(); return true;
  }
  listRoutines(): Routine[] { return [...this.data.routines].sort((a, b) => a.nextRunAt.localeCompare(b.nextRunAt)); }
  createRoutine(input: { name: string; instruction: string; intervalMinutes: number }): Routine {
    const name = String(input.name || '').trim().slice(0, 100);
    const instruction = String(input.instruction || '').trim().slice(0, 8000);
    const intervalMinutes = Math.floor(Number(input.intervalMinutes));
    if (!name || !instruction || !Number.isFinite(intervalMinutes) || intervalMinutes < 15 || intervalMinutes > 525600) {
      throw new Error('Routine needs a name, instruction, and interval between 15 minutes and 365 days.');
    }
    const now = new Date();
    const routine: Routine = { id: randomUUID(), name, instruction, intervalMinutes, enabled: true, nextRunAt: new Date(now.getTime() + intervalMinutes * 60000).toISOString(), createdAt: now.toISOString() };
    this.data.routines.push(routine); this.persist(); return routine;
  }
  setRoutineEnabled(id: string, enabled: boolean): Routine | undefined {
    const routine = this.data.routines.find(item => item.id === id);
    if (!routine) return undefined;
    routine.enabled = enabled;
    if (enabled) routine.nextRunAt = new Date(Date.now() + routine.intervalMinutes * 60000).toISOString();
    this.persist(); return routine;
  }
  deleteRoutine(id: string): boolean {
    const index = this.data.routines.findIndex(item => item.id === id);
    if (index < 0) return false;
    this.data.routines.splice(index, 1); this.persist(); return true;
  }
  claimDueRoutines(now = new Date()): Array<{ routine: Routine; task: AgentTask }> {
    const due = this.data.routines.filter(item => item.enabled && Date.parse(item.nextRunAt) <= now.getTime());
    const claimed: Array<{ routine: Routine; task: AgentTask }> = [];
    for (const routine of due) {
      const task = this.createTask({ title: routine.name, instruction: routine.instruction, agent: 'Vex · Routine' });
      routine.lastRunAt = now.toISOString();
      routine.nextRunAt = new Date(now.getTime() + routine.intervalMinutes * 60000).toISOString();
      claimed.push({ routine, task });
    }
    if (claimed.length) this.persist();
    return claimed;
  }
}
