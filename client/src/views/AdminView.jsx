import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { TYPE_CONFIG } from '../constants.js';

const FILTERS = ['all', 'move', 'talk', 'create', 'wildcard'];

/**
 * Admin prompt management UI — Step 9.
 * Access: /admin?key=<ADMIN_KEY>
 * Validates key via the first API call; redirects to / on 401.
 */
export default function AdminView() {
  const [searchParams]            = useSearchParams();
  const navigate                  = useNavigate();
  const adminKey                  = searchParams.get('key') ?? '';

  const [prompts, setPrompts]     = useState([]);
  const [filter, setFilter]       = useState('all');
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState(null);
  const [editingId, setEditingId] = useState(null);   // prompt.id | 'new' | null
  const [editValues, setEditValues] = useState({ text: '', type: 'move' });
  const [saving, setSaving]       = useState(false);

  // Redirect immediately if no key in URL
  useEffect(() => {
    if (!adminKey) navigate('/', { replace: true });
  }, [adminKey, navigate]);

  async function loadPrompts() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/prompts?key=${encodeURIComponent(adminKey)}`);
      if (res.status === 401) { navigate('/', { replace: true }); return; }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPrompts(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { if (adminKey) loadPrompts(); }, [adminKey]); // eslint-disable-line

  // ── Edit helpers ─────────────────────────────────────────────
  function startEdit(p) {
    setEditingId(p.id);
    setEditValues({ text: p.text, type: p.type });
  }

  function cancelEdit() {
    if (editingId === 'new') setPrompts(p => p.filter(x => x.id !== 'new'));
    setEditingId(null);
  }

  async function saveEdit() {
    if (!editValues.text.trim()) return;
    setSaving(true);
    setError(null);
    try {
      let res;
      if (editingId === 'new') {
        res = await fetch(`/api/admin/prompts?key=${encodeURIComponent(adminKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: editValues.text.trim(), type: editValues.type }),
        });
      } else {
        res = await fetch(`/api/admin/prompts/${editingId}?key=${encodeURIComponent(adminKey)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: editValues.text.trim(), type: editValues.type }),
        });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPrompts(p =>
        editingId === 'new'
          ? [...p.filter(x => x.id !== 'new'), data]
          : p.map(x => (x.id === editingId ? data : x))
      );
      setEditingId(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleEnabled(prompt) {
    try {
      const res = await fetch(
        `/api/admin/prompts/${prompt.id}?key=${encodeURIComponent(adminKey)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: prompt.enabled !== 1 }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPrompts(p => p.map(x => (x.id === prompt.id ? data : x)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function deletePrompt(id) {
    if (!window.confirm('Delete this prompt?')) return;
    try {
      const res = await fetch(
        `/api/admin/prompts/${id}?key=${encodeURIComponent(adminKey)}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error('Failed to delete prompt.');
      setPrompts(p => p.filter(x => x.id !== id));
    } catch (err) {
      setError(err.message);
    }
  }

  function addNewRow() {
    const defaultType = filter !== 'all' && filter !== 'wildcard' ? filter : 'move';
    setPrompts(p => [{ id: 'new', text: '', type: defaultType, enabled: 1 }, ...p]);
    setEditingId('new');
    setEditValues({ text: '', type: defaultType });
    setFilter('all'); // show all so the new row is visible
  }

  // ── Counts ────────────────────────────────────────────────────
  const counts = { all: prompts.filter(p => p.id !== 'new').length };
  FILTERS.slice(1).forEach(t => {
    counts[t] = prompts.filter(p => p.type === t && p.id !== 'new').length;
  });

  const visible = filter === 'all' ? prompts : prompts.filter(p => p.type === filter);

  // ── Loading ───────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading prompts…</p>
      </div>
    );
  }

  return (
    <div className="admin-page">

      {/* Header */}
      <div className="admin-header">
        <div>
          <h1>🔧 Prompt Manager</h1>
          <p className="subtitle" style={{ textAlign: 'left', marginTop: 4 }}>
            {counts.all} prompts &mdash; Ice Breaker Game
          </p>
        </div>
        <button
          className="btn-primary"
          style={{ width: 'auto', padding: '12px 20px' }}
          onClick={addNewRow}
        >
          + Add Prompt
        </button>
      </div>

      {error && <p className="error-msg">{error}</p>}

      {/* Filter tabs */}
      <div className="filter-tabs">
        {FILTERS.map(f => (
          <button
            key={f}
            className={`filter-tab${filter === f ? ' active' : ''}`}
            style={filter === f && f !== 'all' ? { '--tab-color': TYPE_CONFIG[f]?.color } : {}}
            onClick={() => setFilter(f)}
          >
            {f !== 'all' && TYPE_CONFIG[f]?.icon + ' '}
            {f === 'all' ? 'All' : TYPE_CONFIG[f]?.label}
            <span className="tab-count">{counts[f] ?? 0}</span>
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="prompt-table">

        {/* Header row */}
        <div className="prompt-row header-row">
          <span>Prompt text</span>
          <span>Type</span>
          <span>On</span>
          <span>Actions</span>
        </div>

        {visible.length === 0 && (
          <p className="prompt-empty">No prompts for this filter.</p>
        )}

        {visible.map(p => (
          <div
            key={p.id}
            className={`prompt-row${p.enabled === 0 ? ' disabled-row' : ''}`}
          >
            {/* Text */}
            <div>
              {editingId === p.id ? (
                <textarea
                  className="prompt-textarea"
                  value={editValues.text}
                  onChange={e => setEditValues(v => ({ ...v, text: e.target.value }))}
                  rows={2}
                  autoFocus
                  placeholder="Enter prompt text…"
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveEdit(); }
                    if (e.key === 'Escape') cancelEdit();
                  }}
                />
              ) : (
                <span
                  className="prompt-text-view"
                  onClick={() => startEdit(p)}
                  title="Click to edit"
                >
                  {p.text || <em style={{ color: 'var(--text-muted)' }}>Click to add text…</em>}
                </span>
              )}
            </div>

            {/* Type */}
            <div>
              {editingId === p.id ? (
                <select
                  className="prompt-type-select"
                  value={editValues.type}
                  onChange={e => setEditValues(v => ({ ...v, type: e.target.value }))}
                >
                  <option value="move">🏃 Move</option>
                  <option value="talk">💬 Talk</option>
                  <option value="create">✏️ Create</option>
                  <option value="wildcard">🃏 Wildcard</option>
                </select>
              ) : (
                <span
                  className="prompt-type-badge-cell"
                  style={{ '--type-color': TYPE_CONFIG[p.type]?.color }}
                >
                  {TYPE_CONFIG[p.type]?.icon} {p.type}
                </span>
              )}
            </div>

            {/* Enabled toggle */}
            <div>
              <label className="toggle" title={p.enabled ? 'Enabled' : 'Disabled'}>
                <input
                  type="checkbox"
                  checked={p.enabled === 1}
                  onChange={() => p.id !== 'new' && toggleEnabled(p)}
                  disabled={p.id === 'new'}
                />
                <span className="toggle-slider" />
              </label>
            </div>

            {/* Actions */}
            <div className="prompt-actions-cell">
              {editingId === p.id ? (
                <>
                  <button
                    className="btn-save"
                    onClick={saveEdit}
                    disabled={saving || !editValues.text.trim()}
                    title="Save (Enter)"
                  >
                    {saving ? '…' : '✓'}
                  </button>
                  <button className="btn-cancel" onClick={cancelEdit} title="Cancel (Esc)">
                    ✕
                  </button>
                </>
              ) : (
                <>
                  <button className="btn-edit" onClick={() => startEdit(p)} title="Edit">
                    ✏️
                  </button>
                  <button
                    className="btn-delete"
                    onClick={() => deletePrompt(p.id)}
                    title="Delete"
                  >
                    🗑
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}



