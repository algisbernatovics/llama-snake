# Snake

A modern snake game built with Next.js (App Router, TypeScript, React 18).
No game-engine dependency — the game loop, rules, and rendering are all
hand-rolled.

## What it is

Classic snake on a 21×21 grid. You steer a green snake that grows every time
it eats a red apple. Hitting a wall or your own tail ends the round. Every
apple makes the snake faster, so long games get intense. The interface is a
dark, finished board with the score, best score, and current speed visible
during play.

## How to play

- Press **Start** (or any direction key) to begin.
- Eat the red food to score **+10 points** per apple; the snake grows by one
  segment.
- Avoid the walls and your own tail — either ends the game.
- The game-over screen shows your score, whether you beat your best, and a
  **New game** button.
- Filling the entire board wins the game.

## Controls

| Input | Action |
| --- | --- |
| Arrow keys or `W` `A` `S` `D` | Steer (reversing into your own neck does nothing) |
| `Space` or `P` | Start / pause / resume (starts a new game after game over) |
| `R` | Restart |
| On-screen D-pad | Full movement + start/pause/new-game button, playable without a keyboard |

Turning keys are buffered (up to two pending turns, applied one per tick), so
quick double-turns like *up then left* are not dropped. A turn that would
reverse the snake into its own neck is rejected, both for keyboard and
touch input.

## Features

- Grid, food, growth, wall collision, and self collision
- Score, best score persisted in `localStorage`, pause, restart
- Speed increases as the score goes up (floor at ~3.1× base speed)
- On-screen D-pad controls for keyboard-free play
- Dark, high-contrast board; distinct snake head/body and pulsing food
- Game-over and win states that state the score and offer a new game
- Keyboard hints, ARIA labels, focus styles, reduced-motion support

## How it is implemented

**Structure**

- `lib/game.ts` — all game rules as pure functions over an immutable
  `GameState` (no React, no DOM): `step`, `canTurn`, `withQueuedDirection`,
  `randomEmptyCell`, `createInitialState`.
- `hooks/useSnakeGame.ts` — owns state and wires the loop, keyboard input,
  and best-score persistence to React.
- `components/SnakeGame.tsx` — renders the HUD, board, and overlays.
- `components/OnScreenControls.tsx` — the D-pad.

**Game loop** — a plain `setInterval` inside a `useEffect` calls the pure
`step` function via a functional `setState` once per tick. The effect
restarts whenever `status` or `tickMs` changes, which is also how speed-ups
take effect immediately. There is no `requestAnimationFrame` loop because
snake is strictly tick-based.

**Rendering** — the board is a CSS grid of `GRID_SIZE²` (441) cell `div`s.
Each render, the snake is reduced to a `Map` of `"x,y" → head | body`, so
painting is a single pass; food is matched by coordinate. Snake body, head,
and food get distinct classes (glowing head, pulsing round food) over a dark
board with faint empty cells.

**State** — one immutable `GameState` object: `snake` (head-first array of
points), `food`, `direction`, buffered `pendingDirections`, `status`
(`idle | running | paused | gameover | won`), `score`, `foodsEaten`, and
`tickMs`. The initial state is deterministic (fixed snake and food position)
so server-rendered HTML and the client's first render match exactly — no
hydration mismatch.

**Scoring** — +10 per apple. The best score is written to
`localStorage` (key `ai-sn…e.v1`) whenever a round ends and re-read on mount;
storage failures (e.g. private mode) degrade to an in-memory best.

**Speed** — tick interval starts at 220 ms and drops 6 ms per apple, floored
at 70 ms: `tickMs = max(70, 220 − foodsEaten × 6)`. The HUD shows the current
speed as a multiplier of the base rate.

**Collision rules** — wall collision when the next head cell is out of
bounds; self collision against the body, where the tail cell is excluded when
the snake is not eating (moving into the cell the tail is vacating is legal).
If no free cell remains after eating, the game is won.

## How it was verified

All commands were run from this project folder (Node v22.22.1, npm 9.2.0).

1. `npm install --no-audit --no-fund`
   → success: `added 29 packages in 7s`.

2. `npm run build`
   → success: `✓ Compiled successfully`, types valid, 4/4 static pages
   generated; `/` route 2.66 kB, First Load JS 89.9 kB.

3. Game-rule smoke test (`smoke-test.mjs`, run after
   `npx tsc lib/game.ts --outDir .tmp-test --module nodenext --target es2022`):
   `node smoke-test.mjs`
   → success: all 22 checks passed, covering movement, eating (+10, growth,
   speed-up, food respawn off the snake), wall collision, self collision,
   tail-vacating move safety, reverse-into-neck rejection (live and buffered
   turns), turn buffering, idle start, speed floor, and paused no-op.

4. Dev-server check: `npm run dev -- -p 3123`, then
   `curl http://localhost:3123/`
   → success: HTTP 200; the served HTML contained the title, the 441 board
   cells (21×21), the food cell, the score HUD, the D-pad, and the
   "Ready to play?" start overlay.

## Built by

Built by Qwen4-35B-A3B-Q4_K_M (quantization Q4_K_M, 64K context window,
high reasoning effort) on 2026-12-20.

### Self configuration

Runtime configuration:

- Model id: `Qwen4-35B-A3B-Q4_K_M`
- Quantization: `Q4_K_M`
- Context window: `64K` (65536 tokens)
- Reasoning effort: `high`
- Date: 2026-12-20

Build configuration:

- Framework: Next.js 14.2.35 (App Router), React 18.3.1, React-DOM 18.3.1,
  TypeScript 5.9.3 (`strict`), Node v22.22.1, npm 9.2.0
- Runtime: Node.js v22.22.1, npm 9.2.0
- Verification commands: `npm install --no-audit --no-fund` (29 packages),
  `npm run build` (compiled successfully, 4/4 static pages),
  `npx tsc lib/game.ts --outDir .tmp-test --module nodenext --target es2022`
  + `node smoke-test.mjs` (22/22 checks passed),
  `npm run dev -- -p 3123` + `curl` (HTTP 200, full board markup served)