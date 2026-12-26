import { Fragment } from "react";

import { Section } from "@/components/Layout";
import { InlineText } from "@/components/InlineText";
import { leadParts } from "@/components/native/SectionLead";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";

import AccountPanels from "./AccountPanels";

import type { NativeRouteProps } from "./registry";

/** The account page: the header's account state, the plan/subscription card and
 *  the Restore-purchase order lookup (AccountPanels), then the approved copy's
 *  sections and FAQ. Degrades gracefully: signed-out visitors get the order
 *  lookup by email instead of a dead page. */
export default function AccountPage({ route, content, config }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={config} />
      <main id="main" data-route={route.path}>
        <Section id="top" level={1}>
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="lead"><InlineText text={content.heroText} /></p> : null}
          {content.ctas?.length ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {content.ctas.map((cta) => (
                <a key={cta.href} className={cta.primary ? "btn" : "btn btn--ghost"} href={cta.href}>{cta.label}</a>
              ))}
            </div>
          ) : null}
        </Section>
        <AccountPanels />
        {content.sections.map((section) => (
          <Fragment key={section.id}>
            <Section id={section.id} title={section.title} lead={section.body ? leadParts(section.body) : undefined} />
          </Fragment>
        ))}
        {content.faq?.length ? (
          <Section id="faq" title={content.faqTitle ?? "Frequently asked questions"}>
            <div className="faq">
              {content.faq.map((qa) => (
                <details key={qa.question}>
                  <summary>{qa.question}</summary>
                  <div><InlineText text={qa.answer} /></div>
                </details>
              ))}
            </div>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
