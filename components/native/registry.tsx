import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import AboutPage from "./AboutPage";
import ClausesPage from "./ClausesPage";
import ContactPage from "./ContactPage";
import CookiesPage from "./CookiesPage";
import MethodologyPage from "./MethodologyPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RefundPolicyPage from "./RefundPolicyPage";
import RefundPage from "./RefundPage";
import StandardsPage from "./StandardsPage";
import StandardsFiveMandatoryDraftsPage from "./StandardsFiveMandatoryDraftsPage";
import StandardsGbT46456VsMatterPage from "./StandardsGbT46456VsMatterPage";
import StandardsGbT46456Page from "./StandardsGbT46456Page";
import StandardsInterconnectionAndIntercommunicationOfSmartHomePart1RequirementsForLanAccessPage from "./StandardsInterconnectionAndIntercommunicationOfSmartHomePart1RequirementsForLanAccessPage";
import StandardsInterconnectionAndIntercommunicationOfSmartHomePart4ThingModelPage from "./StandardsInterconnectionAndIntercommunicationOfSmartHomePart4ThingModelPage";
import StandardsInterconnectionAndIntercommunicationOfSmartHomePart5SecuritySpecificationsPage from "./StandardsInterconnectionAndIntercommunicationOfSmartHomePart5SecuritySpecificationsPage";
import StandardsSeriesOfMandatoryNationalStandardsForSmartHomeInterconnectionAndInteroperabilityPage from "./StandardsSeriesOfMandatoryNationalStandardsForSmartHomeInterconnectionAndInteroperabilityPage";
import StandardsSmartHomeInterconnectionStandardPage from "./StandardsSmartHomeInterconnectionStandardPage";
import StandardsUnifiedSmartHomeInterconnectionSeriesStandardsOneconnectPage from "./StandardsUnifiedSmartHomeInterconnectionSeriesStandardsOneconnectPage";
import TermsPage from "./TermsPage";
import TimelinePage from "./TimelinePage";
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
  "/about/": AboutPage,
  "/clauses/": ClausesPage,
  "/contact/": ContactPage,
  "/cookies/": CookiesPage,
  "/methodology/": MethodologyPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund-policy/": RefundPolicyPage,
  "/refund/": RefundPage,
  "/standards/": StandardsPage,
  "/standards/five-mandatory-drafts/": StandardsFiveMandatoryDraftsPage,
  "/standards/gb-t-46456-vs-matter/": StandardsGbT46456VsMatterPage,
  "/standards/gb-t-46456/": StandardsGbT46456Page,
  "/standards/interconnection-and-intercommunication-of-smart-home-part-1-requirements-for-lan-access/": StandardsInterconnectionAndIntercommunicationOfSmartHomePart1RequirementsForLanAccessPage,
  "/standards/interconnection-and-intercommunication-of-smart-home-part-4-thing-model/": StandardsInterconnectionAndIntercommunicationOfSmartHomePart4ThingModelPage,
  "/standards/interconnection-and-intercommunication-of-smart-home-part-5-security-specifications/": StandardsInterconnectionAndIntercommunicationOfSmartHomePart5SecuritySpecificationsPage,
  "/standards/series-of-mandatory-national-standards-for-smart-home-interconnection-and-interoperability/": StandardsSeriesOfMandatoryNationalStandardsForSmartHomeInterconnectionAndInteroperabilityPage,
  "/standards/smart-home-interconnection-standard/": StandardsSmartHomeInterconnectionStandardPage,
  "/standards/unified-smart-home-interconnection-series-standards-oneconnect/": StandardsUnifiedSmartHomeInterconnectionSeriesStandardsOneconnectPage,
  "/terms/": TermsPage,
  "/timeline/": TimelinePage,
  "/vs-matter/": VsMatterPage,
};

