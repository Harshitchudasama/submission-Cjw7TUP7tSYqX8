import { useEffect, useRef, useState } from 'react';
import { TYPE_CONFIG } from '../constants.js';

/**
 * Compute CSS grid position for a logical board index using the snake layout.
 * Works for any number of columns.
 */
function getGridPos(index, cols) {
  const row      = Math.floor(index / cols);
  const colInRow = index % cols;
  const col      = row % 2 === 0 ? colInRow : (cols - 1) - colInRow;
  return { row: row + 1, col: col + 1 }; // CSS Grid is 1-indexed
}

/**
 * Game board — dynamic CSS Grid snake with team tokens.
 *
 * Tokens get a pulse animation for 1 s after their team moves.
 *
 * @param {{
 *   board:            string[],
 *   teams:            object[],
 *   currentTeamIndex: number,
 *   boardCols:        number,
 * }} props
 */
export default function GameBoard({ board = [], teams = [], currentTeamIndex = 0, boardCols = 6 }) {
  const boardRows     = Math.ceil(board.length / boardCols);
  const activePos     = teams[currentTeamIndex]?.position ?? -1;
  const prevPositions = useRef(teams.map(t => t.position));
  const [pulsing, setPulsing] = useState(new Set()); // set of team IDs currently pulsing

  // Detect position changes → trigger pulse animation
  useEffect(() => {
    const movedIds = new Set();
    teams.forEach((t, i) => {
      if (prevPositions.current[i] !== undefined && prevPositions.current[i] !== t.position) {
        movedIds.add(t.id);
      }
    });
    prevPositions.current = teams.map(t => t.position);

    if (movedIds.size === 0) return;

    setPulsing(movedIds);
    const timer = setTimeout(() => setPulsing(new Set()), 1100);
    return () => clearTimeout(timer);
  }, [teams]);

  return (
    <div
      className="game-board"
      style={{
        gridTemplateColumns: `repeat(${boardCols}, 1fr)`,
        gridTemplateRows:    `repeat(${boardRows}, 1fr)`,
      }}
      role="img"
      aria-label="Game board"
    >
      {board.map((type, i) => {
        const { row, col } = getGridPos(i, boardCols);
        const cfg          = TYPE_CONFIG[type] ?? TYPE_CONFIG.move;
        const tokensHere   = teams.filter(t => t.position === i);
        const isActive     = i === activePos;
        const isStart      = i === 0;
        const isEnd        = i === board.length - 1;
        // Last cell of each row — show direction arrow
        const isRowEnd     = (i % boardCols === boardCols - 1) && !isEnd;
        const rowIndex     = Math.floor(i / boardCols);
        const rowArrow     = rowIndex % 2 === 0 ? '→' : '←';

        return (
          <div
            key={i}
            className={[
              'board-cell',
              isActive ? 'active-cell' : '',
              isStart  ? 'cell-start'  : '',
              isEnd    ? 'cell-end'    : '',
            ].filter(Boolean).join(' ')}
            style={{ gridRow: row, gridColumn: col, '--cell-color': cfg.color }}
            aria-label={`Space ${i + 1}: ${cfg.label}${isStart ? ' — Start' : ''}${isEnd ? ' — Finish' : ''}`}
          >
            {/* Cell header: number + direction arrow */}
            <div className="cell-header">
              <span className="cell-num">{isStart ? '🏁' : isEnd ? '🎯' : i + 1}</span>
              {isRowEnd && (
                <span className="row-arrow">{rowArrow}</span>
              )}
            </div>

            {/* Type icon */}
            <span className="cell-icon">{cfg.icon}</span>

            {/* Type label (hidden on small screens via CSS) */}
            <span className="cell-type-label">{cfg.label}</span>

            {/* Team tokens */}
            {tokensHere.length > 0 && (
              <div className="tokens-wrapper">
                {tokensHere.map((team, j) => (
                  <div
                    key={team.id}
                    className={`token${pulsing.has(team.id) ? ' token-pulse' : ''}`}
                    title={team.name}
                    style={{
                      background: team.color,
                      transform: `translate(${j * 8}px, ${j * -6}px)`,
                    }}
                  >
                    {team.name[0].toUpperCase()}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

