import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: "https://llama-snake.vercel.app/sitemap.xml",
    host: "https://llama-snake.vercel.app",
  };
}
