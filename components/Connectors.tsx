import React, { useEffect, useState } from 'react';

type Connector = { id: string; name: string; endpoint: string; enabled: boolean; configured: boolean };
type Tool = { name: string; description?: string; inputSchema?: unknown };

const Connectors: React.FC = () => {
  const [items, setItems] = useState<Connector[]>([]);
  const [name, setName] = useState('');
  const [endpoint, setEndpoint] = useState('');
  const [token, setToken] = useState('');
  const [tools, setTools] = useState<Record<string, Tool[]>>({});
  const [argumentsText, setArgumentsText] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');

  const refresh = async () => {
    const response = await fetch('/api/connectors');
    if (!response.ok) throw new Error('Could not load connectors.');
    setItems(await response.json());
  };
  useEffect(() => { void refresh().catch(error => setMessage(error.message)); }, []);

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy('add'); setMessage('');
    try {
      const response = await fetch('/api/connectors', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, endpoint, token }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not add connector.');
      setName(''); setEndpoint(''); setToken('');
      await refresh(); setMessage('Connector added. Connect to discover its tools.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not add connector.'); }
    finally { setBusy(''); }
  };

  const discover = async (item: Connector) => {
    setBusy(item.id); setMessage('');
    try {
      const response = await fetch('/api/connectors/' + encodeURIComponent(item.id) + '/tools');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not connect.');
      setTools(current => ({ ...current, [item.id]: data }));
      setMessage('Connected to ' + item.name + '. Found ' + data.length + ' tools.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Connection failed.'); }
    finally { setBusy(''); }
  };

  const invoke = async (item: Connector, tool: Tool) => {
    const key = item.id + ':' + tool.name;
    let args: unknown = {};
    try { args = JSON.parse(argumentsText[key] || '{}'); }
    catch { setMessage('Tool arguments must be valid JSON.'); return; }
    setBusy(key); setMessage('');
    try {
      const response = await fetch('/api/connectors/' + encodeURIComponent(item.id) + '/tools/' + encodeURIComponent(tool.name), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ arguments: args }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Tool call failed.');
      setResults(current => ({ ...current, [key]: JSON.stringify(data, null, 2) }));
    } catch (error) { setResults(current => ({ ...current, [key]: error instanceof Error ? error.message : 'Tool call failed.' })); }
    finally { setBusy(''); }
  };

  const remove = async (item: Connector) => {
    if (!window.confirm('Remove ' + item.name + '? This only removes it from HeyVex.')) return;
    const response = await fetch('/api/connectors/' + encodeURIComponent(item.id), { method: 'DELETE' });
    if (response.ok) { setItems(current => current.filter(value => value.id !== item.id)); setTools(current => { const next = { ...current }; delete next[item.id]; return next; }); }
  };

  return <section className="dashboard connectors-workspace">
    <div className="connectors-heading"><div><h2>Connectors & plugins</h2><p>Connect MCP-compatible services and use their tools from HeyVex.</p></div><span>{items.length} connected</span></div>
    <div className="connector-notice"><strong>Permission reminder</strong><span>Tools can access or change data in the connected service. Only connect servers you trust. A tool runs only when you press its Run button. Connector credentials are stored in HeyVex's protected local workspace on Windows.</span></div>
    <form className="connector-form" onSubmit={add}>
      <h3>Add an MCP connector</h3>
      <label>Display name<input value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder="My productivity server" required /></label>
      <label>Streamable HTTP endpoint<input type="url" value={endpoint} onChange={e => setEndpoint(e.target.value)} placeholder="https://example.com/mcp" required /></label>
      <label>Bearer token <span>(optional)</span><input type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} placeholder="Leave blank if not required" /></label>
      <button type="submit" disabled={busy === 'add' || !name.trim() || !endpoint.trim()}>{busy === 'add' ? 'Adding…' : 'Add connector'}</button>
      <small>Supports MCP Streamable HTTP servers. HTTP is accepted only for localhost services.</small>
    </form>
    {message && <p className="connector-message" role="status" aria-live="polite">{message}</p>}
    <div className="connector-list">
      {items.length === 0 ? <div className="connector-empty">No connectors yet. Add an MCP server above to extend HeyVex.</div> : items.map(item => <article className="connector-card" key={item.id}>
        <div className="connector-card-head"><div><strong>{item.name}</strong><small>{item.endpoint}</small></div><div className="connector-actions"><button type="button" onClick={() => void discover(item)} disabled={Boolean(busy)}>{busy === item.id ? 'Connecting…' : 'Connect / refresh tools'}</button><button type="button" className="connector-remove" onClick={() => void remove(item)}>Remove</button></div></div>
        {(tools[item.id] || []).length > 0 && <div className="connector-tools">{tools[item.id].map(tool => {
          const key = item.id + ':' + tool.name;
          return <div className="connector-tool" key={tool.name}><div><strong>{tool.name}</strong><p>{tool.description || 'No description provided by this MCP server.'}</p></div><textarea aria-label={'Arguments for ' + tool.name} rows={3} value={argumentsText[key] ?? '{}'} onChange={e => setArgumentsText(current => ({ ...current, [key]: e.target.value }))} spellCheck={false}/><button type="button" disabled={Boolean(busy)} onClick={() => void invoke(item, tool)}>{busy === key ? 'Running…' : 'Run tool'}</button>{results[key] && <pre>{results[key]}</pre>}</div>;
        })}</div>}
      </article>)}
    </div>
  </section>;
};
export default Connectors;
