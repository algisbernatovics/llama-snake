#!/usr/bin/env python3
"""Run the SNAKE.md one-shot build prompt against each local model preset.

The runner is intentionally small and stdlib-only. For every model it:

1. restarts the llama-server user service (one cold start per model),
2. renders prompts/snake.md into the model's run folder,
3. runs Hermes one-shot (`-z`) pinned to that preset with `--reasoning high`,
4. records wall-clock time, token usage, decode speed from the llama-server
   log, and which files the model wrote.

Re-running with the same `--out` directory skips models whose meta.json is
already marked complete (use --force to redo one).
"""
from __future__ import annotations

import argparse
import configparser
import datetime as dt
import hashlib
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]

# Public presets only. Quant labels come from the GGUF files served by each preset.
MODELS = [
    {
        "slug": "gemma4-26b",
        "model": "Gemma4-26B",
        "quant": "UD-Q4_K_M",
        "params": "26B-A4B",
        "architecture": "Gemma 4 MoE (Google, Unsloth dynamic GGUF)",
    },
    {
        "slug": "qwen3.6-35b-a3b",
        "model": "Qwen3.6-35B-A3B-UD-Q4_K_M",
        "quant": "UD-Q4_K_M",
        "params": "35B-A3B",
        "architecture": "Qwen3.6 MoE (Unsloth dynamic GGUF, MTP)",
    },
    {
        "slug": "qwen4-35b-a3b",
        "model": "Qwen4-35B-A3B-Q4_K_M",
        "quant": "Q4_K_M",
        "params": "35B-A3B",
        "architecture": "Qwen4 MoE (official ggml-org GGUF)",
    },
]

HERMES = str(Path.home() / ".local/bin/hermes")
PRESETS = str(Path.home() / "Github/llama-server/config/presets.ini")
LLAMA_LOG = str(Path.home() / "Github/llama-server/user-data/llama-server.log")
ROUTER_URL = "http://127.0.0.1:33137"
SERVICE = "llama-server.service"

PROMPT_PATH = REPO_ROOT / "prompts/snake.md"
REQUIRED_FILES = ("package.json", "README.md")
APP_PAGE_CANDIDATES = (
    "app/page.tsx",
    "app/page.jsx",
    "app/page.ts",
    "app/page.js",
    "src/app/page.tsx",
    "src/app/page.jsx",
    "src/app/page.ts",
    "src/app/page.js",
)
SKIP_DIRS = {"node_modules", ".next", ".git", ".turbo", "dist", "out"}
IGNORED_SUFFIXES = (".png", ".jpg", ".jpeg", ".gif", ".ico", ".woff", ".woff2")

EVAL_TIME_RE = re.compile(
    r"slot print_timing:.*?\|\s*eval time\s*=\s*([\d.]+)\s*ms\s*/\s*(\d+)\s*tokens"
)
PROMPT_TIME_RE = re.compile(
    r"slot print_timing:.*?\|\s*prompt eval time\s*=\s*([\d.]+)\s*ms\s*/\s*(\d+)\s*tokens"
)


def log(msg: str) -> None:
    print(f"[{dt.datetime.now().strftime('%H:%M:%S')}] {msg}", flush=True)


def run(cmd: list[str], **kwargs) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, check=False, text=True, capture_output=True, **kwargs)


def preset_ctx(presets_path: str, model: str) -> int:
    parser = configparser.ConfigParser(comment_prefixes=("#", ";"), strict=False)
    with open(presets_path, encoding="utf-8") as fh:
        parser.read_file(fh)
    if not parser.has_section(model):
        raise SystemExit(f"preset '{model}' not found in {presets_path}")
    raw = parser.get(model, "ctx-size").strip()
    return int(raw)


def ctx_label(tokens: int) -> str:
    if tokens % 1024 == 0:
        return f"{tokens // 1024}K"
    return str(tokens)


def http_json(url: str, timeout: float = 5.0):
    with urllib.request.urlopen(url, timeout=timeout) as res:
        return json.loads(res.read().decode("utf-8"))


def wait_router_up(url: str, timeout: float = 90.0) -> None:
    deadline = time.monotonic() + timeout
    last_error = None
    while time.monotonic() < deadline:
        try:
            http_json(f"{url}/v1/models", timeout=3)
            return
        except Exception as exc:  # noqa: BLE001 - retry until deadline
            last_error = exc
            time.sleep(0.5)
    raise RuntimeError(f"router did not come up at {url}: {last_error}")


def restart_service() -> None:
    res = run(["systemctl", "--user", "restart", SERVICE])
    if res.returncode != 0:
        raise RuntimeError(f"systemctl restart failed: {res.stderr.strip()}")


def gpu_state() -> list[str]:
    res = run(
        [
            "nvidia-smi",
            "--query-gpu=index,name,memory.used,memory.total,driver_version",
            "--format=csv,noheader",
        ]
    )
    return [line.strip() for line in res.stdout.splitlines() if line.strip()]


def llama_build(llama_binary: str | None = None) -> str | None:
    candidates = [llama_binary] if llama_binary else []
    candidates.append(str(Path.home() / ".hermes/builds/llama.cpp-b13171/build/bin/llama-server"))
    for candidate in candidates:
        if candidate and Path(candidate).is_file():
            res = run([candidate, "--version"])
            for line in (res.stdout + res.stderr).splitlines():
                if "version:" in line:
                    return line.strip()
    return None


def hermes_version(hermes_bin: str) -> str | None:
    res = run([hermes_bin, "--version"])
    text = (res.stdout + res.stderr).strip()
    return text.splitlines()[0] if text else None


class ModelLoadWatcher(threading.Thread):
    """Poll the router until the requested model reports loaded."""

    def __init__(self, url: str, model: str):
        super().__init__(daemon=True)
        self.url = url
        self.model = model
        self.started = time.monotonic()
        self.load_seconds: float | None = None
        self.stop_event = threading.Event()

    def run(self) -> None:
        while not self.stop_event.is_set():
            try:
                data = http_json(f"{self.url}/v1/models", timeout=2)
                for entry in data.get("data", []):
                    status = entry.get("status") or {}
                    value = status.get("value") if isinstance(status, dict) else None
                    if entry.get("id") == self.model and value == "loaded":
                        self.load_seconds = round(time.monotonic() - self.started, 2)
                        return
            except Exception:  # noqa: BLE001 - keep polling until the run ends
                pass
            self.stop_event.wait(0.25)


def render_prompt(template: str, values: dict[str, str]) -> str:
    prompt = template
    for key, value in values.items():
        prompt = prompt.replace("{" + key + "}", value)
    leftover = re.findall(r"\{([a-z_]+)\}", prompt)
    if leftover:
        raise RuntimeError(f"unfilled prompt placeholders: {sorted(set(leftover))}")
    return prompt


def prompt_values(work_dir: Path, spec: dict, ctx_tokens: int, reasoning: str) -> dict[str, str]:
    return {
        "work_dir": str(work_dir),
        "model": spec["model"],
        "quant": spec["quant"],
        "ctx": ctx_label(ctx_tokens),
        "ctx_tokens": str(ctx_tokens),
        "reasoning": reasoning,
        "date": dt.datetime.now().astimezone().strftime("%Y-%m-%d"),
    }


def parse_llama_log(text: str) -> dict:
    decode_ms = 0.0
    decode_tokens = 0
    prompt_ms = 0.0
    prompt_tokens = 0
    requests = 0
    for line in text.splitlines():
        match = EVAL_TIME_RE.search(line)
        if match:
            decode_ms += float(match.group(1))
            decode_tokens += int(match.group(2))
            requests += 1
            continue
        match = PROMPT_TIME_RE.search(line)
        if match:
            prompt_ms += float(match.group(1))
            prompt_tokens += int(match.group(2))
    decode_seconds = round(decode_ms / 1000.0, 3)
    return {
        "requests": requests,
        "decode_tokens": decode_tokens,
        "decode_seconds": decode_seconds,
        "decode_tokens_per_second": round(decode_tokens / decode_seconds, 2) if decode_seconds else None,
        "prompt_tokens_logged": prompt_tokens,
        "prompt_seconds": round(prompt_ms / 1000.0, 3),
    }


def find_app_page(work_dir: Path) -> str | None:
    for candidate in APP_PAGE_CANDIDATES:
        if (work_dir / candidate).is_file():
            return candidate
    return None


def scan_project(work_dir: Path) -> dict:
    files = []
    total_lines = 0
    page_lines = 0
    readme_lines = 0
    page_rel = find_app_page(work_dir)
    if work_dir.is_dir():
        for path in sorted(work_dir.rglob("*")):
            if not path.is_file():
                continue
            rel = path.relative_to(work_dir)
            if any(part in SKIP_DIRS for part in rel.parts):
                continue
            if path.suffix.lower() in IGNORED_SUFFIXES:
                continue
            files.append(str(rel))
            if path.suffix.lower() in {".tsx", ".ts", ".js", ".jsx", ".css", ".md", ".json", ".mjs"}:
                try:
                    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
                except OSError:
                    lines = []
                total_lines += len(lines)
                if str(rel) == page_rel:
                    page_lines = len(lines)
                if str(rel).upper() == "README.MD":
                    readme_lines = len(lines)
    deps = {}
    pkg = work_dir / "package.json"
    if pkg.is_file():
        try:
            deps = json.loads(pkg.read_text(encoding="utf-8")).get("dependencies", {})
        except (OSError, json.JSONDecodeError):
            deps = {}
    required_present = {name: (work_dir / name).is_file() for name in REQUIRED_FILES}
    required_present["app_page"] = page_rel is not None
    return {
        "required_present": required_present,
        "page_path": page_rel,
        "file_count": len(files),
        "files": files[:80],
        "total_lines_scanned": total_lines,
        "page_lines": page_lines,
        "readme_lines": readme_lines,
        "next_version": deps.get("next"),
        "react_version": deps.get("react"),
    }


def load_json(path: Path) -> dict | None:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None


def run_model(
    spec: dict,
    run_root: Path,
    args: argparse.Namespace,
    run_meta: dict,
) -> dict:
    ctx_tokens = preset_ctx(args.presets, spec["model"])
    ctx = ctx_label(ctx_tokens)
    folder_name = f"{spec['model']}-{ctx}"
    model_root = run_root / folder_name
    work_dir = model_root / "finished"
    meta_path = model_root / "meta.json"
    work_dir.mkdir(parents=True, exist_ok=True)

    template = PROMPT_PATH.read_text(encoding="utf-8")
    values = prompt_values(work_dir, spec, ctx_tokens, args.reasoning)
    prompt = render_prompt(template, values)
    prompt_hash = hashlib.sha256(prompt.encode("utf-8")).hexdigest()

    if meta_path.is_file() and not args.force:
        existing = load_json(meta_path) or {}
        if existing.get("status") == "complete":
            log(f"{spec['slug']}: already complete, skipping (use --force to rerun)")
            return existing

    if work_dir.exists() and any(work_dir.iterdir()):
        shutil.rmtree(work_dir)
    work_dir.mkdir(parents=True, exist_ok=True)

    log(f"{spec['slug']}: restarting {SERVICE} for a cold run")
    restart_service()
    wait_router_up(args.router)
    time.sleep(2.0)

    # Only request timing lines written after this point belong to this run.
    log_path = Path(args.llama_log)
    log_offset = log_path.stat().st_size if log_path.is_file() else 0
    gpus_before = gpu_state()

    usage_path = model_root / "usage.json"
    stdout_path = model_root / "response.txt"
    stderr_path = model_root / "hermes.log"
    if usage_path.exists():
        usage_path.unlink()

    cmd = [
        args.hermes,
        "-z",
        prompt,
        "-m",
        spec["model"],
        "--provider",
        "llamacpp",
        "--reasoning",
        args.reasoning,
        "--ignore-rules",
        "-t",
        args.toolsets,
        "--usage-file",
        str(usage_path),
    ]
    log(
        f"{spec['slug']}: starting Hermes ({spec['model']}, quant {spec['quant']}, "
        f"ctx {ctx}, reasoning {args.reasoning}, timeout {args.timeout}s)"
    )
    started_at = dt.datetime.now().astimezone().isoformat(timespec="seconds")
    t0 = time.monotonic()
    timed_out = False
    exit_code: int | None = None
    with open(stdout_path, "w", encoding="utf-8") as out_f, open(stderr_path, "w", encoding="utf-8") as err_f:
        proc = subprocess.Popen(
            cmd,
            cwd=str(work_dir),
            stdin=subprocess.DEVNULL,
            stdout=out_f,
            stderr=err_f,
            start_new_session=True,
        )
        watcher = ModelLoadWatcher(args.router, spec["model"])
        watcher.start()
        try:
            exit_code = proc.wait(timeout=args.timeout)
        except subprocess.TimeoutExpired:
            timed_out = True
            try:
                os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
            except ProcessLookupError:
                pass
            proc.wait()
        except KeyboardInterrupt:
            try:
                os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
            except ProcessLookupError:
                pass
            proc.wait()
            log(f"{spec['slug']}: interrupted")
            raise
        finally:
            watcher.stop_event.set()
            watcher.join(timeout=2)
    wall_seconds = round(time.monotonic() - t0, 2)
    ended_at = dt.datetime.now().astimezone().isoformat(timespec="seconds")

    llama_log_text = ""
    if log_path.is_file():
        with open(log_path, "rb") as fh:
            fh.seek(log_offset)
            llama_log_text = fh.read().decode("utf-8", errors="replace")
    llama = parse_llama_log(llama_log_text)
    usage = load_json(usage_path) or {}
    project = scan_project(work_dir)
    output_tokens = usage.get("output_tokens")
    decode_tps = llama["decode_tokens_per_second"]
    if output_tokens and llama["decode_seconds"]:
        effective_tps = round(output_tokens / llama["decode_seconds"], 2)
    else:
        effective_tps = None

    required_ok = all(project["required_present"].values())
    if timed_out:
        status = "timeout"
    elif exit_code == 0 and required_ok:
        status = "complete"
    else:
        status = "failed"

    meta = {
        "status": status,
        "slug": spec["slug"],
        "model": spec["model"],
        "quant": spec["quant"],
        "params": spec["params"],
        "architecture": spec["architecture"],
        "ctx_tokens": ctx_tokens,
        "ctx": ctx,
        "reasoning_effort": args.reasoning,
        "date": values["date"],
        "prompt_sha256": prompt_hash,
        "started_at": started_at,
        "ended_at": ended_at,
        "wall_seconds": wall_seconds,
        "exit_code": exit_code,
        "timed_out": timed_out,
        "model_ready_seconds": watcher.load_seconds,
        "usage": {
            "input_tokens": usage.get("input_tokens"),
            "output_tokens": output_tokens,
            "reasoning_tokens": usage.get("reasoning_tokens"),
            "total_tokens": usage.get("total_tokens"),
            "api_calls": usage.get("api_calls"),
            "completed": usage.get("completed"),
            "failed": usage.get("failed"),
            "session_id": usage.get("session_id"),
        },
        "hermes": {
            "version": run_meta.get("hermes_version"),
            "provider": "llamacpp",
            "toolsets": args.toolsets,
            "skills_toolset": "disabled (clean rerun: no skills catalog in system prompt)",
            "flags": [
                "-z",
                "--provider llamacpp",
                f"--reasoning {args.reasoning}",
                "--ignore-rules",
                "-t",
                args.toolsets,
            ],
        },
        "llama_server": {
            "build": run_meta.get("llama_build"),
            **llama,
            "effective_tokens_per_second": effective_tps,
        },
        "gpus_before": gpus_before,
        "host": run_meta.get("host"),
        "project": project,
        "artifacts": {
            "work_dir": str(work_dir.relative_to(REPO_ROOT)),
            "response_bytes": stdout_path.stat().st_size if stdout_path.exists() else 0,
            "hermes_log_bytes": stderr_path.stat().st_size if stderr_path.exists() else 0,
        },
    }
    meta["gpus_after"] = gpu_state()
    meta_path.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    log(
        f"{spec['slug']}: {status} in {wall_seconds}s wall ({meta['model_ready_seconds']}s to loaded), "
        f"{output_tokens} output tokens, decode {decode_tps} tok/s, "
        f"{project['file_count']} files, page {project['page_lines']} lines"
    )
    return meta


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--models", default=",".join(m["slug"] for m in MODELS), help="comma-separated slugs")
    parser.add_argument("--reasoning", default="high")
    parser.add_argument(
        "--toolsets",
        default="terminal,file,web,browser,todo",
        help="Hermes toolsets enabled for the run (deliberately excludes 'skills' for a clean benchmark)",
    )
    parser.add_argument("--timeout", type=int, default=5400, help="per-model timeout in seconds")
    parser.add_argument("--out", help="output run directory (default: runs/<timestamp>)")
    parser.add_argument("--force", action="store_true", help="rerun models even if complete")
    parser.add_argument("--dry-run", action="store_true", help="print prompts without running anything")
    parser.add_argument("--hermes", default=HERMES)
    parser.add_argument("--presets", default=PRESETS)
    parser.add_argument("--llama-log", default=LLAMA_LOG)
    parser.add_argument("--router", default=ROUTER_URL)
    args = parser.parse_args(argv)

    wanted = [item.strip() for item in args.models.split(",") if item.strip()]
    by_slug = {m["slug"]: m for m in MODELS}
    by_model = {m["model"]: m for m in MODELS}
    selected = []
    for name in wanted:
        spec = by_slug.get(name) or by_model.get(name)
        if not spec:
            raise SystemExit(f"unknown model '{name}' (known: {', '.join(by_slug)})")
        selected.append(spec)

    if args.dry_run:
        for spec in selected:
            ctx_tokens = preset_ctx(args.presets, spec["model"])
            values = prompt_values(Path("/tmp/example-work-dir"), spec, ctx_tokens, args.reasoning)
            prompt = render_prompt(PROMPT_PATH.read_text(encoding="utf-8"), values)
            print(f"===== {spec['slug']} =====")
            print(prompt)
        return 0

    if args.out:
        run_root = Path(args.out)
        if not run_root.is_absolute():
            run_root = REPO_ROOT / run_root
    else:
        run_root = REPO_ROOT / "runs" / dt.datetime.now().strftime("%Y-%m-%d-%H%M")
    run_root.mkdir(parents=True, exist_ok=True)

    run_meta_path = run_root / "run.json"
    run_meta = load_json(run_meta_path) or {}
    if not run_meta:
        run_meta = {
            "date": dt.datetime.now().astimezone().strftime("%Y-%m-%d"),
            "hermes_version": hermes_version(args.hermes),
            "llama_build": llama_build(),
            "gpus": gpu_state(),
            "host": {
                "cpu": os.uname().machine,
                "os": run(["uname", "-sr"]).stdout.strip(),
                "gpu_note": "RTX 3080 10 GiB sm_86 + GTX 1080 8 GiB sm_61",
            },
            "prompt_sha256": hashlib.sha256(PROMPT_PATH.read_bytes()).hexdigest(),
            "script_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            "reasoning_effort": args.reasoning,
            "toolsets": args.toolsets,
            "skills_toolset": "disabled",
            "timeout_seconds": args.timeout,
        }
        run_meta_path.write_text(json.dumps(run_meta, indent=2) + "\n", encoding="utf-8")

    results = []
    for spec in selected:
        results.append(run_model(spec, run_root, args, run_meta))

    log("summary:")
    for meta in results:
        log(
            f"  {meta['model']}: {meta['status']} | {meta['wall_seconds']}s | "
            f"{meta['quant']} | ctx {meta['ctx']} | reasoning {meta['reasoning_effort']} | "
            f"decode {meta['llama_server']['decode_tokens_per_second']} tok/s"
        )
    log(f"wrote {run_root}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
