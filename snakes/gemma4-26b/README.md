# Snake

A modern, polished Snake game built with Next.js, TypeScript, and Tailwind CSS.

## How to Play

Control the snake to eat the red food and grow longer. Avoid hitting the walls or your own body.

### Controls

- **Keyboard:**
  - `Arrow Keys` or `WASD` to change direction.
  - `Spacebar` to pause/resume the game.
- **On-Screen Controls:**
  - Use the directional buttons provided on the interface for mouse or touch input.
  - Use the `Pause` and `Restart` buttons for game management.

### Features

- **Smooth Gameplay:** Custom-built game loop for precise movement.
- **Increasing Difficulty:** The game speed increases as your score goes up.
- **High Score:** Your best score is automatically saved in your browser's local storage.
- **Responsive Design:** Playable on both desktop and mobile devices.
- **Dark Mode UI:** A sleek, modern dark interface.

## Implementation Details

- **Game Loop:** The game utilizes a `setTimeout`-based loop within a React `useEffect` hook. The delay between ticks is dynamically adjusted to control the speed.
- **Rendering:** The game board is rendered as a CSS Grid, where each cell is a `div`. This approach ensures efficient rendering of the snake and food.
- **State Management:** React's `useState` and `useRef` hooks manage the snake's segments, food position, current direction, score, and game status (running, paused, game over).
- **Scoring & Speed:** Each piece of food consumed adds 10 points to the score. For every 50 points earned, the game speed increases by reducing the tick interval.
- **Collision Detection:** 
  - **Wall Collision:** Checks if the head's coordinates are outside the grid boundaries.
  - **Self Collision:** Checks if the head's coordinates overlap with any segment of the snake's body.

## Verification

The project was verified using the following commands:

1. `npm install`: Successfully installed all dependencies.
2. `npm run build`: Successfully compiled the Next.js application and generated optimized static assets.

## Built by

Gemma4-26B | UD-Q4_K_M | 64K | high | 2026-12-20

### Self configuration

- **Runtime Configuration:**
  - Model ID: `Gemma4-26B`
  - Quantization: `UD-Q4_K_M`
  - Context Window: `64K`
  - Reasoning Effort: `high`
- **Build Configuration:**
  - Framework: Next.js 16.5.3 (App Router, TypeScript, Tailwind CSS)
  - Commands: `npm install`, `npm run build`
