"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Footer, Header, type HeaderGroup } from "@/components/Layout";
import { NavLink } from "@/components/NavLink";
import { AccountArea } from "@/components/AccountArea";
import { FunnelTracker } from "@/components/site/FunnelTracker";
import type { SiteConfig } from "@/lib/site-config";

/** Tier id → the name the pricing page shows (the 2026-12-10 rename: Basic is tier "pro", Pro is tier "team"). */
const PLAN_NAMES: Record<string, string> = { free: "Free", pro: "Basic", "pro-annual": "Basic", team: "Pro", "team-annual": "Pro" };
const planName = (planId: string) => PLAN_NAMES[planId] ?? planId.charAt(0).toUpperCase() + planId.slice(1);

/**
 * The site's header: brand, the nav row with aria-current on the current path, the Guides menu,
 * and the account area at the row's right end (Sign in, or the account menu once signed in).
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

  const isCurrent = (href: string) => {
    const path = current ?? pathname ?? "/";
    return path === href || (href !== "/" && path.startsWith(href));
  };
  const link = (item: { href: string; label: string }) => (
    <Link key={item.href} href={item.href} aria-current={isCurrent(item.href) ? "page" : undefined}>
      {item.label}
    </Link>
  );
  const topLinks = (config.nav ?? []).map(link);
  const groupLinks = (config.navGroups ?? []).flatMap((group) =>
    group.items.map(link)
  );

  return (
    <Header
      brand={brand}
      links={topLinks}
      group={groupLinks.length ? { label: "Guides", links: groupLinks } : undefined}
      actions={<AccountArea planName={planName} />}
      drawer={<AccountArea layout="list" planName={planName} />}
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
      <FunnelTracker />
      {columns}
    </Footer>
  );
}

export type { HeaderGroup };
