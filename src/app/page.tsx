import { site } from "@/lib/site";

export default function HomePage() {
  // Keeps the last two words together, so no word sits alone on a line.
  const headline = site.name.replace(/ (?=\S+$)/, "\u00a0");

  return (
    <main
      id="content"
      className="mx-auto flex w-full max-w-[calc(var(--base-content-width)+var(--gutter)*2)] flex-1 flex-col justify-center px-gutter py-section"
    >
      <h1 className="max-w-[12ch] text-display text-balance">{headline}</h1>
      <p className="mt-6 max-w-[34ch] text-lead text-pretty text-ink-muted">{site.description}</p>
    </main>
  );
}
