// CSP script-src (CSP_SCRIPT_SRC wrangler var):
//   unset / anything else -> no script-src of either kind (the default). The
//                            enforced header still carries base-uri,
//                            object-src, frame-src, frame-ancestors and
//                            form-action on every response.
//   "enforce"             -> script-src joins the enforced header, by an
//                            explicit per-site decision.
// The default used to be Content-Security-Policy-Report-Only with no report
// endpoint: it enforced nothing, reported nowhere, and every browser logged a
// console error about it on every page, which the QA tester reported as the
// site's defect (Mashup Creator run_0a7bd2d5-2e9-infra-qa, 2026-11-14).
// Enforcing by default is not safe yet: the sites' ad and analytics tags load
// scripts the allowlist cannot foresee, and a blocked script is a broken tool
// or lost revenue that nothing on the page reports.
// The enforce allowlist comes from dist/__shipsite/csp.json (written by the
// postbuild generate-csp-manifest.mjs): per-route sha256 hashes for inline
// scripts plus the sanctioned external script hosts, with 'wasm-unsafe-eval'
// and blob: for the in-browser tools (WebAssembly decoders, blob-URL workers
// and audio worklets). A missing manifest or an unmapped route fails open: no
// script-src is sent for that response, with a console note so the gap is
// observable.
const cspManifestCache = new WeakMap();

function loadCspManifest(env, requestUrl) {
  let cached = cspManifestCache.get(env.ASSETS);
  if (!cached) {
    cached = env.ASSETS.fetch(new URL("/__shipsite/csp.json", requestUrl))
      .then(async (response) => {
        if (!response.ok) throw new Error(`status_${response.status}`);
        const manifest = await response.json();
        if (!manifest || typeof manifest !== "object" || typeof manifest.routes !== "object" || manifest.routes === null) {
          throw new Error("malformed_manifest");
        }
        return manifest;
      })
      .catch((error) => {
        console.warn(`csp-manifest-unavailable: withholding script-src (fail-open): ${error?.message ?? error}`);
        return null;
      });
    cspManifestCache.set(env.ASSETS, cached);
  }
  return cached;
}

// Request pathname -> manifest route key. Must stay behavior-identical to
// routeKeyForDistPath in scripts/generate-csp-manifest.mjs.
export function cspRouteKey(pathname) {
  let path = pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}

// Legacy indexed URLs the export does not prerender (deep variants under the
// old Chinese-named clause-library slug, /standards（命令库条目）/…) still reach
// the real page: when the asset layer misses, the decoded path is matched
// against the same aliases lib/site-config.ts maps, and the prerendered
// canonical asset (/clauses/ — canonical link already points there) is served
// at the old URL. Literal same-site targets only (P51). Must stay in sync
// with LEGACY_PATH_ALIASES / LEGACY_PATH_PREFIXES in lib/site-config.ts.
const LEGACY_ALIAS_EXACT = {
  "standards（命令库条目）": "/clauses/",
  "standards/clause-library": "/clauses/",
  "standards/clauses": "/clauses/",
  "standards/clause": "/clauses/",
};
const LEGACY_ALIAS_PREFIX = [["standards（命令库条目）/", "/clauses/"]];

export function legacyAliasAssetPath(pathname) {
  let decoded = pathname;
  for (let depth = 0; depth < 2; depth += 1) {
    let next;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) break;
    decoded = next;
  }
  let path = decoded;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  const slug = path.slice(1);
  if (!slug) return null;
  if (LEGACY_ALIAS_EXACT[slug]) return LEGACY_ALIAS_EXACT[slug];
  for (const [prefix, target] of LEGACY_ALIAS_PREFIX) {
    if (slug.startsWith(prefix)) return target;
  }
  // Final fallback, in sync with resolveLegacyAlias in lib/site-config.ts:
  // any variant of the old Chinese-named clause-library slug (e.g.
  // "standards（命令库/学习页）") and any other legacy "standards/…" page map
  // to /clauses/ instead of 404ing. Literal target only (P51). Real routes
  // never reach here: the asset layer serves prerendered route pages first.
  if (slug.startsWith("standards（")) return "/clauses/";
  if (slug.startsWith("standards/")) return "/clauses/";
  return null;
}


// huggingface.co answers a model download whose Referer is a *.workers.dev
// page with a 404 and no CORS header, while the same request with no Referer,
// or with a custom-domain or pages.dev Referer, gets its CDN redirect and
// Access-Control-Allow-Origin (measured 2026-11-17). Under
// strict-origin-when-cross-origin every preview's on-device model failed to
// load and the tool fell back silently (Mashup Creator HTDemucs). A page on
// workers.dev (previews, dev Workers, a site with no domain yet) therefore
// sends no Referer off its own origin; a site on its own domain keeps the
// default policy, so ad networks, partners' referral reports and API keys
// restricted by referrer still see where the visitor came from. Must stay
// behavior-identical to referrerPolicyFor in worker.backend.mjs.
export function referrerPolicyFor(requestUrl) {
  let host = "";
  try { host = new URL(requestUrl).hostname.toLowerCase(); } catch { /* unparsable: strictest */ return "same-origin"; }
  return host === "workers.dev" || host.endsWith(".workers.dev") ? "same-origin" : "strict-origin-when-cross-origin";
}

// Search hygiene the asset layer leaves out (claude-seo audit of Beat Maker,
// 2026-11-18). Must stay behavior-identical to the same functions in
// worker.backend.mjs.
// - A visitor or crawler on plain http is sent to https once, permanently.
//   HSTS only works after a first https visit, and http answered 200, so
//   every page also existed at a second, insecure URL. Local hosts
//   (wrangler dev, the local stack) keep http.
export function httpsRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || /^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  url.protocol = "https:";
  return url.toString();
}

// - A page or crawler request is moved with 301. Any other method (a
//   webhook or form POST sent to http) gets 308, because a 301 lets the
//   client resend it as a GET without its body.
export function httpsRedirectStatus(method) {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

// - The asset layer's trailing-slash redirect (/pricing -> /pricing/) is a
//   307, which says "temporary"; the slash URL is the canonical one for
//   good, so the redirect says so (308 keeps the method like 307 does).
export function permanentRedirectStatus(status) {
  return status === 307 ? 308 : status;
}

// - Next's hashed build output (/_next/static/), and the platform files
//   emit-static-assets.mjs names by their hash (/__shipsite/static/), never
//   change under their name, yet they were served max-age=0, so every page
//   view re-checked every script and stylesheet. Hashed files are cached for
//   a year, on a 304 too, since a revalidation answer replaces the cached
//   headers.
export function cacheControlFor(pathname, status) {
  return (status === 200 || status === 304) && (pathname.startsWith("/_next/static/") || pathname.startsWith("/__shipsite/static/")) ? "public, max-age=31536000, immutable" : null;
}

// The canonical host is the one NEXT_PUBLIC_SITE_URL names; its www twin (or
// bare twin, when the canonical host itself carries www) is the only alias.
// A visitor landing on the twin for a static public page is sent to the
// canonical host once, permanently, so links, canonical tags and the sitemap
// all point at one host. The guard refuses anything uncertain or conflicting
// rather than guessing: non-production environments (the preview never
// redirects), non-https or port-carrying URLs, a canonical host that is not a
// plain https apex-or-www hostname (workers.dev, pages.dev, localhost, a bare
// internal name), and any path or query that is not a plain static page —
// every /api route, sign-in and OAuth callback, billing, checkout, payment,
// webhook and admin path, and any query carrying code, token, state or
// session_id, so an in-flight OAuth or payment round-trip is never bounced.
// Must stay behavior-identical to the starter's publicHostRedirect.
export function publicHostRedirect(request, env) {
  if (env.SHIPSITE_ENVIRONMENT !== "production" || !["GET", "HEAD"].includes(request.method)) return null;
  const url = new URL(request.url);
  let site;
  try { site = new URL(env.NEXT_PUBLIC_SITE_URL); } catch { return null; }
  if (site.protocol !== "https:" || site.port || site.pathname !== "/" || url.port || url.protocol !== "https:" ||
      !site.hostname.includes(".") || /(?:^|\.)(?:workers\.dev|pages\.dev|localhost)$/.test(site.hostname)) return null;
  const twin = site.hostname.startsWith("www.") ? site.hostname.slice(4) : "www." + site.hostname;
  if (url.hostname !== twin || !/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$|^\/(?:robots\.txt|sitemap\.xml)$/i.test(url.pathname) ||
      /\/(?:api|auth|oauth|callback|login|logout|sign-?in|sign-?up|account|billing|checkout|pay|payment|webhook|admin)(?:\/|$)/i.test(url.pathname) ||
      /(?:^|[?&])(?:code|token|state|session_id)=/i.test(url.search)) return null;
  url.hostname = site.hostname;
  return url.href;
}

// A hashed stylesheet that a deploy rotated away can still be requested by a
// page cached on a visitor's device (or an edge cache that outlived the
// deploy). The assets layer answers the miss with a 404, and the page renders
// unstyled. Stylesheet responses on the public hashed paths are therefore
// kept in the edge Cache API for 30 days, and only on a production 404 for
// such a path is the exact cached response restored — same URL, so the same
// bytes the deploy actually served. Writes never block delivery: they run in
// ctx.waitUntil, and any cache error is swallowed — Cache availability never
// blocks asset delivery. Must stay behavior-identical to the starter's
// retainedStyle.
async function retainedStyle(request, response, env, ctx) {
  const url = new URL(request.url);
  if (env.SHIPSITE_ENVIRONMENT !== "production" || request.method !== "GET" || url.search ||
      request.headers.has("Authorization") || request.headers.has("Range") ||
      !/^\/(?:_next\/static\/(?:chunks|css)|__shipsite\/static)\/(?:recipe\.)?[a-z0-9_-]{8,}\.css$/i.test(url.pathname)) return response;
  try {
    const cache = globalThis.caches?.default;
    if (!cache) return response;
    if (response.status === 404) {
      const old = await cache.match(url.href);
      if (old?.status === 200 && old.headers.get("X-Shipsite-Style") === "1" && /^text\/css\b/i.test(old.headers.get("Content-Type"))) return old;
    }
    if (ctx?.waitUntil && response.status === 200 && /^text\/css\b/i.test(response.headers.get("Content-Type")) &&
        !response.headers.has("Set-Cookie") && !/private|no-store/i.test(response.headers.get("Cache-Control"))) {
      const copy = new Response(response.clone().body, { headers: {
        "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=2592000, immutable", "X-Shipsite-Style": "1",
      } });
      ctx.waitUntil(cache.put(url.href, copy).catch(() => {}));
    }
  } catch { /* Cache availability never blocks asset delivery. */ }
  return response;
}

import { handleApi } from "./backend/api.mjs";

export default {
  async fetch(request, env, ctx) {
    const preview = env.SHIPSITE_ENVIRONMENT === "preview";
    const secureUrl = httpsRedirectFor(request.url);
    if (secureUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: secureUrl, "Cache-Control": "public, max-age=3600" } });
    const { pathname } = new URL(request.url);
    // Legacy /commands paths (the clause library's former address family)
    // answer 301 to their clause-library equivalents under /clauses/ — one
    // literal same-site target, never derived from user or remote data.
    if (pathname === "/commands" || pathname.startsWith("/commands/")) {
      return new Response(null, { status: 301, headers: {
        Location: "/clauses/",
        "Cache-Control": "public, max-age=3600",
        "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
        "X-Content-Type-Options": "nosniff",
      } });
    }
    // API routes answer as themselves: never slash-redirected, never the
    // 404 page (backend/api.mjs, per the backend contract).
    if (pathname.startsWith("/api/")) {
      let apiResponse;
      try {
        apiResponse = await handleApi(request, env);
      } catch (error) {
        console.error(`api-handler-crash: ${error?.stack ?? error}`);
        return new Response(JSON.stringify({ error: "api_error", detail: String(error?.stack ?? error) }), { status: 500, headers: { "Content-Type": "application/json" } });
      }
      const apiHeaders = new Headers(apiResponse.headers);
      apiHeaders.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
      apiHeaders.set("X-Content-Type-Options", "nosniff");
      if (preview) apiHeaders.set("X-Robots-Tag", "noindex, nofollow");
      return new Response(apiResponse.body, { status: apiResponse.status, statusText: apiResponse.statusText, headers: apiHeaders });
    }
    // The assets binding is declared for every real deploy ([assets] in
    // wrangler.toml). Where it is absent (a sandbox that mounts the worker
    // alone), serve a minimal page instead of throwing: a followed redirect
    // from an /api route must not surface as a 5xx.
    if (!env.ASSETS?.fetch) {
      return new Response("This page is served from the site's static assets, which are not mounted in this environment.", { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
    const hostRedirect = publicHostRedirect(request, env);
    if (hostRedirect) {
      // One permanent hop twin -> canonical host for a static public page,
      // never for /api, sign-in, billing or checkout (publicHostRedirect
      // refuses them) and never in the preview.
      return new Response(null, { status: 301, headers: {
        Location: hostRedirect,
        "Cache-Control": "public, max-age=3600",
        "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
        "X-Content-Type-Options": "nosniff",
      } });
    }
    let response = await env.ASSETS.fetch(request);
    let aliasPath = null;
    // A legacy indexed URL the export did not prerender (a deep variant under
    // the old clause-library slug) serves the prerendered canonical page at
    // the old address instead of the 404 shell — content, never a redirect.
    if (response.status === 404) {
      const alias = legacyAliasAssetPath(pathname);
      if (alias) {
        response = await env.ASSETS.fetch(new URL(alias, request.url).href);
        aliasPath = alias;
      }
    }
    // Restores a cached hashed stylesheet on a production 404 (awaited, so a
    // restore and not the miss is what the headers below are applied to).
    response = await retainedStyle(request, response, env, ctx);
    const headers = new Headers(response.headers);
    const cacheControl = cacheControlFor(new URL(request.url).pathname, response.status);
    if (cacheControl) headers.set("Cache-Control", cacheControl);
    // The assets layer answers a miss (404) with no Content-Type header at
    // all. Paired with the nosniff header this worker always sets, firefox
    // reports any such script/style miss as `blocked due to MIME type ("")
    // mismatch` — which reads like a serving bug and buried a propagation
    // 404 behind a MIME mystery (run_2873ca24-9c0-infra, 2026-08-12). A body
    // without a declared type is served as plain text, so the block message
    // names an honest type and the 404 stays diagnosable as a 404.
    if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain; charset=utf-8");
    headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}; form-action 'self' https://accounts.google.com https://connect.stripe.com`);
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    headers.set("X-Content-Type-Options", "nosniff");
    if (!preview) headers.set("X-Frame-Options", "DENY");
    else headers.delete("X-Frame-Options");
    headers.set("Referrer-Policy", referrerPolicyFor(request.url));
    headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
    if (env.CF_VERSION_METADATA?.id) headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
    const enforceScriptSrc = String(env.CSP_SCRIPT_SRC ?? "").toLowerCase() === "enforce";
    if (enforceScriptSrc && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      // Unknown paths serve the exported 404 page, so its hashes are the
      // right ones for every 404 response regardless of the requested path.
      // An alias-served page is the canonical route's HTML, so its script
      // hashes are the canonical route's, keyed by the alias target.
      const routeKey = response.status === 404 ? "/404" : cspRouteKey(aliasPath ?? new URL(request.url).pathname);
      const hashes = manifest?.routes?.[routeKey];
      if (Array.isArray(hashes)) {
        const hosts = Array.isArray(manifest.hosts) ? manifest.hosts : [];
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval' blob:", ...hosts, ...hashes.map((hash) => `'${hash}'`)].join(" ");
        headers.set("Content-Security-Policy", `${headers.get("Content-Security-Policy")}; ${scriptSrc}; worker-src 'self' blob:`);
      } else if (manifest) {
        console.warn(`csp-route-unmapped:${routeKey} — withholding script-src (fail-open)`);
      }
    }
    const status = permanentRedirectStatus(response.status);
    return new Response(response.body, { status, statusText: status === response.status ? response.statusText : "Permanent Redirect", headers });
  },
};
