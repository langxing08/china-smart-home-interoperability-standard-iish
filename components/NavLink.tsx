"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** The chrome's one link: carries aria-current="page" on the page it opens. */
export function NavLink({
  href,
  children,
  currentPath,
}: {
  href: string;
  children: ReactNode;
  /** Optional override of usePathname(); the chrome passes it, pages need not. */
  currentPath?: string;
}) {
  const pathname = usePathname();
  const current = (currentPath ?? pathname) === href || (href !== "/" && (currentPath ?? pathname)!.startsWith(href));
  return (
    <Link href={href} aria-current={current ? "page" : undefined}>
      {children}
    </Link>
  );
}
