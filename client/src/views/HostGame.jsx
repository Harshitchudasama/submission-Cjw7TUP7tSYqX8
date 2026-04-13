import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { useGameSession } from '../hooks/useGameSession.js';
import GameBoard  from '../components/GameBoard.jsx';
import PromptCard from '../components/PromptCard.jsx';
import QRDisplay  from '../components/QRDisplay.jsx';
import { TYPE_CONFIG } from '../constants.js';

/**
 * Host / projector view — Step 5.
 * Left column (60%): game board + team legend.
 * Right column (40%): QR code, controls, wildcard picker.
 * Full-screen prompt overlay when a prompt is active.
 */
export default function HostGame() {
  const { sessionId } = useParams();
  const { state }     = useLocation();
  const navigate      = useNavigate();

  const { session, error, emit } = useGameSession(sessionId, 'host');

  // QR + joinUrl from navigation state or sessionStorage (survives page refresh)
  const qrDataUrl = state?.qrDataUrl ?? sessionStorage.getItem(`qr_${sessionId}`);
  const shortCode = state?.shortCode ?? session?.shortCode;
  const joinUrl   = state?.joinUrl   ?? sessionStorage.getItem(`joinUrl_${sessionId}`);

  /* ── Loading ── */
  if (!session) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Connecting to session…</p>
        {error && <p className="error-msg">{error}</p>}
      </div>
    );
  }

  const { status, teams, currentTeamIndex, activePrompt, wildcardPending, lastDiceRoll, board, boardCols } = session;
  const activeTeam = teams[currentTeamIndex];
  const isLobby   = status === 'lobby';
  const isPlaying = status === 'playing';
  const isEnded   = status === 'ended';

  function handleEndGame() {
    emit('end-game');
    setTimeout(() => navigate('/'), 3000);
  }

  return (
    <div className="host-game">

      {/* ── Left: Board ── */}
      <div className="host-board-col">
        <div className="host-header">
          <h2>🎯 Ice Breaker Game</h2>
          <span className={`status-badge status-${status}`}>
            {isLobby   && 'Waiting for players'}
            {isPlaying && `${activeTeam.name}'s Turn`}
            {isEnded   && 'Session Complete'}
          </span>
        </div>

        <GameBoard board={board} teams={teams} currentTeamIndex={currentTeamIndex} boardCols={boardCols ?? 6} />

        {/* Team legend */}
        <div className="team-legend">
          {teams.map((team, i) => (
            <div key={i} className={`legend-item${i === currentTeamIndex && isPlaying ? ' active' : ''}`}>
              <span className="legend-dot" style={{ background: team.color }} />
              <span>{team.name}</span>
              {team.captainSocketId && <span className="captain-label">⭐ Captain ready</span>}
            </div>
          ))}
        </div>

        {lastDiceRoll && (
          <div className="dice-result-host">
            🎲 {activeTeam.name} rolled <strong>{lastDiceRoll}</strong>
            {' → '} Space {activeTeam.position + 1}
            {' '}<span style={{ color: TYPE_CONFIG[board[activeTeam.position]]?.color }}>
              ({TYPE_CONFIG[board[activeTeam.position]]?.label})
            </span>
          </div>
        )}
      </div>

      {/* ── Right: Sidebar ── */}
      <div className="host-sidebar">
        {qrDataUrl && <QRDisplay qrDataUrl={qrDataUrl} shortCode={shortCode} joinUrl={joinUrl} />}

        {error && <p className="error-msg">{error}</p>}

        <div className="host-controls">
          {/* Lobby: start button */}
          {isLobby && (
            <button className="btn-primary" onClick={() => emit('start-game')}>
              ▶ Start Game
            </button>
          )}

          {/* Wildcard type picker */}
          {isPlaying && wildcardPending && (
            <div className="wildcard-picker">
              <h3>🃏 Wildcard! Choose a category:</h3>
              {['move', 'talk', 'create'].map(type => (
                <button
                  key={type}
                  className="btn-type"
                  style={{ '--type-color': TYPE_CONFIG[type].color }}
                  onClick={() => emit('pick-type', { type })}
                >
                  {TYPE_CONFIG[type].icon} {TYPE_CONFIG[type].label}
                </button>
              ))}
            </div>
          )}

          {/* Confirm Done — shown while prompt is active but not wildcard-pending */}
          {isPlaying && activePrompt?.text && !wildcardPending && (
            <button className="btn-success" onClick={() => emit('confirm-done')}>
              ✅ Team is Done — Next Turn
            </button>
          )}

          {/* End game */}
          {!isEnded && (
            <button className="btn-danger" onClick={handleEndGame}>
              🔚 End Game
            </button>
          )}

          {isEnded && (
            <div className="end-screen-host">
              <h2>🎉 Great Session!</h2>
              <p style={{ color: 'var(--text-dim)' }}>
                The room is warmed up and ready to innovate.
              </p>
              <button className="btn-primary" onClick={() => navigate('/')}>
                ＋ New Session
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Full-screen prompt overlay ── */}
      {activePrompt?.text && !wildcardPending && (
        <PromptCard
          prompt={activePrompt}
          isHost={true}
          onDone={() => emit('confirm-done')}
          activeTeam={activeTeam}
          diceRoll={lastDiceRoll}
        />
      )}
    </div>
  );
}

