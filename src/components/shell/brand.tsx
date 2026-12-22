import Link from "next/link";

import { routes } from "@/lib/routes";
import { site } from "@/lib/site";

export function Brand() {
  return (
    <Link
      href={routes.home.href}
      aria-label={`${site.shortName} home`}
      className="hit-area inline-flex min-w-0 items-center gap-2 rounded-control text-body font-semibold tracking-tight text-ink transition-colors hover:text-ink-muted active:text-ink-subtle"
    >
      {/* Replace with the product mark. It takes its color from the text. */}
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0 fill-current">
        <path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 6 5 9 5-9h-3l-2 4-2-4H7Z" />
      </svg>
      <span className="truncate">{site.shortName}</span>
    </Link>
  );
}
