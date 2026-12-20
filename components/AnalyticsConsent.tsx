"use client";

import Link from "next/link";
import Script from "next/script";
import { useSyncExternalStore } from "react";

const STORAGE_KEY = "analytics-consent";

type ConsentChoice = "granted" | "denied";

let fallbackChoice: ConsentChoice | null = null;
const listeners = new Set<() => void>();

function normalizeChoice(value: string | null): ConsentChoice | null {
  return value === "granted" || value === "denied" ? value : null;
}

function readChoice(): ConsentChoice | null {
  try {
    const value = normalizeChoice(window.localStorage.getItem(STORAGE_KEY));
    fallbackChoice = value;
    return value;
  } catch {
    return fallbackChoice;
  }
}

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  function handleStorage(event: StorageEvent) {
    if (event.key === STORAGE_KEY) listener();
  }

  window.addEventListener("storage", handleStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function storeChoice(choice: ConsentChoice) {
  fallbackChoice = choice;
  try {
    window.localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // The choice still applies for this page when storage is unavailable.
  }
  notify();
}

export function AnalyticsConsent({ measurementId }: { measurementId: string }) {
  const choice = useSyncExternalStore(subscribe, readChoice, () => undefined);

  if (choice === undefined) {
    return null;
  }

  function choose(nextChoice: ConsentChoice) {
    storeChoice(nextChoice);
  }

  return (
    <>
      {choice === "granted" ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`}
            strategy="afterInteractive"
          />
          <Script id="google-analytics" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${measurementId}');
            `}
          </Script>
        </>
      ) : null}

      {choice === null ? (
        <aside className="consent-banner" aria-label="Analytics cookies">
          <div>
            <strong>Analytics cookies</strong>
            <p>
              Llama Snake uses Google Analytics 4 to understand page usage. It loads only if you
              accept. <Link href="/privacy">Privacy policy</Link>
            </p>
          </div>
          <div className="consent-actions">
            <button type="button" className="btn btn-primary" onClick={() => choose("granted")}>
              Accept analytics
            </button>
            <button type="button" className="btn" onClick={() => choose("denied")}>
              Reject analytics
            </button>
          </div>
        </aside>
      ) : null}
    </>
  );
}
