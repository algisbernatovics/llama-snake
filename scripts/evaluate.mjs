#!/usr/bin/env node
/**
 * Evaluate one or more generated snakes: clean install, typecheck, production
 * build, headless browser smoke checks, README/source checks, screenshots.
 *
 * Usage:
 *   node scripts/evaluate.mjs [--slug gemma4-26b] [--source runs/<run>/<model>-64K/finished]
 *                             [--out /tmp/opencode/eval/<slug>] [--shots docs/screenshots]
 *
 * Requires Playwright's chromium. The local host uses @playwright/test from a
 * sibling checkout via PLAYWRIGHT_MODULE=/path/to/@playwright/test/index.mjs;
 * otherwise a normal `playwright` install is used.
 */
import { spawn, spawnSync } from 'node:child_process';
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SNAKES = {
  'gemma4-26b': { model: 'Gemma4-26B', quant: 'UD-Q4_K_M', runFolder: 'Gemma4-26B-64K', port: 3101 },
  'qwen3.6-35b-a3b': { model: 'Qwen3.6-35B-A3B-UD-Q4_K_M', quant: 'UD-Q4_K_M', runFolder: 'Qwen3.6-35B-A3B-UD-Q4_K_M-64K', port: 3102 },
  'qwen4-35b-a3b': { model: 'Qwen4-35B-A3B-Q4_K_M', quant: 'Q4_K_M', runFolder: 'Qwen4-35B-A3B-Q4_K_M-64K', port: 3103 },
};

function arg(name, fallback = undefined) {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
function argAll(name) {
  const values = [];
  for (let i = 0; i < process.argv.length; i += 1) {
    if (process.argv[i] === `--${name}` && process.argv[i + 1]) values.push(process.argv[i + 1]);
  }
  return values;
}
function runSync(cmd, args, cwd, timeout = 300000) {
  const started = Date.now();
  const res = spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout, env: { ...process.env, CI: '1' } });
  return {
    ok: res.status === 0,
    status: res.status,
    signal: res.signal,
    seconds: Math.round((Date.now() - started) / 100) / 10,
    output: `${res.stdout || ''}\n${res.stderr || ''}`.slice(-4000),
  };
}
async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}
async function listFiles(dir, base = dir, acc = []) {
  if (!(await exists(dir))) return acc;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '.git') continue;
    if (entry.isDirectory()) await listFiles(full, base, acc);
    else acc.push(path.relative(base, full));
  }
  return acc;
}

async function loadChromium() {
  const candidates = [];
  if (process.env.PLAYWRIGHT_MODULE) candidates.push(process.env.PLAYWRIGHT_MODULE);
  candidates.push('playwright', 'playwright-core', '@playwright/test');
  let lastError;
  for (const candidate of candidates) {
    try {
      const mod = await import(candidate);
      if (mod.chromium) return mod.chromium;
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`Playwright not found (${lastError?.message}). Set PLAYWRIGHT_MODULE or install playwright.`);
}

async function waitForHttp(url, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { redirect: 'manual' });
      if (res.status < 500) return true;
    } catch {
      // server not up yet
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function checkReadme(srcDir, spec) {
  const readmePath = path.join(srcDir, 'README.md');
  if (!(await exists(readmePath))) return { present: false };
  const text = await readFile(readmePath, 'utf8');
  const lower = text.toLowerCase();
  return {
    present: true,
    lines: text.split(/\r?\n/).length,
    has_npm_install: lower.includes('npm install'),
    has_npm_dev: lower.includes('npm run dev'),
    has_built_by: /##\s*Built by/i.test(text),
    has_self_configuration: /self configuration/i.test(text),
    mentions_model: text.includes(spec.model),
    mentions_quant: text.includes(spec.quant),
    mentions_ctx: /64\s*K|65,?536/i.test(text),
    mentions_reasoning: /reasoning/i.test(text),
    mentions_build_verify: /npm run build/i.test(text),
    tail: text.slice(-1400),
  };
}

async function checkSource(srcDir) {
  const files = await listFiles(srcDir);
  let code = '';
  for (const rel of files) {
    if (!/\.(tsx?|jsx?|mjs|css)$/.test(rel)) continue;
    code += `\n/* ${rel} */\n` + (await readFile(path.join(srcDir, rel), 'utf8'));
  }
  let deps = {};
  try {
    deps = JSON.parse(await readFile(path.join(srcDir, 'package.json'), 'utf8')).dependencies || {};
  } catch {
    // ignore
  }
  const depNames = Object.keys(deps).sort();
  const gameEngines = ['phaser', 'pixi.js', 'kaboom', 'excalibur', 'matter-js', 'three', '@babylonjs/core'];
  return {
    files_scanned: files.length,
    source_files: files.filter((f) => !f.startsWith('public/') && f !== 'package-lock.json' && f !== 'README.md'),
    dependencies: depNames,
    no_game_engine: !depNames.some((d) => gameEngines.includes(d)),
    arrow_keys: /Arrow(Up|Down|Left|Right)/.test(code),
    wasd: /KeyW|['"`]w['"`]/i.test(code) && /KeyS|['"`]s['"`]/i.test(code),
    reverse_guard: /(opposite|reverse|180|backwards?|neck|previous direction|prevDir)/i.test(code),
    local_storage: /localStorage/.test(code),
    pause: /pause/i.test(code),
    restart: /restart|new game|reset/i.test(code),
    speed_scaling: /(speed|interval|delay|tick(?:ms|rate)?)s?\b/i.test(code) && /score/i.test(code),
    game_over: /game\s*over|gameover/i.test(code),
    on_screen_controls: /(onScreen|d-?pad|ArrowUp|▲|↑)/i.test(code),
    uses_request_animation_frame: /requestAnimationFrame/.test(code),
    uses_canvas: /<canvas|getContext\(/i.test(code),
    lines_page: (code.match(/\/\* app\/page\.tsx \*\/[\s\S]*?(?=\n\/\* |$)/) || [''])[0].split('\n').length,
  };
}

async function browserChecks(url, srcDir, spec, shotsDir) {
  const chromium = await loadChromium();
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(String(e.message || e)));
  const result = {
    url,
    consoleErrors,
    pageErrors,
  };
  try {
    const res = await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
    result.http_status = res?.status();
    result.title = await page.title();
    await page.waitForTimeout(600);

    result.dark_theme = await page.evaluate(() => {
      const parse = (color) => {
        const m = color && color.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const parts = m[1].split(',').map((x) => parseFloat(x));
        const [r, g, b] = parts;
        const alpha = parts.length > 3 ? parts[3] : 1;
        if (alpha === 0) return null;
        return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      };
      const lum = parse(getComputedStyle(document.body).backgroundColor) ?? parse(getComputedStyle(document.documentElement).backgroundColor);
      return { bodyLum: lum, isDark: lum === null ? null : lum < 0.45 };
    });
    result.layout = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
    }));
    result.dpad_svg_icons = await page.locator('svg[class*="lucide-arrow"], svg[class*="lucide-chevron"]').count();

    result.canvas = await page.evaluate(() =>
      Array.from(document.querySelectorAll('canvas')).map((c) => ({
        width: c.width,
        height: c.height,
        cssWidth: c.getBoundingClientRect().width,
        cssHeight: c.getBoundingClientRect().height,
      })),
    );

    const buttons = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button, [role="button"], a')).map((el) => ({
        text: (el.textContent || '').trim().slice(0, 60),
        aria: el.getAttribute('aria-label') || '',
        title: el.getAttribute('title') || '',
      })),
    );
    result.buttons = buttons.slice(0, 40);
    const dpad = buttons.filter((b) => /(up|down|left|right|▲|▼|◀|▶|↑|↓|←|→)/i.test(`${b.text} ${b.aria} ${b.title}`));
    result.dpad_buttons = dpad.length;

    const shot = async (name) => {
      await mkdir(shotsDir, { recursive: true });
      await page.screenshot({ path: path.join(shotsDir, `${spec.slug}-${name}.png`), fullPage: true });
    };
    await shot('initial');

    const startButton = page.getByRole('button', { name: /start|play|new game/i }).first();
    if (await startButton.count()) {
      await startButton.click({ timeout: 3000 }).catch(() => {});
      result.clicked_start = true;
    } else {
      await page.keyboard.press('Enter');
      result.clicked_start = false;
    }
    await page.waitForTimeout(500);

    const stateA = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      const canvas = c ? c.toDataURL() : null;
      return { canvas, text: document.body.innerText.slice(0, 500), html: document.body.innerHTML };
    });
    const frameA = await page.screenshot();
    await page.waitForTimeout(800);
    const stateB = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      const canvas = c ? c.toDataURL() : null;
      return { canvas, text: document.body.innerText.slice(0, 500), html: document.body.innerHTML };
    });
    const frameB = await page.screenshot();
    result.motion_dom = stateA.html !== stateB.html || (stateA.canvas !== null && stateA.canvas !== stateB.canvas);
    result.motion_visual = !frameA.equals(frameB);
    result.motion = result.motion_visual || result.motion_dom;
    result.after_start_text = stateB.text;
    await shot('playing');

    // Keyboard input: no errors expected.
    for (const key of ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'w', 'a', 's', 'd']) {
      await page.keyboard.press(key);
      await page.waitForTimeout(90);
    }
    result.keyboard_dispatched = true;

    // Pause / resume via button or key.
    const pauseButton = page.getByRole('button', { name: /pause|resume/i }).first();
    const textBeforePause = await page.evaluate(() => document.body.innerText);
    if (await pauseButton.count()) {
      await pauseButton.click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(300);
      const after = await page.evaluate(() => document.body.innerText);
      result.pause_toggle = textBeforePause !== after || /paused/i.test(after);
      await pauseButton.click({ timeout: 2000 }).catch(() => {});
    } else {
      let toggled = false;
      for (const key of ['p', ' ']) {
        await page.keyboard.press(key);
        await page.waitForTimeout(300);
        const after = await page.evaluate(() => document.body.innerText);
        if (textBeforePause !== after || /paused/i.test(after)) {
          toggled = true;
          await page.keyboard.press(key);
          break;
        }
        await page.keyboard.press(key);
      }
      result.pause_toggle = toggled;
    }

    // Click an on-screen direction button if present.
    if (dpad.length) {
      const selector = 'button, [role="button"]';
      const count = await page.locator(selector).count();
      for (let i = 0; i < count; i += 1) {
        const info = await page.locator(selector).nth(i).evaluate((el) => ({
          text: (el.textContent || '').trim(),
          aria: el.getAttribute('aria-label') || '',
          title: el.getAttribute('title') || '',
        }));
        if (/(up|down|left|right|▲|▼|◀|▶|↑|↓|←|→)/i.test(`${info.text} ${info.aria} ${info.title}`)) {
          await page.locator(selector).nth(i).click({ timeout: 1500 }).catch(() => {});
          result.dpad_clicked = true;
          break;
        }
      }
    }

    // Drive into a wall and capture game over screen.
    await page.keyboard.press('Enter').catch(() => {});
    await page.waitForTimeout(300);
    const restartButton = page.getByRole('button', { name: /restart|new game|start|play/i }).first();
    if (await restartButton.count()) await restartButton.click({ timeout: 1500 }).catch(() => {});
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(6000);
    await shot('gameover');
    const gameOver = await page.evaluate(() => {
      const text = document.body.innerText;
      const storage = {};
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        storage[key] = localStorage.getItem(key);
      }
      return { text: text.slice(0, 800), gameOverText: /game over|game over|you scored|final score|score/i.test(text), storage };
    });
    result.gameover_text = gameOver.gameOverText;
    result.local_storage = gameOver.storage;
    result.gameover_snapshot_text = gameOver.text;

    // Reload and read best score text.
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    result.reload_text = (await page.evaluate(() => document.body.innerText)).slice(0, 500);
    await page.waitForTimeout(300);
  } catch (err) {
    result.error = String(err?.stack || err);
    await mkdir(shotsDir, { recursive: true });
    await page.screenshot({ path: path.join(shotsDir, `${spec.slug}-error.png`), fullPage: true }).catch(() => {});
  } finally {
    await browser.close();
  }
  return result;
}

async function evaluate(spec) {
  const outDir = path.resolve(arg('out', `/tmp/opencode/eval/${spec.slug}`));
  const explicitSource = arg('source');
  const runArg = arg('run');
  let srcDir = explicitSource ? path.resolve(explicitSource) : null;
  if (!srcDir && runArg) {
    const runDir = path.resolve(ROOT, runArg);
    srcDir = path.join(runDir, spec.runFolder, 'finished');
  }
  if (!srcDir) srcDir = path.join(ROOT, 'snakes', spec.slug);
  const shotsDir = path.resolve(arg('shots', path.join(ROOT, 'docs/screenshots')));
  const report = { slug: spec.slug, model: spec.model, quant: spec.quant, source: path.relative(ROOT, srcDir), started_at: new Date().toISOString() };

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  console.log(`\n=== ${spec.slug} (${srcDir}) ===`);

  report.readme = await checkReadme(srcDir, spec);
  report.source = await checkSource(srcDir);

  // copy source without build artifacts
  const appDir = path.join(outDir, 'app');
  await cp(srcDir, appDir, {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(srcDir, src);
      return !rel.split(path.sep).some((part) => ['node_modules', '.next', '.git', 'out'].includes(part));
    },
  });

  const hasLock = await exists(path.join(appDir, 'package-lock.json'));
  report.install = runSync(hasLock ? 'npm' : 'npm', hasLock ? ['ci'] : ['install'], appDir, 300000);
  const pkg = JSON.parse(await readFile(path.join(appDir, 'package.json'), 'utf8'));
  report.scripts = pkg.scripts || {};
  if (pkg.scripts?.typecheck) {
    report.typecheck = runSync('npm', ['run', 'typecheck'], appDir, 180000);
  } else {
    report.typecheck = { skipped: true };
  }
  report.build = runSync('npm', ['run', 'build'], appDir, 300000);
  if (pkg.scripts?.test) {
    report.tests = runSync('npm', ['test'], appDir, 180000);
  } else {
    report.tests = { skipped: true };
  }
  report.source.dependencies_after_install = Object.keys(pkg.dependencies || {}).sort();

  if (report.build.ok) {
    const port = Number(arg('port', spec.port));
    const url = `http://127.0.0.1:${port}`;
    const server = spawn('npm', ['run', 'start', '--', '-p', String(port), '-H', '127.0.0.1'], {
      cwd: appDir,
      stdio: 'ignore',
      detached: true,
    });
    try {
      report.server_up = await waitForHttp(url);
      report.browser = report.server_up
        ? await browserChecks(url, appDir, spec, shotsDir)
        : { skipped: true, reason: 'server did not start' };
    } finally {
      try {
        process.kill(-server.pid, 'SIGTERM');
      } catch {
        // already gone
      }
      await new Promise((r) => setTimeout(r, 500));
    }
  } else {
    report.browser = { skipped: true, reason: 'build failed' };
  }

  report.finished_at = new Date().toISOString();
  await writeFile(path.join(outDir, 'eval.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(
    JSON.stringify(
      {
        slug: spec.slug,
        install_ok: report.install.ok,
        install_seconds: report.install.seconds,
        typecheck: report.typecheck.skipped ? 'skipped' : report.typecheck.ok,
        build_ok: report.build.ok,
        build_seconds: report.build.seconds,
        browser_checks: report.browser?.error ? 'error' : report.browser?.skipped ? 'skipped' : 'ran',
        motion: report.browser?.motion,
        dpad_buttons: report.browser?.dpad_buttons,
        console_errors: report.browser?.consoleErrors?.length,
        page_errors: report.browser?.pageErrors?.length,
      },
      null,
      2,
    ),
  );
  return report;
}

async function main() {
  const wanted = argAll('slug');
  const slugs = wanted.length ? wanted : Object.keys(SNAKES);
  for (const slug of slugs) {
    if (!SNAKES[slug]) throw new Error(`unknown slug ${slug}`);
    await evaluate({ slug, ...SNAKES[slug] });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
