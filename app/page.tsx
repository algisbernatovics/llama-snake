const REPO = "https://github.com/algisbernatovics/llama-snake";
const ROUTER_REPO = "https://github.com/algisbernatovics/llama-server";

type Game = {
  slug: string;
  name: string;
  quant: string;
  verdict: "best" | "playable" | "broken";
  verdictLabel: string;
  wall: string;
  tokPerSec: string;
  tokens: string;
  speedLine: string;
  blurb: string;
  cta: string;
  screenshot: string;
  source: string;
};

const GAMES: Game[] = [
  {
    slug: "qwen4",
    name: "Qwen4-35B-A3B",
    quant: "Q4_K_M",
    verdict: "best",
    verdictLabel: "Best result — my pick",
    wall: "21m 00s",
    tokPerSec: "30.09",
    tokens: "34,264",
    speedLine: "Q4_K_M · 64K context · reasoning high · 21m 00s wall · 30.09 tok/s decode",
    blurb:
      "Polished dark UI, labelled D-pad, clean score/best/speed stats and the full README the prompt asked for. Built from the same prompt as the other two.",
    cta: "Play Qwen4",
    screenshot: "/screenshots/qwen4-35b-a3b-playing.png",
    source: `${REPO}/tree/main/snakes/qwen4-35b-a3b`,
  },
  {
    slug: "qwen3.6",
    name: "Qwen3.6-35B-A3B",
    quant: "UD-Q4_K_M",
    verdict: "playable",
    verdictLabel: "Playable",
    wall: "4m 10s",
    tokPerSec: "52.88",
    tokens: "8,799",
    speedLine: "UD-Q4_K_M · 64K context · reasoning high · 4m 10s wall · 52.88 tok/s decode",
    blurb:
      "Clean and playable, and the fastest run of the three. Simpler visually than Qwen4, but it does the job from the same prompt.",
    cta: "Play Qwen3.6",
    screenshot: "/screenshots/qwen3.6-35b-a3b-playing.png",
    source: `${REPO}/tree/main/snakes/qwen3.6-35b-a3b`,
  },
  {
    slug: "gemma4",
    name: "Gemma4-26B",
    quant: "UD-Q4_K_M",
    verdict: "broken",
    verdictLabel: "Broken on play — kept as generated",
    wall: "3m 54s",
    tokPerSec: "50.06",
    tokens: "7,575",
    speedLine: "UD-Q4_K_M · 64K context · reasoning high · 3m 54s wall · 50.06 tok/s decode",
    blurb:
      "It builds and passes the automated smoke checks, but it is not playable in a real session. Published unchanged because that is the benchmark result.",
    cta: "Open Gemma4 (broken)",
    screenshot: "/screenshots/gemma4-26b-playing.png",
    source: `${REPO}/tree/main/snakes/gemma4-26b`,
  },
];

const ROWS = [
  {
    model: "Gemma4-26B",
    quant: "UD-Q4_K_M",
    ctx: "64K",
    reasoning: "high",
    wall: "3m 54s",
    tokens: "7,575",
    tps: "50.06",
    verdict: "Dead in play",
    verdictClass: "broken",
  },
  {
    model: "Qwen3.6-35B-A3B",
    quant: "UD-Q4_K_M",
    ctx: "64K",
    reasoning: "high",
    wall: "4m 10s",
    tokens: "8,799",
    tps: "52.88",
    verdict: "Playable",
    verdictClass: "playable",
  },
  {
    model: "Qwen4-35B-A3B",
    quant: "Q4_K_M",
    ctx: "64K",
    reasoning: "high",
    wall: "21m 00s",
    tokens: "34,264",
    tps: "30.09",
    verdict: "Best — my pick",
    verdictClass: "best",
  },
];

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://llama-snake.vercel.app/#website",
      url: "https://llama-snake.vercel.app/",
      name: "Llama Snake",
      description:
        "One prompt, three local LLMs, three generated Next.js snake games, and an honest benchmark from an RTX 3080 + GTX 1080 desktop.",
      inLanguage: "en",
      author: {
        "@type": "Person",
        name: "Aļģis Bernatovičs",
        url: "https://github.com/algisbernatovics",
      },
    },
    {
      "@type": "ItemList",
      "@id": "https://llama-snake.vercel.app/#games",
      name: "Llama Snake — generated game runs",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Qwen4-35B-A3B snake game — best result",
          url: "https://llama-snake.vercel.app/play/qwen4",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Qwen3.6-35B-A3B snake game — playable",
          url: "https://llama-snake.vercel.app/play/qwen3.6",
        },
        {
          "@type": "ListItem",
          position: 3,
          name: "Gemma4-26B snake game — broken, kept as generated",
          url: "https://llama-snake.vercel.app/play/gemma4",
        },
      ],
    },
  ],
};

function Badge({ verdict, children }: { verdict: Game["verdict"]; children: React.ReactNode }) {
  return <span className={`badge badge-${verdict}`}>{children}</span>;
}

export default function Home() {
  return (
    <div className="page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
      <header className="topbar">
        <a className="brand" href="#top">
          <span className="brand-mark" aria-hidden="true">▸</span> Llama Snake
        </a>
        <nav className="nav" aria-label="Primary">
          <a href="#play">Play</a>
          <a href="#results">Results</a>
          <a href={`${REPO}/blob/main/BENCHMARK.md`}>Benchmark</a>
          <a href={REPO}>GitHub</a>
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          <p className="eyebrow">Local LLM benchmark · dual-GPU desktop</p>
          <h1>
            One prompt. Three local models. <span className="accent">Three snake games.</span>
          </h1>
          <p className="lede">
            I gave the same Next.js snake-game prompt to Gemma4-26B, Qwen3.6-35B-A3B and
            Qwen4-35B-A3B on an RTX 3080 + GTX 1080 machine. Play all three runs and read
            what took, what broke and what it was worth.
          </p>
          <div className="hero-actions">
            <a className="btn btn-primary" href="/play/qwen4">
              Play Qwen4 — best result
            </a>
            <a className="btn" href={`${REPO}/blob/main/BENCHMARK.md`}>
              Read the benchmark
            </a>
            <a className="btn btn-ghost" href={REPO}>
              Source on GitHub
            </a>
          </div>
          <dl className="stats">
            <div>
              <dt>Models</dt>
              <dd>3</dd>
            </div>
            <div>
              <dt>Context</dt>
              <dd>64K</dd>
            </div>
            <div>
              <dt>Reasoning</dt>
              <dd>high</dd>
            </div>
            <div>
              <dt>Runs each</dt>
              <dd>1 cold</dd>
            </div>
            <div>
              <dt>Local</dt>
              <dd>100%</dd>
            </div>
          </dl>
        </section>

        <section id="play" className="section">
          <div className="section-head">
            <h2>Play the three runs</h2>
            <p>
              Each game is the unmodified output from one model, served as a static export
              from the same repo.
            </p>
          </div>
          <div className="cards">
            {GAMES.map((game) => (
              <article key={game.slug} className={`card card-${game.verdict}`}>
                <div className="card-top">
                  <Badge verdict={game.verdict}>{game.verdictLabel}</Badge>
                </div>
                <h3>
                  {game.name} <span className="quant">{game.quant}</span>
                </h3>
                <p className="meta">{game.speedLine}</p>
                <a
                  className="shot"
                  href={`/play/${game.slug}`}
                  aria-label={`Play ${game.name}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={game.screenshot}
                    alt={`${game.name} snake game screenshot`}
                    width={1280}
                    height={900}
                    loading="lazy"
                  />
                </a>
                <p className="blurb">{game.blurb}</p>
                <div className="card-actions">
                  <a
                    className={`btn ${game.verdict === "best" ? "btn-primary" : ""}`}
                    href={`/play/${game.slug}`}
                  >
                    {game.cta} →
                  </a>
                  <a className="text-link" href={game.source}>
                    View source
                  </a>
                </div>
              </article>
            ))}
          </div>
          <p className="fineprint">
            The generated apps live in <code>snakes/</code> untouched. The hub builds static
            exports from temporary copies with only a{" "}
            <code>basePath</code>/export wrapper, so the originals still run standalone.
          </p>
        </section>

        <section id="results" className="section">
          <div className="section-head">
            <h2>Results at a glance</h2>
            <p>
              Same prompt, same Hermes agent setup, one cold run per model on the same
              machine. Full methodology and caveats in{" "}
              <a href={`${REPO}/blob/main/BENCHMARK.md`}>BENCHMARK.md</a>.
            </p>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Quant</th>
                  <th>Context</th>
                  <th>Reasoning</th>
                  <th>Wall time</th>
                  <th>Output tokens</th>
                  <th>Avg decode tok/s</th>
                  <th>My playtest</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.model}>
                    <th scope="row">{row.model}</th>
                    <td>{row.quant}</td>
                    <td>{row.ctx}</td>
                    <td>{row.reasoning}</td>
                    <td>{row.wall}</td>
                    <td>{row.tokens}</td>
                    <td>{row.tps}</td>
                    <td>
                      <span className={`pill pill-${row.verdictClass}`}>{row.verdict}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fineprint">
            Wall time is the full one-shot agent run, including cold model load, prompt
            processing, tool calls and the model&apos;s own build. Decode tok/s is measured
            from llama-server&apos;s per-request timings. All three passed the automated
            install, typecheck, build and browser smoke checks — my playtest is what
            decided the ranking.
          </p>
        </section>

        <section className="section split">
          <div className="panel">
            <h2>Why I built this</h2>
            <p>
              I wanted to see what I could actually run on hardware I already had: an RTX
              3080 and a GTX 1080 in a desktop PC. A simple task — one snake-game prompt,
              the same agent setup, three local models — was enough to compare them, and
              hard enough that the differences showed up in both the code and the clock.
            </p>
            <p>
              What I took away: commercial AI is better at this and cheap enough to use
              every day. For me the only real argument for running a model locally is
              privacy, and I don&apos;t need that here. This is a test of my hardware and
              inference setup, not a pitch for local AI. The useful parts are the
              benchmark, the things that broke, and the dual-GPU router in{" "}
              <a href={ROUTER_REPO}>llama-server</a>.
            </p>
          </div>
          <div className="panel">
            <h2>How it was run</h2>
            <ul className="list">
              <li>
                <strong>Plain Hermes, no side skills.</strong> No skills catalog, no memory
                and no personal context:{" "}
                <code>-t terminal,file,web,browser,todo --ignore-rules</code>. Verified for
                all three sessions: zero skill tool calls, no self-generated skills.
              </li>
              <li>
                <strong>One prompt, one cold run each.</strong> Same{" "}
                <a href={`${REPO}/blob/main/prompts/snake.md`}>prompts/snake.md</a>, 64K
                context, reasoning <code>high</code>, 90-minute timeout.
              </li>
              <li>
                <strong>Existing desktop hardware.</strong> RTX 3080 10 GiB (sm_86) + GTX
                1080 8 GiB (sm_61), i5-13600KF, 30 GiB RAM, balanced power mode with Intel
                Turbo off, driver 580, llama.cpp b13171.
              </li>
              <li>
                <strong>Self-hosted serving.</strong> One OpenAI-compatible endpoint via{" "}
                <a href={ROUTER_REPO}>llama-server</a>; presets and measurements live
                there.
              </li>
            </ul>
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <h2>What&apos;s in the repo</h2>
          </div>
          <div className="repo-grid">
            <a className="repo-card" href={`${REPO}/blob/main/BENCHMARK.md`}>
              <strong>BENCHMARK.md</strong>
              <span>Methodology, full numbers, evaluation matrix, playtest notes and limits.</span>
            </a>
            <a className="repo-card" href={`${REPO}/tree/main/snakes`}>
              <strong>snakes/</strong>
              <span>All three generated Next.js apps, byte-for-byte as the models wrote them.</span>
            </a>
            <a className="repo-card" href={`${REPO}/blob/main/prompts/snake.md`}>
              <strong>prompts/snake.md</strong>
              <span>The single prompt given to every model.</span>
            </a>
            <a className="repo-card" href={`${REPO}/tree/main/scripts`}>
              <strong>scripts/</strong>
              <span>Benchmark runner, browser evaluator and static-export build for the hub.</span>
            </a>
            <a className="repo-card" href={`${REPO}/tree/main/runs`}>
              <strong>runs/</strong>
              <span>Per-model metadata and evaluation JSON from the reported cold run.</span>
            </a>
            <a className="repo-card" href={ROUTER_REPO}>
              <strong>llama-server ↗</strong>
              <span>The dual-GPU llama.cpp router and preset profiles used behind the benchmark.</span>
            </a>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div>
          <span className="brand-mark" aria-hidden="true">▸</span> <strong>Llama Snake</strong> ·
          MIT · built by Aļģis Bernatovičs
        </div>
        <div className="footer-links">
          <a href={REPO}>GitHub</a>
          <a href={ROUTER_REPO}>llama-server</a>
          <a href={`${REPO}/blob/main/BENCHMARK.md`}>Benchmark</a>
        </div>
      </footer>
    </div>
  );
}
