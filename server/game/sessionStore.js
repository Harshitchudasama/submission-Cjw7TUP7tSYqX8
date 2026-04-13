import { nanoid } from 'nanoid';
import BOARD, { BOARD_COLS } from './board.js';

// Palette of 6 distinct team colors
const TEAM_COLORS = ['#E63946', '#457B9D', '#2DC653', '#F4A261', '#9B5DE5', '#F72585'];

// Shared in-memory store: Map<sessionId, GameState>
const sessions = new Map();

// Secondary index for quick short-code lookups: Map<shortCode, sessionId>
const byShortCode = new Map();

/**
 * Generate a 4-character uppercase alphanumeric short code
 * that is not already in use.
 */
function generateShortCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no confusable chars (0/O, 1/I)
  let code;
  do {
    code = Array.from({ length: 4 }, () =>
      chars[Math.floor(Math.random() * chars.length)]
    ).join('');
  } while (byShortCode.has(code));
  return code;
}

/**
 * Create a new game session.
 * @param {string[]} teamNames - 2–6 non-empty team names
 * @returns {GameState}
 */
export function createSession(teamNames) {
  const id = nanoid(10);
  const shortCode = generateShortCode();

  const teams = teamNames.map((name, i) => ({
    id: i,
    name: name.trim(),
    color: TEAM_COLORS[i % TEAM_COLORS.length],
    position: 0,        // board index (0 = start)
    captainSocketId: null,
  }));

  /** @type {GameState} */
  const session = {
    id,
    shortCode,
    status: 'lobby',   // 'lobby' | 'playing' | 'ended'
    hostSocketId: null,
    teams,
    board: BOARD,
    boardCols: BOARD_COLS,   // needed by the client to render the grid
    currentTeamIndex: 0,
    usedPromptIds: new Set(),
    activePrompt: null,    // { id, text, type } | null
    wildcardPending: false, // true while host is choosing type after Wildcard
    lastDiceRoll: null,    // 1–6 | null
  };

  sessions.set(id, session);
  byShortCode.set(shortCode, id);

  return session;
}

/** @returns {GameState | undefined} */
export function getSession(id) {
  return sessions.get(id);
}

/** @returns {GameState | undefined} */
export function getSessionByShortCode(code) {
  const id = byShortCode.get(code?.toUpperCase());
  return id ? sessions.get(id) : undefined;
}

export function deleteSession(id) {
  const session = sessions.get(id);
  if (session) {
    byShortCode.delete(session.shortCode);
    sessions.delete(id);
  }
}

/**
 * Serialize a GameState for JSON transport.
 * Converts the usedPromptIds Set → Array so it's JSON-safe.
 * @param {GameState} session
 */
export function serializeSession(session) {
  return {
    ...session,
    usedPromptIds: [...session.usedPromptIds],
  };
}

export default sessions;

