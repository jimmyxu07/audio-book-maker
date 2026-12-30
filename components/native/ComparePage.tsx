import { Section } from "@/components/Layout";
import type { PageContent, Route, SiteConfig } from "@/lib/content";
import { renderInline } from "@/lib/render-copy";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";

export function ComparePage({ route, content, config }: { route: Route; content: PageContent; config: SiteConfig }) {
  return (
    <>
      <a className="ss-skip" href="#main">Skip to content</a>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="page">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="am-lede">{renderInline(content.heroText)}</p> : null}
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
            {section.table ? (
              <div className="ss-scroll">
                <table>
                  {section.table.caption ? <caption>{section.table.caption}</caption> : null}
                  <thead>
                    <tr>{section.table.columns.map((column) => <th key={column}>{column}</th>)}</tr>
                  </thead>
                  <tbody>
                    {section.table.rows.map((row) => (
                      <tr key={row.cells.join("|")}>
                        {row.cells.map((cell, index) => <td key={index}>{renderInline(cell)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </Section>
        ))}
        <Section id="try">
          <p><a className="ss-primary am-inline" href="/">Read a passage</a></p>
        </Section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
