"use client";

import { useRef, type MouseEvent } from "react";

import { headerActions, headerLinks } from "@/lib/routes";

import { RouteLink } from "./route-link";
import { primaryButton, secondaryButton } from "./styles";

const MENU_ID = "site-menu";

// The native popover supplies Escape, outside click, focus order and the
// expanded state. A closed panel is not rendered.
export function MobileMenu() {
  const panel = useRef<HTMLDivElement>(null);

  // Client navigation keeps the layout mounted, so a chosen link closes the panel.
  const closeOnLink = (event: MouseEvent) => {
    if ((event.target as Element).closest("a")) panel.current?.hidePopover();
  };

  const bar = "absolute left-0 h-0.5 w-full rounded-inner bg-current transition-[top,rotate] ease-standard";

  return (
    <div className="md:hidden">
      <button
        type="button"
        popoverTarget={MENU_ID}
        aria-label="Menu"
        className="group inline-flex size-hit items-center justify-center rounded-control text-ink transition-colors hover:bg-hover active:bg-pressed"
      >
        <span aria-hidden="true" className="relative block h-3 w-4.5">
          <span className={`${bar} top-0 group-[:has(~:popover-open)]:top-1.25 group-[:has(~:popover-open)]:rotate-45`} />
          <span className={`${bar} top-2.5 group-[:has(~:popover-open)]:top-1.25 group-[:has(~:popover-open)]:-rotate-45`} />
        </span>
      </button>

      <div
        ref={panel}
        id={MENU_ID}
        popover="auto"
        onClick={closeOnLink}
        className="fixed inset-x-gutter top-[calc(var(--header-height)+var(--base-space)*2)] bottom-auto m-0 max-h-[calc(100dvh-var(--header-height)-var(--gutter))] w-auto -translate-y-2 overflow-y-auto overscroll-contain rounded-object border border-edge bg-object p-2 text-ink opacity-0 shadow-overlay transition-[opacity,translate,display,overlay] transition-discrete ease-standard backdrop:top-header backdrop:bg-scrim open:translate-y-0 open:opacity-100 starting:open:-translate-y-2 starting:open:opacity-0"
      >
        <nav aria-label="Menu">
          <ul>
            {headerLinks.map((entry) => (
              <li key={entry.label}>
                <RouteLink
                  entry={entry}
                  className="flex h-12 items-center rounded-inner px-3 text-body font-medium text-ink transition-colors hover:bg-hover active:bg-pressed aria-[current=page]:bg-well"
                />
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-2 grid gap-2 border-t border-edge-subtle px-1 pt-3 pb-1">
          <RouteLink entry={headerActions.secondary} className={secondaryButton} />
          <RouteLink entry={headerActions.primary} className={primaryButton} />
        </div>
      </div>
    </div>
  );
}
