import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { findComponent, library } from "@/components/library";
import { quietLink } from "@/components/shell/styles";

export const dynamicParams = false;

export const generateStaticParams = () => library.map(({ item }) => ({ name: item.name }));

export async function generateMetadata({ params }: PageProps<"/components/[name]">): Promise<Metadata> {
  const item = findComponent((await params).name)?.item;
  return { title: item?.title, description: item?.description, robots: { index: false } };
}

export default async function ComponentPage({ params }: PageProps<"/components/[name]">) {
  const entry = findComponent((await params).name);
  if (!entry) notFound();

  const { item, Demo } = entry;
  const files = ["velox-tokens.json", `${item.name}.json`];

  return (
    <main
      id="content"
      className="mx-auto w-full max-w-[calc(var(--base-content-width)+var(--gutter)*2)] flex-1 px-gutter py-section"
    >
      <Link href="/components" className={`${quietLink} -mx-2 px-2 py-1 text-small`}>
        Components
      </Link>
      <h1 className="mt-6 text-title text-balance">{item.title}</h1>
      <p className="mt-3 max-w-[48ch] text-lead text-pretty text-ink-muted">{item.description}</p>

      <div className="mt-head flex justify-center rounded-object border border-edge-subtle bg-well px-4 py-8 dark:bg-ground md:px-12 md:py-16">
        <Demo />
      </div>

      <h2 className="mt-head text-label text-ink-muted">Registry files</h2>
      <ul className="mt-2">
        {files.map((file) => (
          <li key={file} className="flex h-hit items-center">
            <a href={`/r/${file}`} className={`${quietLink} -mx-2 px-2 py-1 text-small`}>
              {file}
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
