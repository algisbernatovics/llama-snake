# Benchmark — one prompt, three local models

Run date: **2026-12-20** (19:21–19:50 local time) · Host: dual-GPU desktop (RTX 3080 + GTX 1080)
Reported run: [`runs/2026-12-20-1922/`](runs/2026-12-20-1922)

Three models each got one cold, plain-Hermes run on the same snake-game prompt. Their
generated apps are in [`snakes/`](snakes) untouched. The hub at
[llama-snake.vercel.app](https://llama-snake.vercel.app) serves static exports of those apps.

## Takeaway

I wanted to see what I could actually run on hardware I already had: an RTX 3080 and a GTX
1080 in a desktop PC. A simple task — one snake-game prompt, the same agent setup, three
local models — was enough to compare them, and hard enough that the differences showed up
in both the code and the clock.

What I took away: commercial AI is better at this and cheap enough to use every day. For me
the only real argument for running a model locally is privacy, and I don't need that here.
This is a test of my hardware and inference setup, not a pitch for local AI. The useful
parts are the benchmark, the things that broke, and the dual-GPU router in
[llama-server](https://github.com/algisbernatovics/llama-server).

I reran the full set once with Hermes's skills toolset disabled so the reported numbers come
from a clean run. Only that clean run is reported below.

## Results

One cold run per model. Wall time is the full one-shot agent run, including cold model
load, prompt processing, tool calls and the model's own `npm install`/build. Avg decode
tok/s is from llama-server's per-request timings (decode tokens ÷ decode seconds, excluding
prompt processing and tool wait).

| Model | Quant | Context | Reasoning | Status | Wall time | Loaded in | Output tokens | API calls | Avg decode tok/s | Wall-clock tok/s |
|---|---|---|---:|---|---:|---:|---:|---:|---:|---:|
| Gemma4-26B | UD-Q4_K_M | 64K | high | complete | 3m 54s (234.4 s) | 18.6 s | 7,575 | 15 | 50.06 | 32.32 |
| Qwen3.6-35B-A3B | UD-Q4_K_M | 64K | high | complete | 4m 10s (249.9 s) | 21.5 s | 8,799 | 10 | 52.88 | 35.21 |
| Qwen4-35B-A3B | Q4_K_M | 64K | high | complete | 21m 00s (1260.4 s) | 18.0 s | 34,264 | 20 | 30.09 | 27.19 |

Raw totals from the run:

| Model | Prompt tokens (server log) | Prompt eval time | Decode tokens | Decode time | Source files (excluding `node_modules`) |
|---|---:|---:|---:|---:|---:|
| Gemma4-26B | 17,552 | 26.6 s | 7,575 | 151.3 s | 19 |
| Qwen3.6-35B-A3B | 11,533 | 29.9 s | 8,799 | 166.4 s | 9 |
| Qwen4-35B-A3B | 34,057 | 58.1 s | 34,264 | 1,138.6 s | 15 |

### Plain Hermes — no side skills, no memory, no personal context

This is important for reading the numbers: Hermes was run **plain**, without the user's
skills, memory or context injected:

```text
hermes -z <prompt> -m <preset> --provider llamacpp --reasoning high --ignore-rules \
  -t terminal,file,web,browser,todo --usage-file <path>
```

- `-t terminal,file,web,browser,todo` deliberately omits the `skills` toolset, so no
  `skills_list` / `skill_view` / `skill_manage` tools exist and no `<available_skills>`
  catalog is built into the system prompt.
- `--ignore-rules` skips user rules, memory, AGENTS.md and SOUL injection.
- Verified for all three sessions from Hermes's session database (`~/.hermes/state.db`):
  - System prompts contain **no `<available_skills>`** and no `nextjs-snake-game` entry;
    the word "skill" appears only in Hermes's generic per-profile boundary note
    (“each profile has its own skills/…”), not in any skill instruction or catalog.
  - **Zero skill-related tool calls** in every session. Tools actually used:
    - Gemma4-26B: `terminal`, `write_file`, `read_file`
    - Qwen3.6-35B-A3B: `terminal`, `write_file`
    - Qwen4-35B-A3B: `terminal`, `write_file`, `patch`, `tool_describe`, `tool_call`,
      `process_manage`
  - **No self-generated skill files**: nothing skill-like exists in the run folders or
    generated apps, and `~/.hermes/skills/` was unchanged for the whole run window.

### Shared setup

- Prompt: [`prompts/snake.md`](prompts/snake.md), rendered with each model's setup values
  (model id, quant, 64K context, reasoning `high`, date 2026-12-20); prompt template hash
  `6c3c85f2f112760a26d879d3e48b2910087ae4c5a820df96da54cd56fe91fd06`.
- Agent: Hermes Agent v0.23.3+1.gea43139.dirty (2026.9.24); provider `llamacpp`
  (OpenAI-compatible `http://127.0.0.1:33137/v1`).
- Serving: llama-server router (`llama-server.service`), restarted before each model for
  one cold run per model; timeout 5,400 s.
- Hardware: NVIDIA RTX 3080 10 GiB (`CUDA0`, `sm_86`) + NVIDIA GTX 1080 8 GiB (`CUDA1`,
  `sm_61`); driver 580.196.07; CUDA 12.4; llama.cpp tag `b13171` (build 13171, commit
  `88405c1`); 30 GiB system RAM.
- CPU/power: 13th Gen Intel Core i5-13600KF (20 logical CPUs); Linux normal/balanced power
  mode (`powerprofilesctl` = `balanced`), `intel_pstate` active, governor `powersave`,
  **Intel Turbo Boost off** (`/sys/devices/system/cpu/intel_pstate/no_turbo = 1`).
- Presets (public, committed in `llama-server/config/presets.ini`): all 64K context;
  Gemma4-26B `tensor-split=1.0,0.8`, `moe-cache-mib=10000`, `reasoning = on` (template
  defaults thinking off); Qwen3.6 `tensor-split=0.9,0.8`, `moe-cache-mib=10000`, MTP draft;
  Qwen4 `tensor-split=0.9,0.8`, `moe-cache-mib=9000`. Temperature 1 / top-k / top-p come
  from each preset.

## Evaluation

Each generated app was evaluated separately on clean installs: `npm ci` (or `npm install`),
`next build`, and headless Chromium checks (page loads, dark background, movement after
start, pause toggle, game-over state, localStorage, console/page errors). `typecheck` is not
a script in any generated app, so `npx tsc --noEmit` was run separately for all three and
exited 0.

| Model | Installed stack | README (prompt requirements) | Automated browser checks | Issues found |
|---|---|---|---|---|
| Gemma4-26B | Next 16.5.3 · React 19.3.1 | 57 lines; `Built by` + self-config + install/build verification; no `npm run dev` line | pass; 0 console/page errors; 4 D-pad buttons; pause/game-over OK; title still “Create Next App” | **Broken in real play** (user playtest); ignored React 18 prompt requirement |
| Qwen3.6-35B-A3B | Next 14.2.35 · React 18.3.1 | 106 lines; signed + self-config + install/build verification; no `npm run dev` line | pass; 0 console/page errors; 4 labeled D-pad buttons; pause/game-over OK; title “AI Snake” | worked in real play; simpler UI than Qwen4 |
| Qwen4-35B-A3B | Next 14.2.35 · React 18.3.1 | 142 lines; signed + self-config + install/build verification, includes `npm run dev` | pass; 0 console/page errors; 5 D-pad/control buttons; pause/game-over OK; best score persisted in localStorage; page scroll height 1123 px at 900 px viewport | minor vertical scroll only; **best result in real play** |

### My playtest

- **Qwen4-35B-A3B — best.** Polished dark UI, clear board, labelled controls, score/best/
  speed/status stats and the full README the prompt asked for.
- **Qwen3.6-35B-A3B — playable.** Clean, working game; faster generation than Qwen4,
  simpler visually.
- **Gemma4-26B — broken / dead.** Builds and passes the automated smoke checks, but is not
  playable in a real session. Kept and published unchanged because that is the benchmark
  result — and a reminder that automated checks don't replace playing the thing.

The generated apps are unmodified in [`snakes/`](snakes). Their own READMEs are the ones
the models wrote ([Gemma4](snakes/gemma4-26b/README.md),
[Qwen3.6](snakes/qwen3.6-35b-a3b/README.md), [Qwen4](snakes/qwen4-35b-a3b/README.md)).

## Limitations

- **One run per model.** Temperature is 1 per preset and there is one cold run per model;
  treat timings as a snapshot, not a statistical ranking.
- **One human playtester.** The vote above is my own playtest on my desktop; automated
  checks are identical for all three and all passed.
- **Agent + model, not model alone.** Wall time and token counts measure the whole Hermes
  one-shot loop (prompt processing, tool calls, the model's own `npm install`/build), not
  raw model inference alone. Decode tok/s isolates the generation rate from llama-server's
  log.
- **Consumer hardware.** Two mixed-generation GPUs (Ampere + Pascal) with `cpu-moe`
  offload; numbers will not transfer to other hardware or serving setups.
- **Scope of "local AI".** This is a test of what runs on existing hardware. Commercial
  hosted AI is better at this task and cheap enough for daily use; local inference's only
  advantage here would be privacy, which was not a goal.

## Reproduce

```bash
# benchmark (needs llama-server router + Hermes configured as above)
python3 scripts/benchmark.py --out runs/$(date +%F-%H%M) --timeout 5400
python3 -m unittest discover -s tests -v

# evaluation (needs Playwright; pass PLAYWRIGHT_MODULE or have 'playwright' installed)
node scripts/evaluate.mjs --run runs/<run-dir>

# hub + static game exports
npm ci
npm run build
npm start

# deploy hub to the existing `llama-snake` Vercel project
./scripts/deploy.sh
```

Per-model raw metadata, evaluation JSON and the methodology note live in
[`runs/2026-12-20-1922/`](runs/2026-12-20-1922). The dual-GPU llama.cpp build and preset
notes live in [`docs/build-llama-cpp-dual-gpu.md`](docs/build-llama-cpp-dual-gpu.md) and
[llama-server](https://github.com/algisbernatovics/llama-server).
