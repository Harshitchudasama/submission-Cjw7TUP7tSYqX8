import { useState, useEffect, useCallback, useRef } from 'react';
import socket from '../socket';

/**
 * Connects the singleton socket to a session room and keeps game state in sync.
 *
 * @param {string|null} sessionId  - session to join; null = not ready yet
 * @param {'host'|'player'} role   - host joins without teamId so the server records hostSocketId
 * @returns {{ session, mySocketId, error, emit }}
 */
export function useGameSession(sessionId, role = 'player') {
  const [session, setSession] = useState(null);
  const [mySocketId, setMySocketId] = useState(socket.id ?? null);
  const [error, setError] = useState(null);

  // Track the most recent socket ID so we can send it as prevSocketId on reconnect,
  // allowing the server to restore the captain role when the socket ID changes.
  const prevSocketIdRef = useRef(socket.id ?? null);

  useEffect(() => {
    if (!sessionId) return;

    function onConnect() {
      const prevSocketId = prevSocketIdRef.current;
      prevSocketIdRef.current = socket.id;
      setMySocketId(socket.id);
      socket.emit('join-session', {
        sessionId,
        // host sends null teamId so the server registers this socket as the host
        teamId: role === 'host' ? null : undefined,
        // on reconnect send the old socket ID so the server can restore captain role
        prevSocketId: prevSocketId && prevSocketId !== socket.id ? prevSocketId : undefined,
      });
    }

    function onStateUpdate(state) {
      setSession(state);
    }

    function onGameError({ message }) {
      setError(message);
      setTimeout(() => setError(null), 4000);
    }

    socket.on('connect', onConnect);
    socket.on('state-update', onStateUpdate);
    socket.on('error', onGameError);

    // Already connected (e.g. navigated from another route)
    if (socket.connected) {
      onConnect();
    } else {
      socket.connect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('state-update', onStateUpdate);
      socket.off('error', onGameError);
    };
  }, [sessionId, role]);

  /** Emit an event with sessionId automatically included in the payload. */
  const emit = useCallback(
    (event, extra = {}) => socket.emit(event, { sessionId, ...extra }),
    [sessionId],
  );

  return { session, mySocketId, error, emit };
}

