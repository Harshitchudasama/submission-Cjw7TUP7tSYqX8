import Database from 'better-sqlite3';
import { mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, 'data');
const DB_PATH = join(DATA_DIR, 'app.db');

// Ensure data/ directory exists
mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(DB_PATH);

// Enable WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');

// --- Schema ---
db.exec(`
  CREATE TABLE IF NOT EXISTS prompts (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    text    TEXT    NOT NULL,
    type    TEXT    NOT NULL CHECK(type IN ('move','talk','create','wildcard')),
    enabled INTEGER NOT NULL DEFAULT 1
  );
`);

// --- Seed (only if table is empty) ---
const count = db.prepare('SELECT COUNT(*) as n FROM prompts').get().n;

if (count === 0) {
  const insert = db.prepare(
    'INSERT INTO prompts (text, type) VALUES (@text, @type)'
  );

  const seed = db.transaction((prompts) => {
    for (const p of prompts) insert.run(p);
  });

  seed([
    // ── MOVE (10) ──────────────────────────────────────────────────────────
    {
      text: 'Stand up and do 10 jumping jacks together — on the count of three!',
      type: 'move',
    },
    {
      text: 'Everyone stretch your arms wide and hold a superhero pose for 10 seconds.',
      type: 'move',
    },
    {
      text: "Do your best 'robot walk' from your seat to the door and back.",
      type: 'move',
    },
    {
      text: 'Form a human knot — hold hands across the circle, then untangle without letting go.',
      type: 'move',
    },
    {
      text: 'Run a rock-paper-scissors tournament: winners play each other until one champion remains.',
      type: 'move',
    },
    {
      text: 'Walk to every other person in the room and give them a high-five.',
      type: 'move',
    },
    {
      text: 'Do 5 squats as a team on the count of three — stay in sync!',
      type: 'move',
    },
    {
      text: 'Walk to the other side of the room and back in the slowest slow motion possible.',
      type: 'move',
    },
    {
      text: "Everyone stand and do a full group stretch for 30 seconds — team captain leads the moves.",
      type: 'move',
    },
    {
      text: 'Play one round of "Invisible Jump Rope" — mime it together with full commitment.',
      type: 'move',
    },

    // ── TALK (10) ──────────────────────────────────────────────────────────
    {
      text: 'Each person shares one word that describes their current mood. No explanations — just the word.',
      type: 'talk',
    },
    {
      text: "Go around the room: what's one unexpected skill you have outside of work?",
      type: 'talk',
    },
    {
      text: 'Share the most interesting place you have visited in the last 12 months.',
      type: 'talk',
    },
    {
      text: "Each person names one thing they're genuinely excited about right now.",
      type: 'talk',
    },
    {
      text: "Describe your job to a 10-year-old in exactly one sentence — keep it simple!",
      type: 'talk',
    },
    {
      text: 'Share the best piece of advice you have ever received. One sentence each.',
      type: 'talk',
    },
    {
      text: "What's one thing you wish you'd known at the very start of your career?",
      type: 'talk',
    },
    {
      text: 'Name one technology you believe will change everything in the next 5 years.',
      type: 'talk',
    },
    {
      text: 'If your team were a movie genre, what would it be and why? Quick answers!',
      type: 'talk',
    },
    {
      text: "Each person completes this sentence: 'I do my best thinking when…'",
      type: 'talk',
    },

    // ── CREATE (10) ────────────────────────────────────────────────────────
    {
      text: 'Sketch a logo for your team in 60 seconds — pick the best one and explain it.',
      type: 'create',
    },
    {
      text: 'In 60 seconds, invent a new product that solves a problem somewhere in this room.',
      type: 'create',
    },
    {
      text: 'Write a 3-word mission statement for your team — vote on the best one.',
      type: 'create',
    },
    {
      text: 'Design a team handshake right now and perform it for the room.',
      type: 'create',
    },
    {
      text: 'Create a 2-word team cheer, agree on it in 30 seconds, then shout it together.',
      type: 'create',
    },
    {
      text: 'Draw the best doodle that represents "innovation" in 45 seconds. Share it.',
      type: 'create',
    },
    {
      text: 'In pairs, mime a work task silently — the rest of the team guesses what it is.',
      type: 'create',
    },
    {
      text: 'Come up with a startup name that combines the two biggest interests on your team.',
      type: 'create',
    },
    {
      text: 'Write the most fun one-sentence tagline for the product or service you work on.',
      type: 'create',
    },
    {
      text: 'Fold a piece of paper into anything in 60 seconds. Name your creation and explain it.',
      type: 'create',
    },
  ]);

  console.log('DB seeded with 30 prompts.');
}

export default db;

