import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Privacy — Llama Snake",
  description: "How Llama Snake handles local game scores and optional analytics.",
  alternates: { canonical: "/privacy" },
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return (
    <div className="page">
      <main className="privacy">
        <p className="eyebrow">Privacy</p>
        <h1>Privacy Policy</h1>
        <p>
          Llama Snake is a personal benchmark project by Aļģis Bernatovičs (Dobele, Latvia).
          Contact: <a href="mailto:algis.bernatovics@gmail.com">algis.bernatovics@gmail.com</a>.
        </p>

        <h2>What stays on your device</h2>
        <p>
          The hub has no accounts or forms. The generated snake games may store your best score in
          browser localStorage. This data stays in your browser and is not sent to me.
        </p>

        <h2>Analytics</h2>
        <p>
          If you click &quot;Accept analytics&quot;, Llama Snake loads Google Analytics 4 to
          measure page views and basic usage. Google Analytics sets cookies or identifiers such as{' '}
          <code>_ga</code> and sends usage data to Google. The legal basis is your consent. No
          analytics script or cookie is loaded before you accept. If you click &quot;Reject
          analytics&quot;, the choice is stored and no analytics runs. I do not use this data for
          advertising or sell it.
        </p>
        <p>
          The site is hosted on Vercel, which processes standard request logs such as IP address,
          user agent and requested URL as a hosting provider.
        </p>

        <h2>Your choices</h2>
        <p>
          Use &quot;Cookie settings&quot; in the footer to change or withdraw your consent at any
          time. You may also request access, correction, deletion, restriction, portability or
          object to processing, and may complain to the Latvian data protection authority (DVI).
          Contact: <a href="mailto:algis.bernatovics@gmail.com">algis.bernatovics@gmail.com</a>.
        </p>
        <p className="privacy-meta">Last updated: 2026-12-20</p>
      </main>
      <SiteFooter />
    </div>
  );
}
