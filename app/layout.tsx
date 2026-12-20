import type { Metadata } from "next";
import Script from "next/script";
import "./globals.css";

const GA_MEASUREMENT_ID = "G-MPB2D91MVY";

export const metadata: Metadata = {
  metadataBase: new URL("https://llama-snake.vercel.app"),
  title: "Llama Snake — one prompt, three local models",
  description:
    "Three local LLMs, one Next.js snake-game prompt, and an honest benchmark from an RTX 3080 + GTX 1080 desktop. Play all three generated games.",
  keywords: [
    "local LLM",
    "llama.cpp",
    "LLM benchmark",
    "Next.js",
    "dual GPU",
    "RTX 3080",
    "GTX 1080",
    "snake game",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "Llama Snake — one prompt, three local models",
    description:
      "Three local LLMs, one snake-game prompt, three generated Next.js games. Play the results and read the benchmark.",
    url: "https://llama-snake.vercel.app",
    siteName: "Llama Snake",
    type: "website",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Llama Snake — one prompt, three local models, three snake games",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Llama Snake — one prompt, three local models",
    description:
      "Three local LLMs, one snake-game prompt, three generated Next.js games. Play the results and read the benchmark.",
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}');
          `}
        </Script>
      </body>
    </html>
  );
}
