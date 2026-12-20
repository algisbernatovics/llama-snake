'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  BEST_SCORE_STORAGE_KEY,
  beginWithDirection,
  createInitialState,
  step,
  withQueuedDirection,
  type Direction,
  type GameState,
} from '../lib/game';

export interface SnakeGameApi {
  state: GameState;
  bestScore: number;
  isNewBest: boolean;
  turn: (direction: Direction) => void;
  togglePlay: () => void;
  restart: () => void;
}

function directionFromKey(key: string): Direction | null {
  switch (key) {
    case 'ArrowUp':
    case 'w':
    case 'W':
      return 'up';
    case 'ArrowDown':
    case 's':
    case 'S':
      return 'down';
    case 'ArrowLeft':
    case 'a':
    case 'A':
      return 'left';
    case 'ArrowRight':
    case 'd':
    case 'D':
      return 'right';
    default:
      return null;
  }
}

/**
 * Owns the whole game: state, the interval-driven loop, keyboard input and
 * the persisted best score. All rules live in lib/game.ts; this hook only
 * wires them to React.
 */
export function useSnakeGame(): SnakeGameApi {
  const [state, setState] = useState<GameState>(() => createInitialState());
  const [bestScore, setBestScore] = useState(0);

  // Load the best score once, client-side only.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      const parsed = stored === null ? 0 : Number.parseInt(stored, 10);
      if (Number.isFinite(parsed) && parsed > 0) setBestScore(parsed);
    } catch {
      // localStorage can be unavailable (private mode etc.) — keep it in memory.
    }
  }, []);

  // The game loop: a plain interval that re-runs the pure `step` function.
  // Restarting the interval when `tickMs` changes is what makes the game
  // speed up as the score goes up.
  useEffect(() => {
    if (state.status !== 'running') return;
    const id = window.setInterval(() => {
      setState((current) => step(current));
    }, state.tickMs);
    return () => window.clearInterval(id);
  }, [state.status, state.tickMs]);

  // Persist a new best score whenever a round ends.
  useEffect(() => {
    if (state.status !== 'gameover' && state.status !== 'won') return;
    setBestScore((previous) => {
      const nextBest = Math.max(previous, state.score);
      try {
        window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(nextBest));
      } catch {
        // Ignore storage failures; the session best still updates in memory.
      }
      return nextBest;
    });
  }, [state.status, state.score]);

  const turn = useCallback((direction: Direction) => {
    setState((current) => {
      if (current.status === 'idle') return beginWithDirection(current, direction);
      if (current.status !== 'running') return current;
      return withQueuedDirection(current, direction);
    });
  }, []);

  const togglePlay = useCallback(() => {
    setState((current) => {
      switch (current.status) {
        case 'idle':
          return { ...current, status: 'running' };
        case 'running':
          return { ...current, status: 'paused' };
        case 'paused':
          return { ...current, status: 'running' };
        default:
          return createInitialState('running');
      }
    });
  }, []);

  const restart = useCallback(() => {
    setState(createInitialState('running'));
  }, []);

  // Keyboard controls: arrows/WASD steer, Space or P toggles pause, R restarts.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const direction = directionFromKey(event.key);
      if (direction) {
        event.preventDefault();
        turn(direction);
        return;
      }
      if (event.key === ' ' || event.key === 'p' || event.key === 'P') {
        event.preventDefault();
        togglePlay();
        return;
      }
      if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        restart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [turn, togglePlay, restart]);

  const isNewBest =
    (state.status === 'gameover' || state.status === 'won') &&
    state.score > 0 &&
    state.score >= bestScore;

  return { state, bestScore, isNewBest, turn, togglePlay, restart };
}