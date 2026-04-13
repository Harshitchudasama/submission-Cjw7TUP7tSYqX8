import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useGameSession } from '../hooks/useGameSession.js';
import socket     from '../socket.js';
import DiceRoller from '../components/DiceRoller.jsx';
import PromptCard from '../components/PromptCard.jsx';

/**
 * Player view — handles the full lifecycle:
 *   1. No sessionId in URL  → show short-code entry form
 *   2. Lobby               → team selection + captain claim
 *   3. Playing             → dice + mini-board + prompt
 *   4. Ended               → game-over screen
 *
 * Steps 5 & 6 of the plan.
 */
export default function PlayerJoin() {
  const { sessionId: paramId } = useParams();

  // May be resolved from short-code after join-by-code
  const [resolvedId, setResolvedId] = useState(paramId ?? null);
  const [codeInput, setCodeInput]   = useState('');

  // Team the player chose — persisted in localStorage for page-refresh
  const [myTeamId, setMyTeamId] = useState(() => {
    if (!paramId) return null;
    const stored = localStorage.getItem(`ib_team_${paramId}`);
    return stored !== null ? Number(stored) : null;
  });

  const [rolling, setRolling]   = useState(false);

  const { session, mySocketId, error, emit } = useGameSession(resolvedId, 'player');

  /* ── Listen for session-found after join-by-code ── */
  useEffect(() => {
    if (paramId) return; // already have sessionId

    function onSessionFound({ sessionId }) {
      setResolvedId(sessionId);
    }
    socket.on('session-found', onSessionFound);
    return () => socket.off('session-found', onSessionFound);
  }, [paramId]);

  /* ── Persist team choice ── */
  useEffect(() => {
    if (resolvedId && myTeamId !== null) {
      localStorage.setItem(`ib_team_${resolvedId}`, myTeamId);
    }
  }, [resolvedId, myTeamId]);

  /* ── Auto-reclaim captain after socket reconnect ──
   * When the socket reconnects the server clears captainSocketId.
   * If localStorage shows this player was captain for this team,
   * automatically re-emit claim-captain so the slot is restored.
   */
  useEffect(() => {
    if (!session || !mySocketId || myTeamId === null || !resolvedId) return;
    if (session.status === 'ended') return;

    const storedKey = `ib_captain_${resolvedId}`;
    const storedTeamId = localStorage.getItem(storedKey);
    if (storedTeamId === null) return;
    if (Number(storedTeamId) !== myTeamId) return;

    const team = session.teams[myTeamId];
    // Slot is empty AND we're not already the captain → reclaim
    if (team && !team.captainSocketId) {
      emit('claim-captain', { teamId: myTeamId });
    }
  }, [session, mySocketId, myTeamId, resolvedId, emit]);

  /* ── Helpers ── */
  function joinByCode() {
    const code = codeInput.trim().toUpperCase();
    if (code.length !== 4) return;
    socket.connect();
    socket.emit('join-by-code', { shortCode: code });
  }

  function joinTeam(teamId) {
    setMyTeamId(teamId);
  }

  function claimCaptain() {
    if (myTeamId === null) return;
    // Persist captain preference so we can auto-reclaim after socket reconnect
    if (resolvedId !== null) {
      localStorage.setItem(`ib_captain_${resolvedId}`, myTeamId);
    }
    emit('claim-captain', { teamId: myTeamId });
  }

  function rollDice() {
    setRolling(true);
    emit('roll-dice');
    setTimeout(() => setRolling(false), 800);
  }

  /* ══════════════════════════════════════════════════
     RENDER — 5 distinct states
  ══════════════════════════════════════════════════ */

  /* 1. No sessionId yet → code entry */
  if (!resolvedId) {
    return (
      <div className="player-page">
        <div className="player-card">
          <div className="setup-hero">🎯</div>
          <h2 style={{ textAlign: 'center', fontWeight: 900 }}>Join Game</h2>
          <p className="subtitle">Enter the 4-letter code shown on the projector</p>
          <div className="code-row">
            <input
              className="code-field"
              value={codeInput}
              onChange={e => setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''))}
              placeholder="XXXX"
              maxLength={4}
              onKeyDown={e => e.key === 'Enter' && joinByCode()}
              autoFocus
            />
            <button className="btn-primary" style={{ width: 'auto', padding: '14px 20px' }} onClick={joinByCode}>
              →
            </button>
          </div>
          {error && <p className="error-msg">{error}</p>}
        </div>
      </div>
    );
  }

  /* 2. Connecting */
  if (!session) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Joining session…</p>
        {error && <p className="error-msg" style={{ marginTop: 8 }}>{error}</p>}
      </div>
    );
  }

  const myTeam     = myTeamId !== null ? session.teams[myTeamId] : null;
  const isCaptain  = myTeam?.captainSocketId === mySocketId;
  const isMyTurn   = session.currentTeamIndex === myTeamId;
  const canRoll    = isCaptain && isMyTurn
                     && session.status === 'playing'
                     && !session.activePrompt
                     && !session.wildcardPending;

  /* 3. Game Ended */
  if (session.status === 'ended') {
    return (
      <div className="end-player">
        <div style={{ fontSize: '3.5rem' }}>🎉</div>
        <h2>That's a wrap!</h2>
        <p>Great energy, {myTeam?.name ?? 'team'}!<br />Time to innovate.</p>
      </div>
    );
  }

  /* 4a. Team NOT yet selected — show picker regardless of game status */
  if (myTeamId === null) {
    return (
      <div className="player-page">
        <div className="player-card">
          <div>
            <div className="session-code-label">Session code</div>
            <div className="session-code-value">{session.shortCode}</div>
          </div>
          <h2 style={{ fontWeight: 900, fontSize: '1.3rem' }}>Choose your team</h2>
          <div className="team-list">
            {session.teams.map((team, i) => (
              <div key={i} className="team-item">
                <div className="team-item-info">
                  <span className="color-dot md" style={{ background: team.color }} />
                  <span>{team.name}</span>
                  {team.captainSocketId && <span className="badge">⭐ Captain ready</span>}
                </div>
                <div className="team-item-actions">
                  <button
                    className="btn-outline"
                    style={{ borderColor: team.color, color: team.color }}
                    onClick={() => joinTeam(i)}
                  >
                    Join
                  </button>
                </div>
              </div>
            ))}
          </div>
          {error && <p className="error-msg">{error}</p>}
          {session.status === 'playing' && (
            <p className="waiting-hint">⚡ Game already started — join a team to participate!</p>
          )}
        </div>
      </div>
    );
  }

  /* 4b. Team selected, game in lobby — locked "waiting" screen, no team switching */
  if (session.status === 'lobby') {
    return (
      <div className="player-page">
        <div className="player-card">
          <div>
            <div className="session-code-label">Session code</div>
            <div className="session-code-value">{session.shortCode}</div>
          </div>

          {/* Team confirmation — locked, no switching */}
          <div className="joined-team-banner" style={{ borderColor: myTeam.color }}>
            <span className="color-dot lg" style={{ background: myTeam.color }} />
            <div>
              <div style={{ fontWeight: 900, fontSize: '1.1rem' }}>You're on {myTeam.name}! 🎉</div>
              <div style={{ fontSize: '.85rem', color: 'var(--text-dim)' }}>Team locked in</div>
            </div>
          </div>

          {/* Captain claim */}
          {!isCaptain && !myTeam.captainSocketId && (
            <button className="btn-outline gold" onClick={claimCaptain} style={{ width: '100%', padding: '12px' }}>
              ⭐ Become Team Captain
            </button>
          )}
          {isCaptain && (
            <div className="captain-confirmed">⭐ You're the Captain! You'll roll the dice.</div>
          )}
          {!isCaptain && myTeam.captainSocketId && (
            <p className="waiting-hint">⭐ Captain assigned — get ready to play!</p>
          )}

          {error && <p className="error-msg">{error}</p>}
          <p className="waiting-hint">⏳ Waiting for host to start the game…</p>
        </div>
      </div>
    );
  }

  /* 5. Playing */
  const activeTeam = session.teams[session.currentTeamIndex];

  return (
    <div className="player-page playing">
      {/* Turn banner */}
      <div
        className="turn-banner"
        style={{ background: isMyTurn ? myTeam.color : activeTeam.color }}
      >
        {isMyTurn ? "🎯 YOUR TEAM'S TURN!" : `${activeTeam.name}'s Turn`}
      </div>

      <div className="player-game-body">
        {/* My team indicator */}
        <div className="my-team-row">
          <span className="color-dot lg" style={{ background: myTeam.color }} />
          <span>{myTeam.name}</span>
          {isCaptain && <span className="badge gold">⭐ Captain</span>}
        </div>

        {/* Mini scoreboard */}
        <div className="mini-board">
          {session.teams.map((t, i) => (
            <div key={i} className={`mini-team${i === session.currentTeamIndex ? ' active' : ''}`}>
              <span className="color-dot sm" style={{ background: t.color }} />
              <span>{t.name}</span>
              <span className="mini-pos">Space {t.position + 1}</span>
            </div>
          ))}
        </div>

        {/* Dice area — shown when it's this team's turn and no active prompt */}
        {isMyTurn && !session.activePrompt && !session.wildcardPending && (
          <div className="dice-area">
            {session.lastDiceRoll && (
              <DiceRoller value={session.lastDiceRoll} rolling={rolling} />
            )}
            {isCaptain ? (
              <button className="btn-roll" onClick={rollDice} disabled={!canRoll || rolling}>
                🎲 Roll the Dice!
              </button>
            ) : myTeam && !myTeam.captainSocketId ? (
              /* Captain slot is empty (e.g. after reconnect) — let this player reclaim */
              <button className="btn-outline gold" onClick={claimCaptain} style={{ width: '100%', padding: '12px' }}>
                ⭐ Claim Captain & Roll
              </button>
            ) : (
              <p className="roll-hint">Waiting for your captain to roll…</p>
            )}
          </div>
        )}

        {/* Waiting for other team */}
        {!isMyTurn && !session.activePrompt && (
          <div className="waiting-turn">
            <p>⏳ Waiting for <strong>{activeTeam.name}</strong>…</p>
            {session.lastDiceRoll && <p>They rolled 🎲 {session.lastDiceRoll}</p>}
          </div>
        )}

        {/* Wildcard notice */}
        {session.wildcardPending && (
          <div className="wildcard-wait">🃏 Wildcard! Host is choosing the category…</div>
        )}

        {error && <p className="error-msg">{error}</p>}
      </div>

      {/* Prompt card overlay */}
      {session.activePrompt?.text && !session.wildcardPending && (
        <PromptCard
          prompt={session.activePrompt}
          isHost={false}
          activeTeam={activeTeam}
          isMyTurn={isMyTurn}
          diceRoll={session.lastDiceRoll}
        />
      )}
    </div>
  );
}

