import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { WorkspaceStore } from './workspace-store';

const dirs: string[] = [];
function makeStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heyvex-workspace-'));
  dirs.push(dir);
  return new WorkspaceStore(path.join(dir, 'workspace.json'));
}
afterEach(() => dirs.splice(0).forEach(dir => fs.rmSync(dir, { recursive: true, force: true })));

describe('WorkspaceStore', () => {
  it('persists task state transitions and rejects invalid transitions', () => {
    const store = makeStore();
    const task = store.createTask({ title: 'Research', instruction: 'Summarise a topic' });
    expect(store.updateTask(task.id, 'start')?.status).toBe('running');
    expect(store.updateTask(task.id, 'complete', 'Done')?.result).toBe('Done');
    expect(() => store.updateTask(task.id, 'pause')).toThrow(/state transition/);
  });

  it('creates, edits and deletes user-controlled memory', () => {
    const store = makeStore();
    const memory = store.saveMemory({ title: 'Preference', content: 'Use concise explanations' });
    expect(store.saveMemory({ id: memory.id, title: 'Preference', content: 'Use examples' }).content).toBe('Use examples');
    expect(store.deleteMemory(memory.id)).toBe(true);
    expect(store.listMemories()).toHaveLength(0);
  });

  it('schedules due routines as queued tasks and advances the next run', () => {
    const store = makeStore();
    const routine = store.createRoutine({ name: 'Daily review', instruction: 'Review my notes', intervalMinutes: 15 });
    const due = new Date(Date.parse(routine.nextRunAt) + 1000);
    const claimed = store.claimDueRoutines(due);
    expect(claimed).toHaveLength(1);
    expect(claimed[0].task.status).toBe('queued');
    expect(Date.parse(claimed[0].routine.nextRunAt)).toBeGreaterThan(due.getTime());
    expect(store.claimDueRoutines(due)).toHaveLength(0);
  });

  it('recovers interrupted running tasks into a retryable queued state', () => {
    const store = makeStore();
    const task = store.createTask({ title: 'Interrupted', instruction: 'Try again' });
    store.updateTask(task.id, 'start');
    const recovered = new WorkspaceStore((store as any).filePath);
    expect(recovered.listTasks()[0].status).toBe('queued');
    expect(recovered.listTasks()[0].error).toMatch(/interrupted/);
  });

  it('passes persisted workspace data through the configured encryption codec', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'heyvex-vault-'));
    dirs.push(dir);
    const file = path.join(dir, 'workspace.json');
    const codec = { encode: (value: string) => Buffer.from(value).toString('base64'), decode: (value: string) => Buffer.from(value, 'base64').toString('utf8') };
    const store = new WorkspaceStore(file, codec);
    store.saveMemory({ title: 'Private', content: 'remember this secret phrase' });
    expect(fs.readFileSync(file, 'utf8')).not.toContain('remember this secret phrase');
    expect(new WorkspaceStore(file, codec).listMemories()[0].content).toBe('remember this secret phrase');
  });

  it('rejects unsafe or unbounded routine intervals', () => {
    const store = makeStore();
    expect(() => store.createRoutine({ name: 'Too frequent', instruction: 'run', intervalMinutes: 1 })).toThrow();
    expect(() => store.createTask({ title: '', instruction: 'x' })).toThrow();
  });
});
