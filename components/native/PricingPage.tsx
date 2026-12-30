import { Section } from "@/components/Layout";
import type { PageContent, Route, SiteConfig } from "@/lib/content";
import { renderInline } from "@/lib/render-copy";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";

export function PricingPage({ route, content, config }: { route: Route; content: PageContent; config: SiteConfig }) {
  return (
    <>
      <a className="ss-skip" href="#main">Skip to content</a>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="page">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="am-lede">{renderInline(content.heroText)}</p> : null}
          <p className="am-note">Paid plans are not open yet. Preview stays free in the browser.</p>
        </Section>
        {(content.sections ?? []).map((section) => (
          <Section key={section.id} id={section.id}>
            <h2>{section.title}</h2>
            {section.body ? <p>{renderInline(section.body)}</p> : null}
            {section.table ? (
              <div className="ss-scroll">
                <table>
                  <caption>{section.table.caption}</caption>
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
                {section.table.lastCheckedAt ? <p><time dateTime={section.table.lastCheckedAt}>Checked {section.table.lastCheckedAt}</time></p> : null}
              </div>
            ) : null}
            {section.items?.length ? (
              <ul className="am-points">
                {section.items.map((item) => (
                  <li key={item.title}><strong>{item.title}.</strong> {renderInline(item.body)}</li>
                ))}
              </ul>
            ) : null}
          </Section>
        ))}
        <Section id="listen">
          <p><a className="ss-primary am-inline" href="/">Read a passage</a></p>
        </Section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
