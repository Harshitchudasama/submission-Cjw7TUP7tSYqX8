import { Router } from 'express';
import db from '../db.js';

const router = Router();

const VALID_TYPES = ['move', 'talk', 'create', 'wildcard'];

// ── Auth middleware ───────────────────────────────────────────────────────────
// Minimal protection: ?key=<ADMIN_KEY> query param.
// Designed for internal / facilitator use only.
function requireKey(req, res, next) {
  const { key } = req.query;
  if (!key || key !== process.env.ADMIN_KEY) {
    return res.status(401).json({ error: 'Invalid or missing admin key.' });
  }
  next();
}

router.use(requireKey);

// ── GET /api/admin/prompts?type=move ─────────────────────────────────────────
router.get('/prompts', (req, res) => {
  const { type } = req.query;

  let stmt;
  if (type && VALID_TYPES.includes(type)) {
    stmt = db
      .prepare('SELECT * FROM prompts WHERE type = ? ORDER BY id')
      .all(type);
  } else {
    stmt = db.prepare('SELECT * FROM prompts ORDER BY type, id').all();
  }

  return res.json(stmt);
});

// ── POST /api/admin/prompts ───────────────────────────────────────────────────
router.post('/prompts', (req, res) => {
  const { text, type } = req.body;

  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    return res.status(400).json({ error: 'text is required.' });
  }
  if (!VALID_TYPES.includes(type)) {
    return res
      .status(400)
      .json({ error: `type must be one of: ${VALID_TYPES.join(', ')}.` });
  }

  const result = db
    .prepare('INSERT INTO prompts (text, type) VALUES (?, ?)')
    .run(text.trim(), type);

  const created = db
    .prepare('SELECT * FROM prompts WHERE id = ?')
    .get(result.lastInsertRowid);

  return res.status(201).json(created);
});

// ── PUT /api/admin/prompts/:id ────────────────────────────────────────────────
router.put('/prompts/:id', (req, res) => {
  const id = Number(req.params.id);
  const { text, type, enabled } = req.body;

  const existing = db.prepare('SELECT * FROM prompts WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Prompt not found.' });

  // Build partial update — only change provided fields
  const newText = typeof text === 'string' && text.trim() ? text.trim() : existing.text;
  const newType = VALID_TYPES.includes(type) ? type : existing.type;
  const newEnabled = enabled !== undefined ? (enabled ? 1 : 0) : existing.enabled;

  db.prepare(
    'UPDATE prompts SET text = ?, type = ?, enabled = ? WHERE id = ?'
  ).run(newText, newType, newEnabled, id);

  const updated = db.prepare('SELECT * FROM prompts WHERE id = ?').get(id);
  return res.json(updated);
});

// ── DELETE /api/admin/prompts/:id ─────────────────────────────────────────────
router.delete('/prompts/:id', (req, res) => {
  const id = Number(req.params.id);

  const existing = db.prepare('SELECT id FROM prompts WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Prompt not found.' });

  db.prepare('DELETE FROM prompts WHERE id = ?').run(id);
  return res.status(204).send();
});

export default router;

