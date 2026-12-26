import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteConfig, resolveRoute, resolveLegacyAlias, LEGACY_PATH_ALIASES, normalizeRoutePath, localePublicPath, isPreviewDeployment } from "@/lib/site-config";
import { loadPageContent } from "@/lib/content-loader";
import { PageRenderer } from "@/components/PageRenderer";

type Params = { path: string[] };

// A legacy indexed URL renders the canonical route it was replaced by:
// resolveRoute first, then the LEGACY_PATH_ALIASES fallback in site-config.
function resolveWithLegacyAlias(publicPath: string) {
  const direct = resolveRoute(publicPath);
  if (direct) return direct;
  const alias = resolveLegacyAlias(publicPath);
  return alias ? resolveRoute(alias) : null;
}

export async function generateStaticParams() {
  // Primary inner pages plus every locale page. The locale homepage is an
  // inner path here ("/es/" -> ["es"]), so it is never filtered out.
  const primary = siteConfig.routes
    .filter((r) => normalizeRoutePath(r.path) !== "/")
    .map((r) => ({ path: r.path.split("/").filter(Boolean) }));
  const locales = (siteConfig.locales ?? []).flatMap((locale) =>
    locale.routes.map((r) => ({ path: localePublicPath(locale.code, r.path).split("/").filter(Boolean) })));
  // Legacy indexed URLs (/standards（命令库条目） and the old clause-library
  // slugs) prerender their target route's page so the old URL answers 200
  // with the real content instead of the 404 shell.
  const aliases = Object.keys(LEGACY_PATH_ALIASES).map((slug) => ({
    path: slug.split("/").filter(Boolean),
  }));
  return [...primary, ...locales, ...aliases];
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { path } = await params;
  const publicPath = "/" + (path?.join("/") ?? "");
  const resolved = resolveWithLegacyAlias(publicPath);
  const route = resolved?.route;
  const content = route ? await loadPageContent(route.contentKey, route) : null;
  // QA contract sensitive_route_must_noindex: a page under a sensitive
  // prefix (/account) never indexes, even when its route says index — the
  // same rule PageRenderer applies when it emits its robots meta, so the
  // two tags agree.
  const sensitiveNoindex = /^\/account\b/.test(publicPath);
  return {
    // The same chain PageRenderer uses for pageTitle/pageDescription.
    title: content?.title || route?.title || content?.h1 || siteConfig.title,
    description: (content?.description || route?.description || content?.heroText || content?.h1 || siteConfig.description || "").slice(0, 300),
    // Next injects this as the first <meta name="robots">. PageRenderer also
    // emits one. They must agree: a preview that leads with index,follow fails
    // tech-seo (QA reads the first tag) and can leak a preview into the index.
    robots: isPreviewDeployment()
      ? { index: false, follow: false }
      : sensitiveNoindex || !route?.index
      ? { index: false, follow: true }
      : { index: true, follow: true },
  };
}

export default async function CatchAllPage({ params }: { params: Promise<Params> }) {
  const { path } = await params;
  const resolved = resolveWithLegacyAlias("/" + (path?.join("/") ?? ""));
  if (!resolved) return notFound();
  const content = await loadPageContent(resolved.route.contentKey, resolved.route);
  return <PageRenderer route={resolved.route} content={content} config={siteConfig} locale={resolved.locale ?? undefined} />;
}
