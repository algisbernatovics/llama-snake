# Llama Snake

**One prompt. Three local models. Three snake games.**

I gave the same Next.js snake-game prompt to three local models on an RTX 3080 + GTX 1080
desktop. Play the results and read what took, what broke and what it was worth:

**[llama-snake.vercel.app](https://llama-snake.vercel.app)** — hub with all three runs

![Qwen4-35B-A3B snake game](public/screenshots/qwen4-35b-a3b-playing.png)

## Play the three runs

| Model | Quant | Context | Reasoning | Wall time | Decode tok/s | Automated checks | My playtest | Play |
|---|---|---|---:|---:|---:|---|---|---|
| [Qwen4-35B-A3B](snakes/qwen4-35b-a3b) | Q4_K_M | 64K | high | 21m 00s | 30.09 | build + tsc + browser checks pass | **Best — my pick** | [Play →](https://llama-snake.vercel.app/play/qwen4/) |
| [Qwen3.6-35B-A3B](snakes/qwen3.6-35b-a3b) | UD-Q4_K_M | 64K | high | 4m 10s | 52.88 | build + tsc + browser checks pass | **Playable** | [Play →](https://llama-snake.vercel.app/play/qwen3.6/) |
| [Gemma4-26B](snakes/gemma4-26b) | UD-Q4_K_M | 64K | high | 3m 54s | 50.06 | build + tsc + browser checks pass | **Broken on play — kept as generated** | [Open (broken) →](https://llama-snake.vercel.app/play/gemma4/) |

All three games are the generated Next.js apps from `snakes/`, kept unmodified. The hub
serves static exports built from temporary copies with only a `basePath`/export wrapper, so
each app still runs standalone from its own folder. Full methodology, evaluation matrix and
caveats: **[BENCHMARK.md](BENCHMARK.md)**.

## Why I built this

I wanted to see what I could actually run on hardware I already had: an RTX 3080 and a GTX
1080 in a desktop PC. A simple task — one snake-game prompt, the same agent setup, three
local models — was enough to compare them, and hard enough that the differences showed up
in both the code and the clock.

What I took away: commercial AI is better at this and cheap enough to use every day. For
me the only real argument for running a model locally is privacy, and I don't need that
here. This is a test of my hardware and inference setup, not a pitch for local AI. The
useful parts are the benchmark, the things that broke, and the dual-GPU router in
[llama-server](https://github.com/algisbernatovics/llama-server).

## How it was run

- **Plain Hermes, no side skills.** No skills catalog, no memory and no personal context:
  Hermes run with `--ignore-rules` and the skills toolset excluded
  (`-t terminal,file,web,browser,todo`). Verified for all three sessions: no
  `<available_skills>` in the system prompt, zero skill-related tool calls, and no
  self-generated skills.
- **One prompt, one cold run each.** Same [`prompts/snake.md`](prompts/snake.md) for every
  model, 64K context, reasoning `high`, one cold run per model with a 90-minute timeout.
- **Existing desktop hardware.** RTX 3080 10 GiB (`sm_86`) + GTX 1080 8 GiB (`sm_61`),
  i5-13600KF, 30 GiB RAM, Linux normal/balanced power mode with Intel Turbo off
  (`intel_pstate` governor `powersave`, `no_turbo=1`), driver 580.196.07, llama.cpp
  `b13171`.
- **Self-hosted serving.** One OpenAI-compatible endpoint via
  [llama-server](https://github.com/algisbernatovics/llama-server); presets, tuning guides
  and VRAM measurements live there. The build/tuning notes for this dual-GPU setup are in
  [`docs/build-llama-cpp-dual-gpu.md`](docs/build-llama-cpp-dual-gpu.md).
- **Automated checks are cheap; my playtest decided the ranking.** All three passed the
  automated browser checks, but Gemma's game is dead in real play. That result is published
  as-is.

## What's in the repo

| Path | What it is |
|---|---|
| [`BENCHMARK.md`](BENCHMARK.md) | Full methodology, results, evaluation matrix, playtest notes, limits and reproduction steps |
| [`snakes/`](snakes) | All three generated Next.js apps — original model output, untouched |
| [`prompts/snake.md`](prompts/snake.md) | The single prompt given to every model |
| [`scripts/benchmark.py`](scripts/benchmark.py) | Runner: cold llama-server restart, clean Hermes one-shot per model, timing/token capture |
| [`scripts/evaluate.mjs`](scripts/evaluate.mjs) | Clean install, typecheck/build, headless browser checks and screenshots |
| [`scripts/build-games.mjs`](scripts/build-games.mjs) | Builds static exports of the three apps for the hub without editing `snakes/` |
| [`scripts/deploy.sh`](scripts/deploy.sh) | Deploys the hub to the existing `llama-snake` Vercel project |
| [`runs/2026-12-20-1922/`](runs/2026-12-20-1922) | Per-model `meta.json`, `eval.json`, `methodology.md` from the reported cold run |
| [`app/`](app), [`public/`](public) | The hub landing page (`llama-snake.vercel.app`) |
| [`docs/`](docs) | Dual-GPU llama.cpp build notes and screenshots |

## Reproduce it

```bash
# 1. Run the benchmark on a host with llama-server + Hermes configured
python3 scripts/benchmark.py --out runs/$(date +%F-%H%M) --timeout 5400
python3 -m unittest discover -s tests -v

# 2. Evaluate the generated apps (needs Playwright)
node scripts/evaluate.mjs --run runs/<run-dir>

# 3. Build and serve the hub + static game exports
npm ci
npm run build
npm start

# 4. Deploy the hub (Vercel project `llama-snake`)
./scripts/deploy.sh
```

The runner expects the three public presets (`Gemma4-26B`,
`Qwen3.6-35B-A3B-UD-Q4_K_M`, `Qwen4-35B-A3B-Q4_K_M`) in
`~/Github/llama-server/config/presets.ini`. It never includes the host-only local presets.

## License

[MIT](LICENSE)
