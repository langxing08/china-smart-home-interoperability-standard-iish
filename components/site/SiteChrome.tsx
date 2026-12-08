"use client";

// The site's shared chrome: header with the brand mark, one grouped nav row
// (a menu drawer on a phone) and the footer's link groups. Every page renders
// SiteHeader and SiteFooter; the skip link is the first element of the header.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";

function Brand({ config }: { config: SiteConfig }) {
  return (
    <Link href="/" className="brand" aria-label={config.title}>
      {config.brandLogo ? (
        <img src={config.brandLogo} alt="" width={28} height={28} />
      ) : null}
      <span>IISH Standard</span>
    </Link>
  );
}

export function SiteHeader({
  config,
}: {
  config: SiteConfig;
  currentPath?: string;
}) {
  const t = uiStringsFor(config.language ?? "en");
  const [open, setOpen] = useState(false);
  const nav = config.nav ?? [];
  const pathname = usePathname() ?? "/";
  const currentPath = pathname.length > 1 && pathname.endsWith("/")
    ? pathname.slice(0, -1)
    : pathname;

  return (
    <header className="site-header">
      <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      <a className="skip-link" href="#main">
        {t.skipToContent}
      </a>
      <div className="container header-row">
        <Brand config={config} />
        <nav className="main-nav" aria-label="Main">
          {nav.map((item: { label: string; href: string }) => {
            const active =
              currentPath === item.href ||
              (item.href !== "/" && currentPath.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="header-end">
          <Link href="/clauses/" className="nav-cta">
            Look up a clause
          </Link>
          <button
            type="button"
            className="menu-button"
            aria-expanded={open}
            aria-controls="phone-nav"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? t.closeMenu : t.openMenu}
          </button>
        </div>
      </div>
      {open ? (
        <nav id="phone-nav" className="phone-nav" aria-label="Menu">
          {nav.map((item: { label: string; href: string }) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <Link href="/clauses/" onClick={() => setOpen(false)}>
            Look up a clause
          </Link>
        </nav>
      ) : null}
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const groups = config.footerGroups ?? [];
  return (
    <footer className="site-footer">
      <div className="container footer-cols">
        {groups.map((group) => (
          <div key={group.title} className="footer-col">
            <h2>{group.title}</h2>
            <ul>
              {group.links.map((link: { label: string; href: string }) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="container footer-note">
        <p>{config.footerNote ?? "Independent interpretation. Not legal advice."}</p>
      </div>
    </footer>
  );
}
