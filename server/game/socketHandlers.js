import db from '../db.js';
import {
  getSession,
  getSessionByShortCode,
  deleteSession,
  serializeSession,
} from './sessionStore.js';
import sessions from './sessionStore.js';

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Broadcast full serialized state to everyone in the session room. */
function broadcast(io, sessionId, session) {
  io.to(sessionId).emit('state-update', serializeSession(session));
}

/**
 * Pick a random enabled prompt of the given type, skipping already-used IDs.
 * If every prompt of this type has been used, clears only those IDs and picks fresh,
 * so the game never gets stuck.
 */
function pickPrompt(session, type) {
  const excluded = [...session.usedPromptIds];

  const runQuery = (ids) => {
    if (ids.length > 0) {
      const ph = ids.map(() => '?').join(',');
      return db
        .prepare(
          `SELECT * FROM prompts
           WHERE type = ? AND enabled = 1 AND id NOT IN (${ph})
           ORDER BY RANDOM() LIMIT 1`
        )
        .get(type, ...ids);
    }
    return db
      .prepare(
        'SELECT * FROM prompts WHERE type = ? AND enabled = 1 ORDER BY RANDOM() LIMIT 1'
      )
      .get(type);
  };

  let prompt = runQuery(excluded);

  // All prompts of this type exhausted — reset just this type's IDs
  if (!prompt) {
    const typeIds = db
      .prepare('SELECT id FROM prompts WHERE type = ? AND enabled = 1')
      .all(type)
      .map((r) => r.id);
    typeIds.forEach((id) => session.usedPromptIds.delete(id));
    prompt = runQuery([]);
  }

  if (prompt) session.usedPromptIds.add(prompt.id);

  return prompt ?? { id: null, text: "No prompt available — your team makes one up!", type };
}

// ── Handler registration ───────────────────────────────────────────────────────

/**
 * Attach all Socket.io game event handlers to the io instance.
 * @param {import('socket.io').Server} io
 */
export function registerSocketHandlers(io) {
  io.on('connection', (socket) => {

    // ── join-session ─────────────────────────────────────────────────────────
    // Payload: { sessionId, teamId?, prevSocketId? }
    // teamId absent/null → host join; number → player join
    // prevSocketId → reconnect: if the old socket ID was a captain, update to new ID
    socket.on('join-session', ({ sessionId, teamId, prevSocketId } = {}) => {
      const session = getSession(sessionId);
      if (!session) {
        return socket.emit('error', { message: 'Session not found.' });
      }

      socket.join(sessionId);

      // Register host socket (first connection without teamId)
      if (teamId === undefined || teamId === null) {
        if (!session.hostSocketId) {
          session.hostSocketId = socket.id;
        }
      }

      // Restore captain role after reconnect: if the previous socket ID was stored
      // as a team's captain, update it to the new socket ID so isCaptain stays true.
      if (prevSocketId && prevSocketId !== socket.id) {
        for (const team of session.teams) {
          if (team.captainSocketId === prevSocketId) {
            team.captainSocketId = socket.id;
          }
        }
      }

      // Send current state only to this socket (others already have it)
      socket.emit('state-update', serializeSession(session));
    });

    // ── join-by-code ─────────────────────────────────────────────────────────
    // Fallback join using the 4-char short code shown on the host screen
    socket.on('join-by-code', ({ shortCode } = {}) => {
      const session = getSessionByShortCode(shortCode);
      if (!session) {
        return socket.emit('error', { message: 'Game not found. Check your code and try again.' });
      }

      socket.join(session.id);
      // Tell the client which sessionId to use going forward
      socket.emit('session-found', { sessionId: session.id });
      socket.emit('state-update', serializeSession(session));
    });

    // ── start-game ───────────────────────────────────────────────────────────
    // Host explicitly starts the game (lobby → playing)
    socket.on('start-game', ({ sessionId } = {}) => {
      const session = getSession(sessionId);
      if (!session) return socket.emit('error', { message: 'Session not found.' });
      if (socket.id !== session.hostSocketId)
        return socket.emit('error', { message: 'Only the host can start the game.' });
      if (session.status !== 'lobby')
        return socket.emit('error', { message: 'Game is already started or ended.' });

      session.status = 'playing';
      broadcast(io, sessionId, session);
    });

    // ── claim-captain ────────────────────────────────────────────────────────
    // A player claims the captain role for their team
    socket.on('claim-captain', ({ sessionId, teamId } = {}) => {
      const session = getSession(sessionId);
      if (!session) return socket.emit('error', { message: 'Session not found.' });
      if (session.status === 'ended')
        return socket.emit('error', { message: 'Game has ended.' });

      const team = session.teams[teamId];
      if (!team) return socket.emit('error', { message: 'Team not found.' });
      if (team.captainSocketId)
        return socket.emit('error', { message: `${team.name} already has a captain.` });

      team.captainSocketId = socket.id;
      broadcast(io, sessionId, session);
    });

    // ── roll-dice ────────────────────────────────────────────────────────────
    // Active team's captain rolls the dice
    socket.on('roll-dice', ({ sessionId } = {}) => {
      const session = getSession(sessionId);
      if (!session) return socket.emit('error', { message: 'Session not found.' });
      if (session.status !== 'playing')
        return socket.emit('error', { message: 'Game is not in progress.' });
      if (session.activePrompt || session.wildcardPending)
        return socket.emit('error', { message: 'Complete the current prompt first.' });

      const activeTeam = session.teams[session.currentTeamIndex];
      if (socket.id !== activeTeam.captainSocketId) {
        return socket.emit('error', {
          message: `Only ${activeTeam.name}'s captain can roll the dice now.`,
        });
      }

      // Dice roll 1–6
      const roll = Math.ceil(Math.random() * 6);
      const newPosition = Math.min(activeTeam.position + roll, session.board.length - 1);
      activeTeam.position = newPosition;
      session.lastDiceRoll = roll;

      const spaceType = session.board[newPosition];

      if (spaceType === 'wildcard') {
        // Host must pick the type before a prompt is shown
        session.activePrompt = { id: null, text: null, type: 'wildcard' };
        session.wildcardPending = true;
      } else {
        session.activePrompt = pickPrompt(session, spaceType);
        session.wildcardPending = false;
      }

      broadcast(io, sessionId, session);
    });

    // ── pick-type ────────────────────────────────────────────────────────────
    // Host resolves a Wildcard by choosing move | talk | create
    socket.on('pick-type', ({ sessionId, type } = {}) => {
      const session = getSession(sessionId);
      if (!session) return socket.emit('error', { message: 'Session not found.' });
      if (socket.id !== session.hostSocketId)
        return socket.emit('error', { message: 'Only the host can pick the type.' });
      if (!session.wildcardPending)
        return socket.emit('error', { message: 'No wildcard choice pending.' });

      const validTypes = ['move', 'talk', 'create'];
      if (!validTypes.includes(type))
        return socket.emit('error', { message: `Type must be one of: ${validTypes.join(', ')}.` });

      const prompt = pickPrompt(session, type);
      session.activePrompt = { ...prompt, wildcardType: type };
      session.wildcardPending = false;

      broadcast(io, sessionId, session);
    });

    // ── confirm-done ─────────────────────────────────────────────────────────
    // Host confirms the team completed the prompt → advance to next team's turn
    socket.on('confirm-done', ({ sessionId } = {}) => {
      const session = getSession(sessionId);
      if (!session) return socket.emit('error', { message: 'Session not found.' });
      if (socket.id !== session.hostSocketId)
        return socket.emit('error', { message: 'Only the host can confirm completion.' });

      session.activePrompt = null;
      session.wildcardPending = false;
      session.lastDiceRoll = null;
      session.currentTeamIndex =
        (session.currentTeamIndex + 1) % session.teams.length;

      broadcast(io, sessionId, session);
    });

    // ── end-game ─────────────────────────────────────────────────────────────
    // Host ends the game at any time
    socket.on('end-game', ({ sessionId } = {}) => {
      const session = getSession(sessionId);
      if (!session) return socket.emit('error', { message: 'Session not found.' });
      if (socket.id !== session.hostSocketId)
        return socket.emit('error', { message: 'Only the host can end the game.' });

      session.status = 'ended';
      broadcast(io, sessionId, session);

      // Clean up session from memory after 60 s (gives clients time to read end state)
      setTimeout(() => deleteSession(sessionId), 60_000);
    });

    // ── disconnect ───────────────────────────────────────────────────────────
    // Release captain/host roles on disconnect so another device can re-claim.
    // During an active game the captain slot is preserved for a short grace period
    // so a brief reconnect doesn't disrupt the session.
    socket.on('disconnect', () => {
      for (const session of sessions.values()) {
        let changed = false;

        // Release captain role
        for (const team of session.teams) {
          if (team.captainSocketId === socket.id) {
            if (session.status === 'playing') {
              // Grace period: keep the slot reserved so the captain can reclaim
              // after reconnect without another player being able to steal it.
              // Clear after 15 s if they don't come back.
              const teamRef = team;
              const oldSocketId = socket.id;
              setTimeout(() => {
                // Only clear if the socket ID hasn't been refreshed (no reconnect yet)
                if (teamRef.captainSocketId === oldSocketId) {
                  teamRef.captainSocketId = null;
                  broadcast(io, session.id, session);
                }
              }, 15_000);
            } else {
              team.captainSocketId = null;
              changed = true;
            }
          }
        }

        // Release host reference (host may reload / reconnect)
        if (session.hostSocketId === socket.id) {
          session.hostSocketId = null;
          changed = true;
        }

        if (changed) {
          broadcast(io, session.id, session);
        }
      }
    });
  });
}

