"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Brand, Footer, Header } from "@/components/Layout";
import { AccountArea } from "@/components/AccountArea";
import type { SiteConfig } from "@/lib/site-config";

function pathOf(href: string): string {
  if (href.startsWith("http")) return href;
  return href.endsWith("/") || href === "/" ? href : `${href}/`;
}

export function SiteHeader({
  config,
  currentPath,
}: {
  config: SiteConfig;
  currentPath?: string;
}) {
  const pathname = usePathname() || "/";
  const here = currentPath || pathname;
  const [open, setOpen] = useState(false);
  const links = config.nav ?? [];

  const nav = links.map((link) => {
    const href = pathOf(link.href);
    const current = here === href || (href !== "/" && here.startsWith(href));
    return (
      <a key={href} href={href} aria-current={current ? "page" : undefined}>
        {link.label}
      </a>
    );
  });

  return (
    <>
      <a className="ss-skip" href="#main">
        Skip to content
      </a>
      <Header
        brand={<Brand name={config.brandName} logo={config.brandLogo ?? undefined} />}
        links={nav}
        actions={
          <>
            <AccountArea />
            <button
              type="button"
              className="ss-menu"
              aria-expanded={open}
              aria-controls="site-drawer"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? "Close" : "Menu"}
            </button>
          </>
        }
      />
      {open ? (
        <div id="site-drawer" className="ss-drawer">
          {links.map((link) => (
            <a key={link.href} href={pathOf(link.href)} onClick={() => setOpen(false)}>
              {link.label}
            </a>
          ))}
          <AccountArea layout="list" />
        </div>
      ) : null}
    </>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const groups = config.footerGroups ?? [];
  return (
    <Footer
      smallprint={
        <>
          <span>{config.footerNote}</span>
          {config.publicSalesAllowed === false ? (
            <a href="https://shipsite.ai">Made with ShipSite</a>
          ) : null}
        </>
      }
    >
      <div className="ss-footer-groups">
        {groups.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <p>{group.title}</p>
            <ul>
              {group.links.map((link) => (
                <li key={link.href}>
                  <a href={pathOf(link.href)}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </Footer>
  );
}
