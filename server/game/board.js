/**
 * BOARD — dynamically generated snake board.
 *
 * Size is controlled by env vars (loaded before this module by dotenv/config):
 *   BOARD_COLS  (default 6) — columns
 *   BOARD_ROWS  (default 4) — rows
 *   Total cells = BOARD_COLS × BOARD_ROWS
 *
 * Visual layout example for 6 cols × 4 rows:
 *
 *   Row 0  →   [ 0][ 1][ 2][ 3][ 4][ 5]
 *   Row 1  ←   [11][10][ 9][ 8][ 7][ 6]
 *   Row 2  →   [12][13][14][15][16][17]
 *   Row 3  ←   [23][22][21][20][19][18]
 *
 * Type distribution (per 6-cell cycle, offset by row for variety):
 *   move (×2), talk (×2), create (×1), wildcard (×1)
 */

export const BOARD_COLS = Math.max(2, parseInt(process.env.BOARD_COLS ?? '6', 10));
export const BOARD_ROWS = Math.max(2, parseInt(process.env.BOARD_ROWS ?? '4', 10));

const TOTAL      = BOARD_COLS * BOARD_ROWS;
const TYPE_CYCLE = ['move', 'talk', 'create', 'move', 'talk', 'wildcard'];

/**
 * Generate a snake board of `cols × rows` cells.
 * The type cycle is offset by one position per row so adjacent rows
 * have different starting types.
 */
const BOARD = Array.from({ length: TOTAL }, (_, i) => {
  const row = Math.floor(i / BOARD_COLS);
  const col = i % BOARD_COLS;
  return TYPE_CYCLE[(col + row) % TYPE_CYCLE.length];
});

export const BOARD_SIZE = BOARD.length;
export default BOARD;

