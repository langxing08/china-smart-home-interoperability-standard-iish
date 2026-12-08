// One measurement helper for the whole site (owner-accounts.md, "Events").
// The site runs in "aggregate" mode (lib/site-config.json
// runtimePrivacy.analytics: "aggregate"): events are {name, path, props}
// only — no visitor id, no cookie, nothing in storage. Every reporter calls
// trackEvent at the moment the action happens, never on page load; page_view
// is the one navigation event, sent by components/site/Analytics.tsx.

type EventProps = Record<string, string | number | boolean | null | undefined>;

declare global {
  interface Window {
    __shipsiteEvents?: { name: string; path: string; at: number }[];
    gtag?: (...args: unknown[]) => void;
    plausible?: (name: string, options?: { props?: EventProps }) => void;
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
  }
}

const EVENT_ENDPOINT = "/api/_site/events";
const EVENT_NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;

function currentPath(): string {
  if (typeof window === "undefined") return "/";
  return window.location.pathname || "/";
}

function record(name: string, path: string, at: number) {
  if (typeof window === "undefined") return;
  window.__shipsiteEvents = window.__shipsiteEvents ?? [];
  window.__shipsiteEvents.push({ name, path, at });
}

// Forward to whichever analytics platforms the page loaded (Analytics only
// mounts them in production), under the names those platforms accept.
function forwardToPlatforms(name: string, props: EventProps) {
  if (typeof window === "undefined") return;
  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", name, props);
    }
    if (typeof window.plausible === "function") {
      window.plausible(name, { props });
    }
    if (typeof window.clarity === "function") {
      // Clarity takes the step name, then records it as funnel_step so the
      // owner can open the recordings of one step from the data view.
      window.clarity("event", name);
      window.clarity("set", "funnel_step", name);
    }
  } catch {
    // An analytics platform failing must never break the visitor's action.
  }
}

function sendToWorker(name: string, path: string, props: EventProps) {
  if (typeof navigator === "undefined" || typeof window === "undefined") return;
  try {
    const payload = JSON.stringify({ name, path, props });
    // sendBeacon survives the tab closing on the click that produced the
    // event; fetch keepalive covers engines without beacon support.
    if (typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon(EVENT_ENDPOINT, new Blob([payload], { type: "application/json" }));
    } else {
      void fetch(EVENT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      });
    }
  } catch {
    // The visitor's action already happened; a failed report must not throw.
  }
}

/**
 * Report one site event at the moment it happens. Never call this during
 * render or on page load — only from handlers and effects that answer a
 * completed visitor action (submit, copy, open, purchase).
 */
export function trackEvent(name: string, props: EventProps = {}) {
  if (!EVENT_NAME_RE.test(name)) return;
  const path = currentPath();
  const at = Date.now();
  record(name, path, at);
  forwardToPlatforms(name, props);
  sendToWorker(name, path, props);
}

/**
 * The navigation event: page_view with entrance:true on a visitor's entrance
 * page, false on every view after it. Fired by Analytics, not by callers.
 */
export function trackPageView(pathname: string, entrance: boolean) {
  const at = Date.now();
  record("page_view", pathname, at);
  forwardToPlatforms("page_view", { entrance });
  sendToWorker("page_view", pathname, { entrance });
}
