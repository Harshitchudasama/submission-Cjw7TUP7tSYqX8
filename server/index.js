import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import './db.js'; // initialise SQLite + seed on first run
import sessionsRouter from './routes/sessions.js';
import adminRouter from './routes/admin.js';
import { registerSocketHandlers } from './game/socketHandlers.js';

const PORT     = process.env.PORT     || 3001;
const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';

// __dirname equivalent for ES modules
const __dirname = dirname(fileURLToPath(import.meta.url));
// client/dist is one level up from server/
const DIST_PATH = join(__dirname, '..', 'client', 'dist');
const IS_PROD   = existsSync(DIST_PATH);

const app        = express();
const httpServer = createServer(app);

// In production the SPA is served from the same origin — no CORS needed.
// In dev the Vite dev server runs on a different port, so we allow BASE_URL.
const io = new Server(httpServer, {
  cors: IS_PROD ? false : { origin: BASE_URL, methods: ['GET', 'POST'] },
});

if (!IS_PROD) {
  app.use(cors({ origin: BASE_URL }));
}
app.use(express.json());

// ── API routes ────────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => res.json({ ok: true, mode: IS_PROD ? 'production' : 'dev' }));
app.use('/api/sessions', sessionsRouter);
app.use('/api/admin', adminRouter);

// ── Socket.io ─────────────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log('socket connected:', socket.id);
  socket.on('disconnect', () => console.log('socket disconnected:', socket.id));
});
registerSocketHandlers(io);

// ── Static files (production only) ───────────────────────────────────────────
// Must come AFTER API routes so /api/* is never swallowed by the SPA catch-all.
if (IS_PROD) {
  app.use(express.static(DIST_PATH));
  // SPA fallback — serve index.html for any non-API path
  app.get('*', (_req, res) => res.sendFile(join(DIST_PATH, 'index.html')));
  console.log(`Serving React SPA from ${DIST_PATH}`);
}

httpServer.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}  [${IS_PROD ? 'PRODUCTION' : 'DEV'}]`);
});

