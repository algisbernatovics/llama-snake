# Snake

Build a modern Next.js snake game. Work only inside this folder:

`{work_dir}`

This folder already exists. Write every project file directly inside it — do
not create a `workdir` or `results` folder inside it. Do not write anywhere
else on the machine. Do not switch models. Do not start another session.

## Your setup

- Model id: `{model}`
- Quantization: `{quant}`
- Context window: `{ctx}` (`{ctx_tokens}` tokens)
- Reasoning effort: `{reasoning}`
- Date: `{date}`

## The game

A Next.js app (App Router, TypeScript, React 18) that plays snake in the
browser.

- Grid, food, growth, wall collision, and self collision.
- Arrow keys and WASD. A reverse into the snake's own neck does nothing.
- Score, best score kept in the browser, pause, and restart.
- Speed increases as the score goes up.
- On-screen controls so it can be played without a keyboard.
- A dark, finished interface: a clear board, a snake and food you can tell
  apart, and the score visible during play. Game over states the score and
  offers a new game.
- No game-engine dependency. The game loop is yours.
- `npm install` and `npm run dev` from the project folder start it.

## README

Write a good `README.md` for the generated app. It must cover:

- what the game is and how to play it
- the controls and features
- how the game is implemented (loop, rendering, state, scoring, speed)
- how you verified it (the commands you ran and their result)

End the README with a `## Built by` section containing:

- a one-line signature with the model id, quantization, context window,
  reasoning effort, and date
- a `### Self configuration` subsection listing:
  - the runtime configuration from **Your setup** above (model id,
    quantization, context window, reasoning effort)
  - the build configuration you used (framework and versions, and the npm
    commands you ran to verify the build)

## Verification

Before you stop, run `npm install` and `npm run build` inside `{work_dir}`. Fix
any error until both succeed.

## When it is finished

When the game meets the list above, the README is written and the build passes,
stop. Leave the final project files directly in `{work_dir}` — do not move them
into a subfolder.
