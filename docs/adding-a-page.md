# Adding a page

The header and footer already show every link. A link whose page does not exist yet is marked `planned` and points to `#`. Adding a page means creating the file and then updating that one entry.

## 1. Create the page

This example builds `/pricing`. Create `src/app/pricing/page.tsx`:

```tsx
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing",
  description: "What each plan costs and what it includes.",
};

export default function PricingPage() {
  return (
    <main
      id="content"
      className="mx-auto w-full max-w-[calc(var(--base-content-width)+var(--gutter)*2)] flex-1 px-gutter py-section"
    >
      <h1 className="text-title text-balance">Pricing</h1>
      <p className="mt-3 max-w-[48ch] text-lead text-pretty text-ink-muted">
        What each plan costs and what it includes.
      </p>
    </main>
  );
}
```

The header and footer come from `src/app/layout.tsx`. Keep `id="content"`: the skip link goes there. The tab title becomes "Pricing" followed by the product name.

## 2. Link it

In `src/lib/routes.ts`, replace:

```ts
pricing: planned("Pricing"),
```

with:

```ts
pricing: { label: "Pricing", status: "built", href: "/pricing" },
```

The header, phone menu and footer now link to the page and mark it as current. If the path has no page, `npm run check` fails at the type check.

## 3. Check it

```sh
npm run check
npm run check:browser
```

## When you link the last planned page

The `planned` helper in `src/lib/routes.ts` is then unused, and lint fails on it. Delete this line:

```ts
const planned = (label: string): Entry => ({ label, status: "planned", href: "#" });
```

`npm run release-check` passes once no link is planned and no fixture component exists.

## Add, move or remove a link

All of this is in `src/lib/routes.ts`:

- To add one, add an entry to `routes`, then add it to `headerLinks` or to a group in `footerGroups`.
- To move one, move it between those lists.
- To remove one, delete its entry and every place the lists use it.

### How many header links fit

The header shows its links in one row from 768px wide. With the shipped name and buttons, five links the length of the shipped ones fit at 768px. A sixth does not, and long labels, a long name or long button labels leave room for fewer.

Run `npm run check:browser` after any of these changes. It fails with `header fit` when the row no longer fits.

To keep more links, show the phone menu up to 1024px instead. Make these three changes:

| File | Replace | With |
| --- | --- | --- |
| `src/components/shell/site-header.tsx` | `className="max-md:hidden"` on the `nav` | `className="max-lg:hidden"` |
| `src/components/shell/site-header.tsx` | `grid max-md:hidden` | `grid max-lg:hidden` |
| `src/components/shell/mobile-menu.tsx` | `md:hidden` | `lg:hidden` |

### Change the header buttons

`headerActions` holds the two header buttons. To drop the "Sign in" button, delete `secondary` from `headerActions`, delete the `signIn` entry, and remove the two places that render it: its wrapper `div` in `src/components/shell/site-header.tsx` and its `RouteLink` in `src/components/shell/mobile-menu.tsx`. Then remove `secondaryButton` from the `./styles` import in both files, or lint fails.

## Dynamic routes

A page such as `src/app/guides/[slug]/page.tsx` is checked in the browser only when some page links to it.

For layouts, nested routes and dynamic segments, read `node_modules/next/dist/docs/app/getting-started/layouts-and-pages.md`, which is there after `npm ci`.
