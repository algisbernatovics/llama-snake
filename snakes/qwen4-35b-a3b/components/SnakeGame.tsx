'use client';

import { useMemo } from 'react';
import { OnScreenControls } from './OnScreenControls';
import { useSnakeGame } from '../hooks/useSnakeGame';
import { BASE_TICK_MS, GRID_SIZE, type GameStatus } from '../lib/game';

const STATUS_LABEL: Record<GameStatus, string> = {
  idle: 'Ready',
  running: 'Playing',
  paused: 'Paused',
  gameover: 'Game over',
  won: 'You win',
};

const PRIMARY_BUTTON_LABEL: Record<GameStatus, string> = {
  idle: 'Start',
  running: 'Pause',
  paused: 'Resume',
  gameover: 'New game',
  won: 'New game',
};

export function SnakeGame() {
  const { state, bestScore, isNewBest, turn, togglePlay, restart } =
    useSnakeGame();
  const { snake, food, status, score } = state;

  // Map every occupied cell to its role so rendering is a single pass.
  const cellTypes = useMemo(() => {
    const map = new Map<string, 'head' | 'body'>();
    snake.forEach((point, index) => {
      map.set(`${point.x},${point.y}`, index === 0 ? 'head' : 'body');
    });
    return map;
  }, [snake]);

  const cells = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const key = `${x},${y}`;
      const segment = cellTypes.get(key);
      let className = 'cell';
      if (segment === 'head') className += ' cell--head';
      else if (segment === 'body') className += ' cell--body';
      else if (food.x === x && food.y === y) className += ' cell--food';
      cells.push(<div key={key} className={className} />);
    }
  }

  const speedMultiplier = BASE_TICK_MS / state.tickMs;

  return (
    <section className="game">
      <header className="hud">
        <div className="hud__stat">
          <span className="hud__label">Score</span>
          <span className="hud__value" aria-live="polite">
            {score}
          </span>
        </div>
        <div className="hud__stat">
          <span className="hud__label">Best</span>
          <span className="hud__value">{bestScore}</span>
        </div>
        <div className="hud__stat">
          <span className="hud__label">Speed</span>
          <span className="hud__value">{speedMultiplier.toFixed(1)}&times;</span>
        </div>
        <div className="hud__stat">
          <span className="hud__label">Status</span>
          <span className="hud__value hud__value--status">{STATUS_LABEL[status]}</span>
        </div>
        <div className="hud__actions">
          <button type="button" className="btn" onClick={togglePlay}>
            {PRIMARY_BUTTON_LABEL[status]}
          </button>
          <button type="button" className="btn" onClick={restart}>
            Restart
          </button>
        </div>
      </header>

      <div className="board-wrap">
        <div
          className="board"
          aria-label={`Snake board, ${GRID_SIZE} by ${GRID_SIZE} cells`}
          style={{
            gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`,
            gridTemplateRows: `repeat(${GRID_SIZE}, 1fr)`,
          }}
        >
          {cells}
        </div>

        {status !== 'running' && (
          <div className="overlay" role="status">
            {status === 'idle' && (
              <div className="overlay__card">
                <h2>Ready to play?</h2>
                <p>
                  Steer with the arrow keys or WASD, or use the on-screen
                  controls below. Eat the food, avoid the walls and your own
                  tail.
                </p>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={togglePlay}
                >
                  Start
                </button>
              </div>
            )}
            {status === 'paused' && (
              <div className="overlay__card">
                <h2>Paused</h2>
                <p>Press Space or P to resume.</p>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={togglePlay}
                >
                  Resume
                </button>
              </div>
            )}
            {(status === 'gameover' || status === 'won') && (
              <div className="overlay__card">
                <h2>
                  {status === 'won'
                    ? 'You win — the board is full!'
                    : 'Game over'}
                </h2>
                <p className="overlay__score">Score: {score}</p>
                <p className="overlay__best">
                  {isNewBest ? 'New best score!' : `Best: ${bestScore}`}
                </p>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={restart}
                >
                  New game
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <OnScreenControls status={status} onTurn={turn} onPrimary={togglePlay} />

      <p className="hint">
        <kbd>&uarr;</kbd> <kbd>&darr;</kbd> <kbd>&larr;</kbd> <kbd>&rarr;</kbd>{' '}
        or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> to steer
        {' \u00B7 '}
        <kbd>Space</kbd> / <kbd>P</kbd> pause {' \u00B7 '}
        <kbd>R</kbd> restart
      </p>
    </section>
  );
}