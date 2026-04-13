import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const TEAM_COLORS = ['#E63946', '#457B9D', '#2DC653', '#F4A261', '#9B5DE5', '#F72585'];

/** Session creation form — Step 5 (Host Setup). */
export default function HostSetup() {
  const navigate = useNavigate();
  const [teamNames, setTeamNames] = useState(['Team Alpha', 'Team Beta']);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState(null);

  const updateName  = (i, v) => setTeamNames(p => p.map((n, j) => j === i ? v : n));
  const addTeam     = () => teamNames.length < 6 && setTeamNames(p => [...p, `Team ${p.length + 1}`]);
  const removeTeam  = (i) => teamNames.length > 2 && setTeamNames(p => p.filter((_, j) => j !== i));

  async function handleSubmit(e) {
    e.preventDefault();
    const names = teamNames.map(n => n.trim()).filter(Boolean);
    if (names.length < 2) return setError('At least 2 teams are required.');

    setLoading(true);
    setError(null);

    try {
      const res  = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teamNames: names }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create session.');

      // Persist QR + joinUrl for page-refresh recovery
      sessionStorage.setItem(`qr_${data.sessionId}`, data.qrDataUrl);
      sessionStorage.setItem(`joinUrl_${data.sessionId}`, data.joinUrl);

      navigate(`/host/${data.sessionId}`, {
        state: { qrDataUrl: data.qrDataUrl, shortCode: data.shortCode, joinUrl: data.joinUrl },
      });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <div className="setup-page">
      <form className="setup-card" onSubmit={handleSubmit}>
        <div className="setup-hero">🎯</div>
        <h1>Ice Breaker Game</h1>
        <p className="subtitle">Configure your session and start in seconds</p>

        <div className="teams-list">
          <div className="teams-header">
            <span>Teams ({teamNames.length}/6)</span>
            {teamNames.length < 6 && (
              <button type="button" className="btn-text" onClick={addTeam}>+ Add Team</button>
            )}
          </div>

          {teamNames.map((name, i) => (
            <div key={i} className="team-row">
              <span
                className="color-dot md"
                style={{ background: TEAM_COLORS[i] }}
              />
              <input
                className="field"
                value={name}
                onChange={e => updateName(i, e.target.value)}
                placeholder={`Team ${i + 1}`}
                maxLength={20}
                required
              />
              {teamNames.length > 2 && (
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => removeTeam(i)}
                  aria-label="Remove team"
                >✕</button>
              )}
            </div>
          ))}
        </div>

        {error && <p className="error-msg">{error}</p>}

        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? '⏳ Creating…' : '🚀 Start Session'}
        </button>
      </form>
    </div>
  );
}

