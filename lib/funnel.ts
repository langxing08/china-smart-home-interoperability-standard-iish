// Selling-funnel event wiring, browser side (selling-funnel.v1).
//
// The page reports funnel events with POST /api/_site/events; the Worker stamps
// each row into shipsite_events and refuses the worker-only payment events, so
// the page never reports a payment. Everything here is fire-and-forget:
// measurement must never block, delay or break a visitor's flow. Events fire
// regardless of the free-first launch state — a paid button carries its marks
// now, so cta_click reads correctly the moment checkout opens.

export type FunnelProps = Record<string, string | number | boolean>;

const SID_KEY = "shipsite_sid";
const ONCE_PREFIX = "shipsite_funnel_";
let sidMemory: string | null = null;

function randomId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** One id per browser, kept in localStorage (never sent anywhere else, never derived from the visitor). */
export function funnelSessionId(): string {
  if (sidMemory) return sidMemory;
  try {
    const kept = window.localStorage.getItem(SID_KEY);
    if (kept && /^[0-9a-f]{16}$/.test(kept)) { sidMemory = kept; return kept; }
    const fresh = randomId();
    window.localStorage.setItem(SID_KEY, fresh);
    sidMemory = fresh;
    return fresh;
  } catch {
    sidMemory ??= randomId();
    return sidMemory;
  }
}

export function sendFunnelEvent(name: string, props: FunnelProps = {}, path?: string): void {
  if (typeof window === "undefined") return;
  try {
    void fetch("/api/_site/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, path: path ?? window.location.pathname, props, sid: funnelSessionId() }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // No network or storage: measurement stays silent, the page never notices.
  }
}

/** True once per browser tab (sessionStorage); storage closed counts as once, so the event still fires. */
export function onceInSession(key: string): boolean {
  try {
    const storageKey = ONCE_PREFIX + key;
    if (window.sessionStorage.getItem(storageKey)) return false;
    window.sessionStorage.setItem(storageKey, "1");
    return true;
  } catch {
    return true;
  }
}

/** The paid-plan cookie the payment return sets ("1" today, a tier id later). Null while checkout is closed. */
export function readPaidPlan(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)shipsite_paid=([^;]*)/);
  if (!match) return null;
  try { return decodeURIComponent(match[1]) || null; } catch { return null; }
}

/** Pages that read the draft parts' clauses in plain English: the clause library and the standards interpretations. */
export const CLAUSE_PAGE_RE = /^\/(?:clauses|standards)(?:\/|$)/;

let ctaBound = false;

/** One delegated listener for the whole page: every click on a [data-shipsite-cta] reports cta_click. */
export function bindCtaClickTracking(): void {
  if (ctaBound || typeof document === "undefined") return;
  ctaBound = true;
  document.addEventListener("click", (event) => {
    const target = (event.target instanceof Element ? event.target : null)?.closest("[data-shipsite-cta]");
    if (!(target instanceof Element)) return;
    const props: FunnelProps = {
      moment: target.getAttribute("data-shipsite-moment") ?? "",
      offer: target.getAttribute("data-shipsite-offer") ?? "",
      label: (target.textContent ?? "").trim().slice(0, 120),
    };
    const variant = target.getAttribute("data-shipsite-variant");
    if (variant) props.variant = variant;
    if (target instanceof HTMLAnchorElement) {
      const href = target.getAttribute("href");
      if (href) props.href = href;
    }
    sendFunnelEvent("cta_click", props);
  }, { capture: true });
}
