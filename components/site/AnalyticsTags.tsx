"use client";

// The owner's analytics tags, from lib/site-config.json's `analyticsTags`
// (Shipsite keeps that current from the owner's settings, so an id change
// needs no code change here). Rendered on the production build only — the
// preview and the dev Worker stay clean — and injected once per page load in
// an effect on <head>: the component itself renders nothing.
//   ga4       — gtag.js: dataLayer + gtag bootstrap, then /gtag/js?id=<ga4>
//   clarity   — Microsoft Clarity: clarity bootstrap, then /tag/<id>
//   gtm       — Google Tag Manager: gtm.start dataLayer event, then /gtm.js?id=<gtm>
//   cloudflare— Cloudflare Web Analytics: beacon.min.js + data-cf-beacon token
//   plausible — the config's own script src + data-domain
// Each tag loads only when its key is present in the config.

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

type AnalyticsTagsConfig = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string } | null;
};

export function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = siteConfig.analyticsTags as AnalyticsTagsConfig | undefined;
    if (!tags) return;

    const w = window as Window & {
      dataLayer?: unknown[];
      gtag?: (...args: unknown[]) => void;
      clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
    };

    const append = (src: string, attrs?: Record<string, string>) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      for (const [name, value] of Object.entries(attrs ?? {})) {
        script.setAttribute(name, value);
      }
      document.head.appendChild(script);
    };

    // GA4 — gtag.js
    if (tags.ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag() {
        w.dataLayer?.push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4);
      append(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }

    // Microsoft Clarity
    if (tags.clarity) {
      w.clarity =
        w.clarity ||
        function clarity() {
          (w.clarity!.q = w.clarity!.q || []).push(arguments);
        };
      append(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }

    // Google Tag Manager
    if (tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      append(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }

    // Cloudflare Web Analytics
    if (tags.cloudflare) {
      append("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    // Plausible — the script address comes from the config, never written here.
    if (tags.plausible?.src) {
      const script = document.createElement("script");
      script.src = tags.plausible.src;
      script.defer = true;
      if (tags.plausible.domain) {
        script.setAttribute("data-domain", tags.plausible.domain);
      }
      document.head.appendChild(script);
    }
  }, []);

  return null;
}
