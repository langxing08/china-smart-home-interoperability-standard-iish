import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import SharedContentPage from "./SharedContentPage";
import ClausesPage from "./ClausesPage";
import ContactPage from "./ContactPage";
import PricingPage from "./PricingPage";
import VsMatterPage from "./VsMatterPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/certification/": SharedContentPage,
  "/checkout/": SharedContentPage,
  "/clauses/": ClausesPage,
  "/contact/": ContactPage,
  "/cookies/": SharedContentPage,
  "/pricing/": PricingPage,
  "/privacy/": SharedContentPage,
  "/refund-policy/": SharedContentPage,
  "/refund/": SharedContentPage,
  "/standards/": SharedContentPage,
  "/standards/interconnection-and-intercommunication-of-smart-home-part-1-requirements-for-lan-access/": SharedContentPage,
  "/standards/interconnection-and-intercommunication-of-smart-home-part-2-test-methods/": SharedContentPage,
  "/standards/interconnection-and-intercommunication-of-smart-home-part-4-thing-model/": SharedContentPage,
  "/standards/interconnection-and-intercommunication-of-smart-home-part-5-security-specifications/": SharedContentPage,
  "/standards/gb-t-38052/": SharedContentPage,
  "/standards/series-of-mandatory-national-standards-for-smart-home-interconnection-and-interoperability/": SharedContentPage,
  "/standards/smart-home-interconnection-standard/": SharedContentPage,
  "/standards/unified-smart-home-interconnection-series-standards-oneconnect/": SharedContentPage,
  "/terms/": SharedContentPage,
  "/timeline/": SharedContentPage,
  "/vs-matter/": VsMatterPage,
};

