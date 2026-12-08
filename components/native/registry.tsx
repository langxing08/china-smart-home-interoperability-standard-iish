import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import ClausesPage from "./ClausesPage";
import ContactPage from "./ContactPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import RefundPolicyPage from "./RefundPolicyPage";
import StandardsPage from "./StandardsPage";
import { StandardsInterconnectionAndIntercommunicationOfSmartHomePart1RequirementsForLanAccessPage } from "./StandardPartPages";
import { StandardsInterconnectionAndIntercommunicationOfSmartHomePart4ThingModelPage } from "./StandardPartPages";
import { StandardsInterconnectionAndIntercommunicationOfSmartHomePart5SecuritySpecificationsPage } from "./StandardPartPages";
import { StandardsSeriesOfMandatoryNationalStandardsForSmartHomeInterconnectionAndInteroperabilityPage } from "./StandardPartPages";
import { StandardsSmartHomeInterconnectionStandardPage } from "./StandardPartPages";
import { StandardsUnifiedSmartHomeInterconnectionSeriesStandardsOneconnectPage } from "./StandardPartPages";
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
  "/clauses/": ClausesPage,
  "/contact/": ContactPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund-policy/": RefundPolicyPage,
  "/standards/": StandardsPage,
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

