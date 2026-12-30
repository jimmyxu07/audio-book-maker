import { Closing, Faq, HeroTool, Points, Section } from "@/components/Layout";
import type { PageContent, Route, SiteConfig } from "@/lib/content";
import { renderInline } from "@/lib/render-copy";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { PassageTool } from "./PassageTool";

export function HomePage({ content, config }: { route: Route; content: PageContent; config: SiteConfig }) {
  const strings = uiStringsFor(config.language);
  const sections = content.sections ?? [];
  return (
    <>
      <a className="ss-skip" href="#main">Skip to content</a>
      <SiteHeader config={config} />
      <main id="main">
        <HeroTool id="read" title={content.h1}>
          <PassageTool ui={strings} />
        </HeroTool>
        {content.heroText ? (
          <Section id="answer">
            <p>{renderInline(content.heroText)}</p>
          </Section>
        ) : null}
        {sections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title}>
            {section.body ? <p>{renderInline(section.body)}</p> : null}
            {section.steps?.length ? (
              <Points
                ordered
                items={section.steps.map((step) => ({
                  title: step.title,
                  text: step.body ? renderInline(step.body) : undefined,
                }))}
              />
            ) : null}
            {section.items?.length ? (
              <Points
                items={section.items.map((item) => ({
                  title: item.title,
                  text: item.body ? renderInline(item.body) : undefined,
                }))}
              />
            ) : null}
          </Section>
        ))}
        {content.faq?.length ? (
          <Section id="faq" title="Questions">
            <Faq
              items={content.faq.map((item) => ({
                question: item.question,
                answer: renderInline(item.answer),
              }))}
            />
          </Section>
        ) : null}
        <Closing
          title="Read a passage"
          action={<a href="#read">Read this passage</a>}
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
