import { site } from "@/lib/site";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col justify-center px-6 py-24 sm:px-10">
      <h1 className="max-w-[12ch] text-5xl leading-[1.04] font-semibold tracking-[-0.04em] text-balance sm:text-7xl">
        {site.name}
      </h1>
      <p className="mt-6 max-w-[34ch] text-lg leading-7 text-pretty text-ink-muted sm:text-xl sm:leading-8">
        {site.description}
      </p>
    </main>
  );
}
