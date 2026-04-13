import { Router } from 'express';
import QRCode from 'qrcode';
import { networkInterfaces } from 'os';
import { createSession, getSession, serializeSession } from '../game/sessionStore.js';

/**
 * Returns the first non-loopback IPv4 address of this machine, or null.
 * Used to make QR codes work on mobile devices connected to the same WiFi.
 */
function getLocalIP() {
  const nets = networkInterfaces();
  for (const ifaces of Object.values(nets)) {
    for (const iface of ifaces) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return null;
}

/**
 * Resolve the base URL for QR / join links.
 * When BASE_URL contains "localhost" or "127.0.0.1" we substitute the
 * machine's LAN IP so that mobile devices on the same network can scan.
 */
function resolveJoinBase() {
  const base = process.env.BASE_URL || 'http://localhost:3001';
  if (/localhost|127\.0\.0\.1/.test(base)) {
    const ip = getLocalIP();
    if (ip) return base.replace(/localhost|127\.0\.0\.1/, ip);
  }
  return base;
}

const router = Router();

/**
 * POST /api/sessions
 * Body: { teamNames: string[] }   (2–6 items)
 * Returns: { sessionId, shortCode, qrDataUrl, joinUrl, session }
 */
router.post('/', async (req, res) => {
  const { teamNames } = req.body;

  // --- Validation ---
  if (!Array.isArray(teamNames) || teamNames.length < 2 || teamNames.length > 6) {
    return res.status(400).json({ error: 'teamNames must be an array of 2–6 items.' });
  }

  const cleaned = teamNames.map((n) => (typeof n === 'string' ? n.trim() : ''));
  if (cleaned.some((n) => n.length === 0)) {
    return res.status(400).json({ error: 'Team names must be non-empty strings.' });
  }

  // --- Create session ---
  const session = createSession(cleaned);

  // --- Build join URL (uses LAN IP when BASE_URL is localhost) ---
  const joinBase = resolveJoinBase();
  const joinUrl  = `${joinBase}/join/${session.id}`;

  // --- Generate QR code pointing to LAN-accessible URL ---
  const qrDataUrl = await QRCode.toDataURL(joinUrl, {
    width: 300,
    margin: 2,
    color: { dark: '#1a1a2e', light: '#ffffff' },
  });

  return res.status(201).json({
    sessionId: session.id,
    shortCode: session.shortCode,
    qrDataUrl,
    joinUrl,
    session: serializeSession(session),
  });
});

/**
 * GET /api/sessions/:id
 * Returns current serialized session state (useful for reconnect / page refresh).
 */
router.get('/:id', (req, res) => {
  const session = getSession(req.params.id);
  if (!session) return res.status(404).json({ error: 'Session not found.' });
  return res.json(serializeSession(session));
});

export default router;



