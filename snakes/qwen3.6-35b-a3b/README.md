# AI Snake

A modern, single-page Snake game built with Next.js (App Router), TypeScript, and React 18. Play it directly in your browser — no game-engine dependency, just a custom game loop.

## What it is

A classic snake game where you steer a growing snake around a grid, eating food to score points and avoid hitting the walls or yourself.

## Controls

| Input | Action |
|-------|--------|
| Arrow keys / WASD | Change direction |
| Space / Escape | Pause or resume |
| Enter (on start / game over) | Start / restart |
| On-screen D-pad | Touch-friendly directional controls |
| On-screen Pause / Restart buttons | Game-state controls |

Turning directly into the snake's own neck (a 180° reversal) is ignored — you must turn at least one cell first.

## Features

- **20x20 grid** with a dark, clean aesthetic
- **Arrow keys + WASD** support
- **On-screen D-pad** for keyboard-less play
- **Score** displayed during gameplay; **best score** persisted in `localStorage`
- **Speed ramps up** as your score increases (starts at ~160 ms/tick, accelerates down to 60 ms/tick)
- **Pause and resume** via Space, Escape, or the Pause button
- **Game-over screen** shows your score, new-best badge, and a New Game button
- Wall collision and self-collision end the game
- No external game libraries — the loop, rendering, and state are all custom code

## How it works

### Game loop

The loop is driven by `setInterval` inside a `useEffect` that activates when `gameState === 'PLAYING'`. Each tick:

1. Queued direction changes (from keyboard or D-pad) are applied.
2. A new head position is computed from the current direction.
3. Wall collision or self-collision (against all segments except the tail) triggers game over.
4. If the new head lands on food, the snake grows, score increments, and new food spawns at a random empty cell.
5. If no food was eaten, the tail is removed to maintain constant length.

The interval shortens linearly with score: `max(60, 160 - score * 5)` ms per tick.

### Rendering

The board is a CSS Grid (20 columns × 20 rows). Each cell is a `<div>` whose class (`snake-head`, `snake-body`, `food`, or empty) is set each render. The snake head is bright green, the body a slightly darker green, and the food is a pulsing red circle with a glow effect. Overlays for start, pause, and game-over states are absolute-positioned `<div>`s toggled by the `gameState` variable.

### State management

- `snake`: array of `{x, y}` positions, head first.
- `food`: `{x, y}` of the current food cell.
- `dir`: current direction (UP / DOWN / LEFT / RIGHT).
- `nextDirRef`: buffers direction input between ticks to prevent mid-tick overrides.
- `gameState`: one of `IDLE | PLAYING | PAUSED | GAME_OVER`.
- `score` / `bestScore`: current and best scores; best score is read from and written to `localStorage`.

### Speed

`getInterval(score)` returns `Math.max(60, 160 - score * 5)`. The speed indicator shows the percentage of maximum speed (0% at start, 100% at the fastest).

## Verification

```bash
cd /home/algis/Github/ai-snake/runs/2026-12-20-1922/Qwen3.6-35B-A3B-UD-Q4_K_M-64K/finished
npm install        # added 29 packages
npm run build      # Next.js 14.2.35 — compiled, linted, generated, and optimised successfully
```

Both commands completed with exit code 0. The build output:

```
  ▲ Next.js 14.2.35

   Creating an optimized production build ...
 ✓ Compiled successfully
   Linting and checking validity of types ...
   Collecting page data ...
   Generating static pages (0/4) ...
   Generating static pages (4/4)
 ✓ Generating static pages (4/4)
   Finalizing page optimization ...
   Collecting build traces ...

Route (app)                              Size     First Load JS
┌ ○ /                                    1.93 kB        89.2 kB
└ ○ /_not-found                          875 B          88.1 kB
```

## Built by

Model: `Qwen3.6-35B-A3B-UD-Q4_K_M` · Quantization: `UD-Q4_K_M` · Context window: `64K` (65536 tokens) · Reasoning effort: `high` · Date: `2026-12-20`

### Self configuration

| Setting | Value |
|---------|-------|
| Framework | Next.js 14.2.35 (App Router, React 18) |
| Language | TypeScript 5.4 |
| `npm install` | `npm install` — added 29 packages |
| Build verification | `npm run build` — compiled, linted, generated, optimised (exit code 0) |
| Node.js | v22.22.1 |
| npm | 9.2.0 |
