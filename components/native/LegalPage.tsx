import { Section } from "@/components/Layout";
import type { PageContent, Route, SiteConfig } from "@/lib/content";
import { renderInline } from "@/lib/render-copy";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";

export function LegalPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const sections = content.sections ?? [];
  return (
    <>
      <a className="ss-skip" href="#main">Skip to content</a>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="page">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="am-lede">{renderInline(content.heroText)}</p> : null}
        </Section>
        {sections.map((section) => (
          <Section key={section.id} id={section.id}>
            <h2>{section.title}</h2>
            {section.body ? section.body.split(/\n\n+/).map((paragraph) => <p key={paragraph.slice(0, 48)}>{renderInline(paragraph)}</p>) : null}
            {section.items?.length ? (
              <ul className="am-points">
                {section.items.map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}.</strong> {renderInline(item.body)}
                  </li>
                ))}
              </ul>
            ) : null}
          </Section>
        ))}
        {content.faq?.length ? (
          <Section id="faq">
            <h2>Questions</h2>
            <dl className="am-faq">
              {content.faq.map((item) => (
                <div key={item.question}>
                  <dt>{item.question}</dt>
                  <dd>{renderInline(item.answer)}</dd>
                </div>
              ))}
            </dl>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
