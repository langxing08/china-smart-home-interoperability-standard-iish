"use client";

// The site's analytics tags, read from lib/site-config.json (key
// `analyticsTags`) — Shipsite keeps that key current from the owner's
// settings, so a later id change needs no code change here.
//
// Production build only (NEXT_PUBLIC_BUILD_ENV=production), never on a
// preview. Renders nothing: the tags are appended to document.head in one
// effect, each vendor only when its key is present. The vendors' bootstrap
// is ordinary code, never script text.

import { useEffect } from "react";
import { siteConfig } from "../lib/site-config";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
  }
}

// Every address in this file is one of the vendors' own endpoints; ids and
// the Plausible src/domain come from the config.
const GA4_SCRIPT = "https://www.googletagmanager.com/gtag/js";
const GTM_SCRIPT = "https://www.googletagmanager.com/gtm.js";
const CLARITY_TAG = "https://www.clarity.ms/tag/";
const CLOUDFLARE_BEACON = "https://static.cloudflareinsights.com/beacon.min.js";

function appendScript(src: string, attrs: Record<string, string> = {}): void {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  for (const [name, value] of Object.entries(attrs)) {
    script.setAttribute(name, value);
  }
  document.head.appendChild(script);
}

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = siteConfig.analyticsTags;
    if (!tags) return;

    // Google Analytics 4: the gtag.js bootstrap, then its loader.
    if (tags.ga4) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() {
        window.dataLayer?.push(arguments);
      };
      window.gtag("js", new Date());
      window.gtag("config", tags.ga4);
      appendScript(`${GA4_SCRIPT}?id=${encodeURIComponent(tags.ga4)}`);
    }

    // Microsoft Clarity: the clarity shim, then its tag loader.
    if (tags.clarity) {
      window.clarity =
        window.clarity ||
        function clarity() {
          const fn = window.clarity as ((...args: unknown[]) => void) & { q?: unknown[] };
          fn.q = fn.q || [];
          fn.q.push(arguments);
        };
      appendScript(`${CLARITY_TAG}${encodeURIComponent(tags.clarity)}`);
    }

    // Google Tag Manager: the dataLayer gtm.start event, then its container loader.
    if (tags.gtm) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`${GTM_SCRIPT}?id=${encodeURIComponent(tags.gtm)}`);
    }

    // Cloudflare Web Analytics: the beacon with its token attribute.
    if (tags.cloudflare) {
      appendScript(CLOUDFLARE_BEACON, {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    // Plausible: src and data-domain read from the config, never written here.
    if (tags.plausible?.src) {
      const attrs: Record<string, string> = {};
      if (tags.plausible.domain) attrs["data-domain"] = tags.plausible.domain;
      appendScript(tags.plausible.src, attrs);
    }
  }, []);

  return null;
}
