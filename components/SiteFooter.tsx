import { CookieSettingsButton } from "./CookieSettingsButton";

const REPO = "https://github.com/algisbernatovics/llama-snake";
const ROUTER_REPO = "https://github.com/algisbernatovics/llama-server";

export function SiteFooter() {
  return (
    <footer className="footer">
      <div>
        <span className="brand-mark" aria-hidden="true">▸</span> <strong>Llama Snake</strong> ·
        MIT · built by Aļģis Bernatovičs
      </div>
      <div className="footer-links">
        <a href={REPO}>GitHub</a>
        <a href={ROUTER_REPO}>llama-server</a>
        <a href={`${REPO}/blob/main/BENCHMARK.md`}>Benchmark</a>
        <a href="/privacy">Privacy</a>
        <CookieSettingsButton className="footer-link-button" />
      </div>
    </footer>
  );
}
