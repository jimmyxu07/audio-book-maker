import { Section } from "@/components/Layout";
import type { PageContent, Route, SiteConfig } from "@/lib/content";
import { renderInline } from "@/lib/render-copy";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { ContactForm } from "./ContactForm";

export function ContactPage({ route, content, config }: { route: Route; content: PageContent; config: SiteConfig }) {
  return (
    <>
      <a className="ss-skip" href="#main">Skip to content</a>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="page">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="am-lede">{renderInline(content.heroText)}</p> : null}
          <ContactForm />
        </Section>
        {(content.sections ?? []).map((section) => (
          <Section key={section.id} id={section.id}>
            <h2>{section.title}</h2>
            {section.body ? <p>{renderInline(section.body)}</p> : null}
            {section.items?.length ? (
              <ul className="am-points">
                {section.items.map((item) => (
                  <li key={item.title}><strong>{item.title}.</strong> {renderInline(item.body)}</li>
                ))}
              </ul>
            ) : null}
          </Section>
        ))}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
