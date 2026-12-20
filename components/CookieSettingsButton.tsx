"use client";

export function CookieSettingsButton({ className }: { className?: string }) {
  function handleClick() {
    try {
      window.localStorage.removeItem("analytics-consent");
    } catch {
      // Reload still re-opens the consent banner when storage is unavailable.
    }
    window.location.reload();
  }

  return (
    <button type="button" className={className} onClick={handleClick}>
      Cookie settings
    </button>
  );
}
