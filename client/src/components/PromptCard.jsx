import { useEffect } from 'react';
import { TYPE_CONFIG } from '../constants.js';

/**
 * Full-screen prompt overlay shown on both host and player screens.
 *
 * - Host view    : shows active team + dice result + "✅ Team is Done!" button
 * - Player view  : highlights YOUR TURN vs. spectator mode
 *
 * ESC key triggers onDone for the host.
 *
 * @param {{
 *   prompt:     object,
 *   isHost:     boolean,
 *   onDone?:    () => void,
 *   activeTeam: { name: string, color: string, position: number } | null,
 *   isMyTurn:   boolean | null,   // null = host, true/false = player
 *   diceRoll:   number | null,
 * }} props
 */
export default function PromptCard({
  prompt,
  isHost = false,
  onDone,
  activeTeam = null,
  isMyTurn = null,
  diceRoll = null,
}) {
  const effectiveType = prompt?.wildcardType ?? prompt?.type;
  const cfg = TYPE_CONFIG[effectiveType] ?? TYPE_CONFIG.move;

  // Allow host to confirm with ESC
  useEffect(() => {
    if (!isHost || !onDone) return;
    function onKey(e) {
      if (e.key === 'Escape') onDone();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isHost, onDone]);

  // Spectator mode: player watching another team's turn
  const isSpectator = isMyTurn === false;

  return (
    <div
      className={`prompt-overlay${isSpectator ? ' prompt-overlay--spectator' : ''}`}
      style={{ '--type-color': cfg.color }}
      role="dialog"
      aria-modal="true"
      aria-label={`${cfg.label} activity prompt`}
    >
      {/* Subtle radial pattern for depth */}
      <div className="prompt-bg-pattern" aria-hidden="true" />

      <div className="prompt-content">

        {/* ── Team context banner ── */}
        {activeTeam && (
          <div
            className={`prompt-team-ctx${isMyTurn === true ? ' prompt-team-ctx--mine' : isSpectator ? ' prompt-team-ctx--spectator' : ''}`}
            style={{ '--team-color': activeTeam.color }}
          >
            <span className="color-dot md" style={{ background: activeTeam.color }} />
            <span className="prompt-team-ctx-label">
              {isMyTurn === true  && '🎯 YOUR TURN'}
              {isMyTurn === false && '👀 Watching'}
              {isMyTurn === null  && activeTeam.name}
            </span>
            {(isMyTurn !== null) && (
              <span className="prompt-team-ctx-name">{activeTeam.name}</span>
            )}
            {diceRoll != null && (
              <span className="prompt-dice-pill">
                🎲 {diceRoll} → Space {activeTeam.position + 1}
              </span>
            )}
          </div>
        )}

        {/* Type badge */}
        <div className="prompt-type-badge">
          <span className="prompt-type-icon">{cfg.icon}</span>
          <span className="prompt-type-text">{cfg.label}</span>
        </div>

        {/* Prompt text — main focus */}
        <p className="prompt-text">{prompt.text}</p>

        {/* Action area */}
        {isHost && onDone ? (
          <div className="prompt-host-actions">
            <button
              className="btn-prompt-done"
              onClick={onDone}
              autoFocus
            >
              ✅ Team is Done — Next Turn
            </button>
            <span className="prompt-esc-hint">or press ESC</span>
          </div>
        ) : isMyTurn === true ? (
          <div className="prompt-player-footer">
            <span className="prompt-player-hint">
              🤝 Complete the challenge as a team!
            </span>
            <span className="prompt-host-controls-note">
              Host will advance when you're done.
            </span>
          </div>
        ) : (
          <div className="prompt-player-footer prompt-player-footer--watching">
            <span className="prompt-player-hint">
              👀 Watch {activeTeam?.name ?? 'the team'} complete their challenge
            </span>
            <span className="prompt-host-controls-note">
              Host will advance when they're done.
            </span>
          </div>
        )}

      </div>
    </div>
  );
}

