/**
 * Hub config. The three games are static exports placed under
 * `public/play/<slug>/` by `scripts/build-games.mjs`; rewrites make the
 * directory URLs without `index.html` resolve as well.
 * @type {import('next').NextConfig}
 */
const GAME_SLUGS = ['qwen4', 'qwen3.6', 'gemma4'];

const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return {
      beforeFiles: GAME_SLUGS.flatMap((slug) => [
        { source: `/play/${slug}`, destination: `/play/${slug}/index.html` },
        { source: `/play/${slug}/`, destination: `/play/${slug}/index.html` },
      ]),
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
