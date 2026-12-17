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

  it('rejects unsafe or unbounded routine intervals', () => {
    const store = makeStore();
    expect(() => store.createRoutine({ name: 'Too frequent', instruction: 'run', intervalMinutes: 1 })).toThrow();
    expect(() => store.createTask({ title: '', instruction: 'x' })).toThrow();
  });
});
