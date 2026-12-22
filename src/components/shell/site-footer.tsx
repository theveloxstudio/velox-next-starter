import { footerGroups } from "@/lib/routes";
import { site } from "@/lib/site";

import { Brand } from "./brand";
import { RouteLink } from "./route-link";
import { quietLink } from "./styles";

export function SiteFooter() {
  return (
    <footer className="border-t border-edge-subtle">
      <div className="mx-auto w-full max-w-[calc(var(--base-content-width)+var(--gutter)*2)] px-gutter pt-section pb-8">
        <div className="grid gap-head lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div>
            <Brand />
            <p className="mt-4 max-w-[32ch] text-small text-pretty text-ink-muted">{site.description}</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
            {footerGroups.map((group) => (
              <div key={group.title}>
                <h2 className="text-label text-ink">{group.title}</h2>
                <ul className="mt-2">
                  {group.links.map((entry) => (
                    <li key={entry.label} className="flex">
                      {/* The negative margin keeps the label aligned with its heading. */}
                      <RouteLink entry={entry} className={`${quietLink} -mx-3 h-hit px-3 text-small`} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <p className="mt-head border-t border-edge-subtle pt-8 text-small text-ink-subtle">
          © {new Date().getFullYear()} {site.name}
        </p>
      </div>
    </footer>
  );
}
