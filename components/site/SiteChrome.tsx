"use client";

// The site's shared chrome: header and footer. Every page renders both; the
// platform adds nothing of its own, so the skip link lives here too.
import { useState } from "react";
import { usePathname } from "next/navigation";
import type { SiteConfig } from "@/lib/site-config";

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const [open, setOpen] = useState(false);
  const fromRouter = usePathname() ?? "";
  const pathname = currentPath ?? fromRouter;
  const isActive = (href: string) =>
    pathname === href || pathname === href.replace(/\/$/, "") ||
    (href !== "/" && pathname.startsWith(href));
  return (
    <header className="site-header">
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="container site-header-inner">
        <a className="brand" href="/" aria-label="iish.homes home">
          {config.brandLogo ? (
            <img src={typeof config.brandLogo === "string" ? config.brandLogo : (config.brandLogo as { src?: string }).src ?? ""} alt="" width={28} height={28} />
          ) : null}
          <span className="brand-name">iish.homes</span>
        </a>
        <nav className="site-nav" aria-label="Main" data-open={open || undefined}>
          <ul>
            {(config.nav ?? []).map((item) => (
              <li key={item.href}>
                <a href={item.href} aria-current={isActive(item.href) ? "page" : undefined}>{item.label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="site-header-end">
          <a className="btn-primary header-cta" href="/pricing/">Plans &amp; pricing</a>
          <button
            type="button"
            className="menu-btn"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
      {open ? (
        <div className="site-menu" id="site-menu">
          <ul>
            <li><a href="/" onClick={() => setOpen(false)}>Home</a></li>
            {(config.nav ?? []).map((item) => (
              <li key={item.href}><a href={item.href} onClick={() => setOpen(false)}>{item.label}</a></li>
            ))}
            <li><a href="/pricing/" onClick={() => setOpen(false)}>Plans &amp; pricing</a></li>
            <li><a href="/about/" onClick={() => setOpen(false)}>About</a></li>
            <li><a href="/contact/" onClick={() => setOpen(false)}>Contact</a></li>
          </ul>
        </div>
      ) : null}
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const groups = config.footerGroups ?? [];
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-groups">
          {groups.map((group) => (
            <div className="footer-group" key={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}><a href={link.href}>{link.label}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="footer-note">{config.footerNote ?? ""}</p>
        <p className="footer-smallprint">© {new Date().getFullYear()} iish.homes · An independent, unofficial English reference to China&apos;s smart home interconnection standards. Not affiliated with any standards body or vendor.</p>
      </div>
    </footer>
  );
}
