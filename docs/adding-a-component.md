# Adding a component

Each component is one folder in `src/components/library`. The folder is the source, the demo page, the documentation and the installable registry item.

| File | Holds |
| --- | --- |
| `<name>.tsx` | the source: exports the function `<Name>` and the type `<Name>Props` |
| `demo.tsx` | the states shown at `/components/<name>` |
| `README.md` | the sections Install, Props, States, Accessibility, Limits and Changelog |
| `registry-item.json` | the [shadcn registry item](https://ui.shadcn.com/docs/registry/registry-item-json), with `meta.version` |

`npm run check` enforces these rules:

- The folder name is kebab-case, and `name` in `registry-item.json` matches it.
- `registry-item.json` has `type`, `title`, `description` and `meta.version` as `x.y.z`.
- `files` lists every source file in the folder, and not the demo, README or JSON.
- Installed files import only React, Next.js, each other and packages listed in `dependencies` with an exact version. Use relative imports, not `@/`.
- Each prop declared in the file has its own row in the README Props table.
- The Changelog names the current version.
- `index.ts` imports the demo and the JSON.

An app that installs the component gets the token file, not `src/app/globals.css`. So do not use the `hit-area` class, and use only the token classes listed in [AGENTS.md](../AGENTS.md). Components copied from other libraries often use classes such as `rounded-md` or `text-sm`, which produce no CSS here.

## Example: `stat-card`

`src/components/library/stat-card/stat-card.tsx`:

```tsx
import type { ComponentPropsWithRef } from "react";

export type StatCardProps = Omit<ComponentPropsWithRef<"div">, "children"> & {
  /** What the number counts. */
  label: string;
  /** The number, already formatted. */
  value: string;
};

export function StatCard({ label, value, className, ...props }: StatCardProps) {
  const root = "w-full rounded-object border border-edge bg-object p-5 shadow-control wrap-anywhere";

  return (
    <div {...props} className={className ? `${root} ${className}` : root}>
      <p className="text-small text-ink-muted">{label}</p>
      <p className="mt-1 text-heading text-ink tabular-nums">{value}</p>
    </div>
  );
}
```

`src/components/library/stat-card/demo.tsx`:

```tsx
import { StatCard } from "./stat-card";

export default function StatCardDemo() {
  return (
    <div className="grid w-full max-w-[24rem] gap-3">
      <StatCard label="Requests today" value="48,210" />
      <StatCard label="Median response time across all regions in the last 24 hours" value="128 ms" />
    </div>
  );
}
```

`src/components/library/stat-card/registry-item.json`:

```json
{
  "$schema": "https://ui.shadcn.com/schema/registry-item.json",
  "name": "stat-card",
  "type": "registry:component",
  "title": "Stat card",
  "description": "A labeled number in a card.",
  "files": [{ "path": "stat-card.tsx", "type": "registry:component" }],
  "docs": "Needs the Velox token contract. Add velox-tokens.json, then import src/styles/velox-tokens.css after tailwindcss in your global stylesheet.",
  "meta": { "version": "0.1.0" }
}
```

`src/components/library/stat-card/README.md`:

````markdown
# Stat card

A labeled number in a card. Server Component with no packages beyond React.

## Install

The files come from this repository, so run `npm run build` here first. `<starter>` below is this repository's folder.

Run the steps from the root of the app that receives the component. It needs a `src` directory and the `@/*` import alias. To make a new one:

```sh
npx create-next-app@16.5.3 my-app --ts --tailwind --app --src-dir --import-alias "@/*" --yes
cd my-app
```

The token file removes several default Tailwind classes, so the starter page of a new app loses some styling until you replace it.

1. If the app has no `components.json`, save this as `components.json` in its root. It tells the shadcn CLI where files go. Without it, the component lands outside `src`, where the import in step 4 cannot reach it.

   ```json
   {
     "$schema": "https://ui.shadcn.com/schema.json",
     "style": "new-york",
     "rsc": true,
     "tsx": true,
     "tailwind": { "css": "src/app/globals.css", "baseColor": "neutral" },
     "aliases": { "components": "@/components", "utils": "@/lib/utils" }
   }
   ```

   An app that already has the file keeps it. The component then lands under its `components` alias, so use that alias in place of `@/components` in step 4.

2. Add the token file and the component:

   ```sh
   npx shadcn@4.24.1 add <starter>/public/r/velox-tokens.json <starter>/public/r/stat-card.json
   ```

   They land in `src/styles/velox-tokens.css` and `src/components/library/stat-card/stat-card.tsx`.

3. In `src/app/globals.css`, add this line below `@import "tailwindcss";`:

   ```css
   @import "../styles/velox-tokens.css";
   ```

4. Import the component where you use it:

   ```tsx
   import { StatCard } from "@/components/library/stat-card/stat-card";
   ```

## Props

| Prop | Type | Default | Effect |
| --- | --- | --- | --- |
| `label` | `string` | required | What the number counts |
| `value` | `string` | required | The number, already formatted |

Other `div` props, including `ref` and `className`, go to the root element.

## States

Short and long labels. It has no events and no interactive states.

## Accessibility

Label and value are paragraphs, read in that order.

## Limits

The value is text, so format it before you pass it in.

## Changelog

- 0.1.0: added the first version.
````

## Register it

In `src/components/library/index.ts`, add the imports and the entry:

```ts
import StatCardDemo from "./stat-card/demo";
import statCard from "./stat-card/registry-item.json";
```

```ts
{ item: statCard, Demo: StatCardDemo },
```

The entry goes inside the `library` array.

## Verify

```sh
npm run check
npm run check:browser
npm run check:install
```

`check:browser` follows the link from `/components` to the new demo page. `check:install` installs every component into a new app, builds it and fails if a token class produced no CSS. It needs a network connection and does not run on deploy. Run `npm run dev` and open `/components/stat-card` to look at it in light and dark.

`npm run build` writes the installable files to `public/r/`.

## Remove the `fixture-note` example

`fixture-note` shows the format, and `npm run release-check` fails while it exists.

1. Delete the folder `src/components/library/fixture-note`.
2. In `src/components/library/index.ts`, delete its two imports and its entry in `library`.
3. Run `npm run check`.

If it was the only component, the array becomes `[]`, `/components` says there are no components and `npm run check:install` stops with "No component to install."

To keep a throwaway component of your own out of a release, add `"fixture": true` to its `meta`.

The `/components` pages ask search engines not to index them, but they are public once deployed.
