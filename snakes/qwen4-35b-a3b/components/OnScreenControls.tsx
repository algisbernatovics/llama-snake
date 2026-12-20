'use client';

import type { MouseEvent } from 'react';
import type { Direction, GameStatus } from '../lib/game';

const PRIMARY_LABEL: Record<GameStatus, string> = {
  idle: 'Start',
  running: 'Pause',
  paused: 'Resume',
  gameover: 'New game',
  won: 'New game',
};

const PRIMARY_GLYPH: Record<GameStatus, string> = {
  idle: '\u25B6',
  running: '\u275A\u275A',
  paused: '\u25B6',
  gameover: '\u21BA',
  won: '\u21BA',
};

interface OnScreenControlsProps {
  status: GameStatus;
  onTurn: (direction: Direction) => void;
  onPrimary: () => void;
}

/** D-pad + primary action button so the game is fully playable without a keyboard. */
export function OnScreenControls({
  status,
  onTurn,
  onPrimary,
}: OnScreenControlsProps) {
  // Blur after clicking so a later Space/Enter press does not re-trigger the
  // focused button on top of the global keyboard handler.
  const press =
    (action: () => void) => (event: MouseEvent<HTMLButtonElement>) => {
      event.currentTarget.blur();
      action();
    };

  return (
    <div className="dpad" aria-label="Touch controls">
      <button
        type="button"
        className="dpad__btn dpad__btn--up"
        aria-label="Move up"
        onClick={press(() => onTurn('up'))}
      >
        {'\u2191'}
      </button>
      <button
        type="button"
        className="dpad__btn dpad__btn--left"
        aria-label="Move left"
        onClick={press(() => onTurn('left'))}
      >
        {'\u2190'}
      </button>
      <button
        type="button"
        className="dpad__btn dpad__btn--primary"
        aria-label={PRIMARY_LABEL[status]}
        onClick={press(onPrimary)}
      >
        {PRIMARY_GLYPH[status]}
      </button>
      <button
        type="button"
        className="dpad__btn dpad__btn--right"
        aria-label="Move right"
        onClick={press(() => onTurn('right'))}
      >
        {'\u2192'}
      </button>
      <button
        type="button"
        className="dpad__btn dpad__btn--down"
        aria-label="Move down"
        onClick={press(() => onTurn('down'))}
      >
        {'\u2193'}
      </button>
    </div>
  );
}