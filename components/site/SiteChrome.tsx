"use client";

import { usePathname } from "next/navigation";
import { Footer, Header, type HeaderGroup } from "@/components/Layout";
import { NavLink } from "@/components/NavLink";
import type { SiteConfig } from "@/lib/site-config";

/**
 * The site's header: brand, the nav row with aria-current on the current path, the Guides menu.
 * Free-first launch: no sign-in or checkout control here; usePathname drives aria-current itself,
 * so no page has to pass currentPath (an optional currentPath prop is accepted for overrides).
 */
export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const pathname = usePathname();
  const current = currentPath ?? pathname;

  const brand = (
    <NavLink href="/">
      <span style={{ display: "inline-flex", alignItems: "center", flexWrap: "wrap", whiteSpace: "normal", minWidth: 0, gap: 10, fontWeight: 700, fontSize: "1.05rem", fontFamily: "'Source Serif 4', Georgia, serif" }}>
        {config.brandLogo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={config.brandLogo} alt="" width={28} height={28} />
        ) : null}
        {config.brandName}
      </span>
    </NavLink>
  );

  const topLinks = (config.nav ?? []).map((item) => (
    <NavLink key={item.href} href={item.href} currentPath={current}>{item.label}</NavLink>
  ));
  const groupLinks = (config.navGroups ?? []).flatMap((group) =>
    group.items.map((item) => <NavLink key={item.href} href={item.href} currentPath={current}>{item.label}</NavLink>)
  );

  return (
    <Header
      brand={brand}
      links={topLinks}
      group={groupLinks.length ? { label: "Guides", links: groupLinks } : undefined}
    />
  );
}

/** The site's footer: every inner page in columns, then the small print. */
export function SiteFooter({ config }: { config: SiteConfig }) {
  const columns = (config.footerGroups ?? []).map((group) => (
    <nav key={group.title} aria-label={group.title}>
      <strong>{group.title}</strong>
      {group.links.map((link) => (
        <NavLink key={link.href} href={link.href}>{link.label}</NavLink>
      ))}
    </nav>
  ));

  return (
    <Footer smallprint={<>{config.footerNote}<br />© {new Date().getFullYear()} iish.homes</>}>
      {columns}
    </Footer>
  );
}

export type { HeaderGroup };
