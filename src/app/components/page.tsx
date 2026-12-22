import type { Metadata } from "next";
import Link from "next/link";

import { library } from "@/components/library";

export const metadata: Metadata = { title: "Components", robots: { index: false } };

export default function ComponentsPage() {
  return (
    <main
      id="content"
      className="mx-auto w-full max-w-[calc(var(--base-content-width)+var(--gutter)*2)] flex-1 px-gutter py-section"
    >
      <h1 className="text-title">Components</h1>
      {library.length === 0 ? (
        <p className="mt-3 text-lead text-ink-muted">No components yet.</p>
      ) : (
        <ul className="mt-head max-w-[40rem] rounded-object border border-edge bg-object p-2 shadow-control">
          {library.map(({ item }) => (
            <li key={item.name}>
              <Link
                href={`/components/${item.name}`}
                className="flex min-h-16 flex-col justify-center rounded-inner px-4 py-3 transition-colors hover:bg-hover active:bg-pressed"
              >
                <span className="text-body font-medium text-ink">{item.title}</span>
                <span className="text-small text-ink-muted text-pretty">{item.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
