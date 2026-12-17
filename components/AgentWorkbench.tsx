import React, { useCallback, useEffect, useState } from 'react';
import './AgentWorkbench.css';

type Task = { id: string; title: string; instruction: string; agent: string; status: string; result: string; error: string; createdAt: string; updatedAt: string };
type Memory = { id: string; title: string; content: string; category: string; updatedAt: string };
type Routine = { id: string; name: string; instruction: string; intervalMinutes: number; enabled: boolean; nextRunAt: string; lastRunAt?: string };

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The local workspace service is unavailable.');
  return data as T;
}

const AgentWorkbench: React.FC = () => {
  const [section, setSection] = useState<'agents' | 'memory' | 'routines'>('agents');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskInstruction, setTaskInstruction] = useState('');
  const [agentName, setAgentName] = useState('Vex-chan');
  const [memoryTitle, setMemoryTitle] = useState('');
  const [memoryContent, setMemoryContent] = useState('');
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editingMemoryTitle, setEditingMemoryTitle] = useState('');
  const [editingMemoryContent, setEditingMemoryContent] = useState('');
  const [routineName, setRoutineName] = useState('');
  const [routineInstruction, setRoutineInstruction] = useState('');
  const [intervalMinutes, setIntervalMinutes] = useState('1440');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [taskData, memoryData, routineData] = await Promise.all([
        api<Task[]>('/api/workspace/tasks'), api<Memory[]>('/api/workspace/memories'), api<Routine[]>('/api/workspace/routines')
      ]);
      setTasks(taskData); setMemories(memoryData); setRoutines(routineData);
      setError('');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not load workspace data.'); }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const createTask = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const task = await api<Task>('/api/workspace/tasks', { method: 'POST', body: JSON.stringify({ title: taskTitle, instruction: taskInstruction, agent: agentName }) });
      setTaskTitle(''); setTaskInstruction(''); await refresh();
      await api('/api/workspace/tasks/' + task.id + '/start', { method: 'POST' });
      setNotice('Task started. Vex will work on the instruction using your configured AI provider.');
      await refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not create task.'); }
    finally { setBusy(false); }
  };

  const taskAction = async (id: string, action: string) => {
    setError(''); setNotice('');
    try { await api('/api/workspace/tasks/' + id + '/' + action, { method: 'POST' }); await refresh(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Task action failed.'); }
  };

  const saveMemory = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await api('/api/workspace/memories', { method: 'POST', body: JSON.stringify({ title: memoryTitle, content: memoryContent, category: 'Personal' }) });
      setMemoryTitle(''); setMemoryContent(''); await refresh(); setNotice('Memory saved on this device.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not save memory.'); }
    finally { setBusy(false); }
  };

  const editMemory = (memory: Memory) => { setEditingMemoryId(memory.id); setEditingMemoryTitle(memory.title); setEditingMemoryContent(memory.content); };
  const saveEditedMemory = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingMemoryId) return;
    try {
      await api('/api/workspace/memories', { method: 'POST', body: JSON.stringify({ id: editingMemoryId, title: editingMemoryTitle, content: editingMemoryContent, category: 'Personal' }) });
      setEditingMemoryId(null); await refresh(); setNotice('Memory updated.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not update memory.'); }
  };

  const deleteMemory = async (id: string) => {
    try { await api('/api/workspace/memories/' + id, { method: 'DELETE' }); await refresh(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not delete memory.'); }
  };

  const createRoutine = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await api('/api/workspace/routines', { method: 'POST', body: JSON.stringify({ name: routineName, instruction: routineInstruction, intervalMinutes: Number(intervalMinutes) }) });
      setRoutineName(''); setRoutineInstruction(''); await refresh(); setNotice('Routine saved. It will enqueue a task when its next run is due.');
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not save routine.'); }
    finally { setBusy(false); }
  };

  const toggleRoutine = async (routine: Routine) => {
    try { await api('/api/workspace/routines/' + routine.id, { method: 'PUT', body: JSON.stringify({ enabled: !routine.enabled }) }); await refresh(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not update routine.'); }
  };
  const deleteRoutine = async (id: string) => {
    try { await api('/api/workspace/routines/' + id, { method: 'DELETE' }); await refresh(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Could not delete routine.'); }
  };

  return (
    <section className="agent-workbench">
      <header className="agent-workbench-heading">
        <div><span className="agent-eyebrow">VEX WORKSPACE</span><h2>Agents & memory</h2><p>Give Vex a task, save useful context, and schedule recurring prompts.</p></div>
        <span className="agent-local-badge">Stored locally</span>
      </header>
      <nav className="agent-tabs" aria-label="Agent workspace sections">
        <button className={section === 'agents' ? 'active' : ''} onClick={() => setSection('agents')}>Tasks <span>{tasks.length}</span></button>
        <button className={section === 'memory' ? 'active' : ''} onClick={() => setSection('memory')}>Memory <span>{memories.length}</span></button>
        <button className={section === 'routines' ? 'active' : ''} onClick={() => setSection('routines')}>Routines <span>{routines.length}</span></button>
      </nav>
      {error && <div className="agent-alert error" role="alert">{error}</div>}
      {notice && <div className="agent-alert" role="status">{notice}</div>}
      {section === 'agents' && <>
        <form className="agent-create-card" onSubmit={createTask}>
          <h3>Give Vex a task</h3>
          <div className="agent-form-row">
            <label>Task name<input value={taskTitle} onChange={event => setTaskTitle(event.target.value)} maxLength={100} required placeholder="e.g. Prepare a project brief" /></label>
            <label>Agent name<input value={agentName} onChange={event => setAgentName(event.target.value)} maxLength={40} /></label>
          </div>
          <label>Instructions<textarea value={taskInstruction} onChange={event => setTaskInstruction(event.target.value)} rows={4} maxLength={8000} required placeholder="Describe the outcome you want. Be specific about format and constraints." /></label>
          <div className="agent-form-footer"><small>Uses your configured provider. Text-only tasks; no browser or desktop actions. Pause/cancel cannot stop a provider request already in flight.</small><button disabled={busy || !taskTitle.trim() || !taskInstruction.trim()}>{busy ? 'Starting…' : 'Create & start task'}</button></div>
        </form>
        <div className="agent-list">
          {tasks.length === 0 && <div className="agent-empty"><strong>No agent tasks yet</strong><p>Create a task above and Vex will generate a result in the background.</p></div>}
          {tasks.map(task => <article className="agent-task-card" key={task.id}>
            <div className="agent-task-top"><div><h3>{task.title}</h3><small>{task.agent} · {new Date(task.createdAt).toLocaleString()}</small></div><span className={'agent-status ' + task.status}>{task.status}</span></div>
            <p className="agent-task-instruction">{task.instruction}</p>
            {task.result && <div className="agent-task-result"><strong>Result</strong><p>{task.result}</p></div>}
            {task.error && <div className="agent-task-error">{task.error}</div>}
            <div className="agent-task-actions">
              {task.status === 'queued' && <button onClick={() => void taskAction(task.id, 'start')}>Start</button>}
              {task.status === 'running' && <button onClick={() => void taskAction(task.id, 'pause')}>Pause result</button>}
              {task.status === 'paused' && <button onClick={() => void taskAction(task.id, 'resume')}>Resume</button>}
              {['queued', 'running', 'paused'].includes(task.status) && <button className="quiet" onClick={() => void taskAction(task.id, 'cancel')}>Cancel</button>}
            </div>
          </article>)}
        </div>
      </>}
      {section === 'memory' && <>
        <form className="agent-create-card" onSubmit={saveMemory}>
          <h3>Save something Vex should remember</h3>
          <label>Memory title<input value={memoryTitle} onChange={event => setMemoryTitle(event.target.value)} maxLength={100} required placeholder="e.g. My preferred writing style" /></label>
          <label>Details<textarea value={memoryContent} onChange={event => setMemoryContent(event.target.value)} rows={3} maxLength={4000} required placeholder="Write the information you want included as context in future agent tasks." /></label>
          <div className="agent-form-footer"><small>Memories are editable or deletable and are included in new agent tasks.</small><button disabled={busy || !memoryTitle.trim() || !memoryContent.trim()}>{busy ? 'Saving…' : 'Save memory'}</button></div>
        </form>
        <div className="agent-list">
          {memories.length === 0 && <div className="agent-empty"><strong>Your memory is empty</strong><p>Only information you add here is saved by this workspace.</p></div>}
          {memories.map(memory => <article className="agent-memory-card" key={memory.id}>
            {editingMemoryId === memory.id ? <form className="agent-inline-edit" onSubmit={saveEditedMemory}>
              <label>Title<input value={editingMemoryTitle} onChange={event => setEditingMemoryTitle(event.target.value)} maxLength={100} required /></label>
              <label>Details<textarea value={editingMemoryContent} onChange={event => setEditingMemoryContent(event.target.value)} rows={3} maxLength={4000} required /></label>
              <div className="agent-task-actions"><button disabled={!editingMemoryTitle.trim() || !editingMemoryContent.trim()}>Save changes</button><button type="button" className="quiet" onClick={() => setEditingMemoryId(null)}>Cancel</button></div>
            </form> : <>
              <div><strong>{memory.title}</strong><small>{memory.category} · Updated {new Date(memory.updatedAt).toLocaleString()}</small></div>
              <p>{memory.content}</p>
              <div className="agent-task-actions"><button onClick={() => editMemory(memory)}>Edit</button><button className="quiet" onClick={() => void deleteMemory(memory.id)}>Delete memory</button></div>
            </>}
          </article>)}
        </div>
      </>}
      {section === 'routines' && <>
        <form className="agent-create-card" onSubmit={createRoutine}>
          <h3>Create a recurring task</h3>
          <label>Routine name<input value={routineName} onChange={event => setRoutineName(event.target.value)} maxLength={100} required placeholder="e.g. Weekly planning" /></label>
          <label>What should Vex do?<textarea value={routineInstruction} onChange={event => setRoutineInstruction(event.target.value)} rows={3} maxLength={8000} required placeholder="Describe the recurring task." /></label>
          <label>Repeat every<select value={intervalMinutes} onChange={event => setIntervalMinutes(event.target.value)}><option value="60">1 hour</option><option value="360">6 hours</option><option value="720">12 hours</option><option value="1440">1 day</option><option value="10080">1 week</option><option value="43200">30 days</option></select></label>
          <div className="agent-form-footer"><small>When due, HeyVex adds a task and asks your configured AI provider to produce a text result. It does not control your desktop.</small><button disabled={busy || !routineName.trim() || !routineInstruction.trim()}>{busy ? 'Saving…' : 'Save routine'}</button></div>
        </form>
        <div className="agent-list">
          {routines.length === 0 && <div className="agent-empty"><strong>No routines scheduled</strong><p>Choose an interval to create your first recurring task.</p></div>}
          {routines.map(routine => <article className="agent-memory-card" key={routine.id}><div className="agent-task-top"><div><strong>{routine.name}</strong><small>Every {routine.intervalMinutes >= 1440 ? Math.round(routine.intervalMinutes / 1440) + ' day(s)' : routine.intervalMinutes + ' minutes'} · Next {new Date(routine.nextRunAt).toLocaleString()}</small></div><span className={'agent-status ' + (routine.enabled ? 'running' : 'paused')}>{routine.enabled ? 'enabled' : 'paused'}</span></div><p>{routine.instruction}</p><div className="agent-task-actions"><button onClick={() => void toggleRoutine(routine)}>{routine.enabled ? 'Pause routine' : 'Enable routine'}</button><button className="quiet" onClick={() => void deleteRoutine(routine.id)}>Delete</button></div></article>)}
        </div>
      </>}
    </section>
  );
};

export default AgentWorkbench;
