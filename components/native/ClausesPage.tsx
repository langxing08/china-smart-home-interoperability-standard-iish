// The clause library page: the lookup tool first (this is the page's job),
// then the approved sections that explain how to read an entry, then the FAQ
// and a close back to the tool.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq, RichText } from "@/components/site/Sections";
import ClauseLookup from "@/components/native/ClauseLookup";
import type { NativeRouteProps } from "@/components/native/registry";

export default function ClausesPage({ route, content, config }: NativeRouteProps) {
  const currentPath = route.path;
  return (
    <>
      <SiteHeader config={config} currentPath={currentPath} />
      <main id="main">
        <article>
        <section className="page-head">
          <div className="container narrow">
            <h1>{content.h1}</h1>
            <RichText text={content.heroText} />
          </div>
        </section>
        <section className="tool-band" id="lookup">
          <div className="container narrow">
            <ClauseLookup id="clause-lookup" language={config.language ?? "en"} />
          </div>
        </section>
        <PageSections sections={content.sections ?? []} />
        <PageFaq faq={content.faq ?? []} />
        <section className="closing">
          <div className="container narrow">
            <h2>Open the library and look one up</h2>
            <p>
              Type a clause number like 7.2, or a topic like binding or thing
              model, and read the original Chinese beside the English
              interpretation.
            </p>
            <a className="button-primary" href="#clause-lookup">
              Look up a clause
            </a>
          </div>
        </section>
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
