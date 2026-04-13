import { DICE_FACES } from '../constants.js';

/**
 * Displays the last dice roll result with a CSS roll animation.
 *
 * @param {{ value: number, rolling: boolean }} props
 */
export default function DiceRoller({ value = 1, rolling = false }) {
  const face = DICE_FACES[(value - 1) ?? 0] ?? DICE_FACES[0];

  return (
    <div className={`dice-display${rolling ? ' rolling' : ''}`}>
      <span className="dice-emoji">{face}</span>
      <span className="dice-value">rolled {value}</span>
    </div>
  );
}

