/**
 * Pure snake game logic. No React, no DOM — every function here is a plain
 * transformation of game state, which keeps the rules easy to reason about
 * and easy to test.
 */

export const GRID_SIZE = 21;
export const POINTS_PER_FOOD = 10;
export const BASE_TICK_MS = 220;
export const MIN_TICK_MS = 70;
export const MS_FASTER_PER_FOOD = 6;
export const BEST_SCORE_STORAGE_KEY = 'ai-sna…e.v1';

export type Point = { x: number; y: number };
export type Direction = 'up' | 'down' | 'left' | 'right';
export type GameStatus = 'idle' | 'running' | 'paused' | 'gameover' | 'won';

export interface GameState {
  /** Snake segments, head first. */
  snake: readonly Point[];
  food: Point;
  direction: Direction;
  /** Buffered turns, applied one per tick (max 2) so quick key presses are not lost. */
  pendingDirections: readonly Direction[];
  status: GameStatus;
  score: number;
  foodsEaten: number;
  tickMs: number;
}

export const DIRECTION_VECTORS: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITE_DIRECTION: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

export function oppositeDirection(direction: Direction): Direction {
  return OPPOSITE_DIRECTION[direction];
}

// Deterministic starting state (no randomness) so server-rendered HTML and
// the client's first render always match — important for React hydration.
const STARTING_SNAKE: readonly Point[] = [
  { x: 10, y: 10 },
  { x: 9, y: 10 },
  { x: 8, y: 10 },
];
const STARTING_FOOD: Point = { x: 16, y: 10 };

export function createInitialState(status: GameStatus = 'idle'): GameState {
  return {
    snake: STARTING_SNAKE,
    food: STARTING_FOOD,
    direction: 'right',
    pendingDirections: [],
    status,
    score: 0,
    foodsEaten: 0,
    tickMs: BASE_TICK_MS,
  };
}

export function isWithinBounds(point: Point): boolean {
  return (
    point.x >= 0 &&
    point.x < GRID_SIZE &&
    point.y >= 0 &&
    point.y < GRID_SIZE
  );
}

/**
 * A turn is accepted when it is not the exact opposite of the direction the
 * snake is actually moving in (or of the last buffered turn), so reversing
 * into the snake's own neck does nothing.
 */
export function canTurn(state: GameState, direction: Direction): boolean {
  const pending = state.pendingDirections;
  const reference =
    pending.length > 0 ? pending[pending.length - 1] : state.direction;
  return direction !== OPPOSITE_DIRECTION[reference];
}

/** Buffer a turn (max two pending). Returns the state unchanged if illegal. */
export function withQueuedDirection(
  state: GameState,
  direction: Direction,
): GameState {
  if (!canTurn(state, direction)) return state;
  const pending = [...state.pendingDirections, direction];
  return { ...state, pendingDirections: pending.slice(-2) };
}

/** Start an idle game, steering in `direction` first if that is legal. */
export function beginWithDirection(
  state: GameState,
  direction: Direction,
): GameState {
  if (state.status !== 'idle') return state;
  if (canTurn(state, direction)) {
    return { ...state, status: 'running', direction, pendingDirections: [] };
  }
  return { ...state, status: 'running' };
}

/** Pick a uniformly random free cell, or null when the board is completely full. */
export function randomEmptyCell(snake: readonly Point[]): Point | null {
  const occupied = new Set(snake.map((point) => `${point.x},${point.y}`));
  const free: Point[] = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return null;
  return free[Math.floor(Math.random() * free.length)];
}

/**
 * Advance the simulation by one tick: apply a buffered turn, move the head,
 * then resolve eating, wall collision and self collision in that order.
 */
export function step(state: GameState): GameState {
  if (state.status !== 'running') return state;

  let direction = state.direction;
  let pending = state.pendingDirections;
  if (pending.length > 0) {
    direction = pending[0];
    pending = pending.slice(1);
  }

  const head = state.snake[0];
  const vector = DIRECTION_VECTORS[direction];
  const next: Point = { x: head.x + vector.x, y: head.y + vector.y };

  // Wall collision.
  if (!isWithinBounds(next)) {
    return { ...state, status: 'gameover', direction, pendingDirections: [] };
  }

  const eats = next.x === state.food.x && next.y === state.food.y;
  // When not eating, the tail cell is vacated this tick, so moving into it is safe.
  const body = eats ? state.snake : state.snake.slice(0, -1);
  if (body.some((segment) => segment.x === next.x && segment.y === next.y)) {
    return { ...state, status: 'gameover', direction, pendingDirections: [] };
  }

  const snake: Point[] = [next, ...state.snake];
  if (!eats) snake.pop();

  if (!eats) {
    return { ...state, snake, direction, pendingDirections: pending };
  }

  const score = state.score + POINTS_PER_FOOD;
  const foodsEaten = state.foodsEaten + 1;
  const tickMs = Math.max(
    MIN_TICK_MS,
    BASE_TICK_MS - foodsEaten * MS_FASTER_PER_FOOD,
  );

  const food = randomEmptyCell(snake);
  if (!food) {
    // The snake fills the entire board — a win.
    return {
      ...state,
      snake,
      direction,
      pendingDirections: pending,
      score,
      foodsEaten,
      tickMs,
      status: 'won',
    };
  }

  return {
    ...state,
    snake,
    food,
    direction,
    pendingDirections: pending,
    score,
    foodsEaten,
    tickMs,
  };
}