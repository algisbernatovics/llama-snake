import type { MetadataRoute } from "next";

const BASE = "https://llama-snake.vercel.app";
const LASTMOD = new Date("2026-12-20");

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${BASE}/`, lastModified: LASTMOD, changeFrequency: "weekly", priority: 1.0 },
    { url: `${BASE}/play/qwen4`, lastModified: LASTMOD, changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE}/play/qwen3.6`, lastModified: LASTMOD, changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE}/play/gemma4`, lastModified: LASTMOD, changeFrequency: "weekly", priority: 0.6 },
    { url: `${BASE}/privacy`, lastModified: LASTMOD, changeFrequency: "yearly", priority: 0.3 },
  ];
}
