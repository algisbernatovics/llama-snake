# Clean rerun methodology (for BENCHMARK.md)

Run: `runs/2026-12-20-1922`, 2026-12-20 19:21–19:50.

**Plain Hermes — no side skills, no memory/personal context.**

- Hermes invocation: `hermes -z <prompt> -m <preset> --provider llamacpp --reasoning high --ignore-rules -t terminal,file,web,browser,todo`
- `-t terminal,file,web,browser,todo` deliberately omits the `skills` toolset (no
  `skills_list` / `skill_view` / `skill_manage` tools available, so no
  `<available_skills>` catalog is injected into the system prompt).
- `--ignore-rules` skips user rules/memory/AGENTS.md/SOUL injection.
- Session verification (all three models, from `~/.hermes/state.db`):
  - system prompts contain **no `<available_skills>`** and no `nextjs-snake-game`;
  - zero skill-related tool calls; tools used:
    - Gemma4-26B: `terminal`, `write_file`, `read_file`
    - Qwen3.6-35B-A3B: `terminal`, `write_file`
    - Qwen4-35B-A3B: `terminal`, `write_file`, `patch`, `tool_describe`, `tool_call`, `process_manage`
  - no self-generated skill files created (runs contain no skill files; `~/.hermes/skills` unchanged since 19:17, before the run).
- Other settings identical across models: `prompts/snake.md`, ctx 64K, `reasoning=high`,
  one cold run each (llama-server restarted per model), timeout 5400 s,
  RTX 3080 + GTX 1080, i5-13600KF balanced power mode + Intel Turbo off.
- Note (for honesty/context): an earlier run on 2026-12-19 had Hermes default skills
  catalog injected (not used by any model) and is not the one reported here; this
  rerun is the clean plain-Hermes benchmark.
