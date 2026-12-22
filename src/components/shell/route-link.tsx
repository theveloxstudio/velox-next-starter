"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import type { Entry } from "@/lib/routes";

type RouteLinkProps = { entry: Entry; className: string };

export function RouteLink({ entry, className }: Readonly<RouteLinkProps>) {
  const pathname = usePathname();

  // A planned page has nowhere to go yet, so it stays a plain fragment link.
  if (entry.status === "planned") {
    return (
      <a href={entry.href} className={className}>
        {entry.label}
      </a>
    );
  }

  return (
    <Link href={entry.href} className={className} aria-current={pathname === entry.href ? "page" : undefined}>
      {entry.label}
    </Link>
  );
}
