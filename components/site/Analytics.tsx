"use client";

// The site's analytics mount (owner-accounts.md, "Analytics (production
// only)"). It reads the owner's analyticsTags from lib/site-config.json and
// loads each connected platform's script — on the production site only, never
// on a preview — and records the page_view event through the site's one
// measurement helper (lib/events.ts). page_view is the only event that fires
// on a page view itself; every other event the site reports (task_start,
// task_complete, clause_opened, …) fires at the moment its action happens,
// from the component where the action lives.

import { useEffect } from "react";
import { trackPageView } from "../../lib/events";

export type AnalyticsTags = {
  ga4?: string;
  clarity?: string;
  cloudflare?: string;
  gtm?: string;
  plausible?: { src: string; domain: string };
};

function loadScript(src: string, attrs: Record<string, string> = {}) {
  const el = document.createElement("script");
  el.async = true;
  el.src = src;
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  document.head.appendChild(el);
}

function w(): Record<string, unknown> {
  return window as unknown as Record<string, unknown>;
}

// One loader per key of analyticsTags: each loads only when the owner has
// that platform (a missing key stays missing), and none loads on a preview.
function loadPlatforms(tags: AnalyticsTags) {
  if (tags.ga4) {
    const store = (w().dataLayer as unknown[] | undefined) ?? [];
    w().dataLayer = store;
    const gtag = (...args: unknown[]) => store.push(args);
    w().gtag = gtag;
    gtag("js", new Date());
    gtag("config", tags.ga4);
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
  }
  if (tags.gtm) {
    const store = (w().dataLayer as unknown[] | undefined) ?? [];
    w().dataLayer = store;
    store.push({ "gtm.start": Date.now(), event: "gtm.js" });
    loadScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
  }
  if (tags.clarity) loadScript(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
  if (tags.cloudflare) {
    loadScript("https://static.cloudflareinsights.com/beacon.min.js", {
      "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
    });
  }
  if (tags.plausible?.src) loadScript(tags.plausible.src, { "data-domain": tags.plausible.domain });
}

export default function Analytics({
  analyticsTags,
  loadPlatformsOnThisBuild = false,
}: {
  analyticsTags?: AnalyticsTags | null;
  loadPlatformsOnThisBuild?: boolean;
}) {
  useEffect(() => {
    // A page view that came from this site is not an entrance. This is a
    // static export: every navigation is a fresh document, so the referrer's
    // origin is the signal, and the measurement helper keeps nothing in
    // storage (runtimePrivacy.analytics: "aggregate").
    let entrance = true;
    try {
      if (document.referrer) entrance = new URL(document.referrer).origin !== window.location.origin;
    } catch {
      /* an unparsable referrer is still an entrance */
    }
    if (loadPlatformsOnThisBuild && analyticsTags) loadPlatforms(analyticsTags);
    trackPageView(window.location.pathname, entrance);
  }, [analyticsTags, loadPlatformsOnThisBuild]);
  return null;
}
