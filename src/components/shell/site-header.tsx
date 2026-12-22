import { headerActions, headerLinks } from "@/lib/routes";

import { Brand } from "./brand";
import { MobileMenu } from "./mobile-menu";
import { RouteLink } from "./route-link";
import { primaryButton, quietLink, secondaryButton } from "./styles";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-edge-subtle bg-bar backdrop-blur-bar">
      <a
        href="#content"
        className="fixed top-2.5 left-gutter z-20 inline-flex h-hit -translate-y-[200%] items-center rounded-control bg-action px-4 text-small font-medium text-action-label transition-[translate] focus:translate-y-0"
      >
        Skip to content
      </a>
      {/* Nothing in this row shrinks, so what does not fit fails check:browser instead of being clipped. */}
      <div className="mx-auto flex h-header w-full max-w-[calc(var(--base-content-width)+var(--gutter)*2)] items-center gap-6 px-gutter *:shrink-0 max-md:gap-3">
        <Brand />
        <nav aria-label="Main" className="max-md:hidden">
          <ul className="flex items-center gap-1">
            {headerLinks.map((entry) => (
              <li key={entry.label}>
                <RouteLink entry={entry} className={`${quietLink} h-9 px-3 text-small font-medium max-lg:px-2`} />
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {/* Paired buttons share one width (two equal columns), at most 400px. */}
          <div className="grid max-w-100 auto-cols-fr grid-flow-col gap-2">
            <div className="grid max-md:hidden">
              <RouteLink entry={headerActions.secondary} className={secondaryButton} />
            </div>
            <div className="grid">
              <RouteLink entry={headerActions.primary} className={primaryButton} />
            </div>
          </div>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
