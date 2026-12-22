# velox-next-starter

A Next.js foundation that checks every change before it ships.

Next.js 16 (App Router), React 19, TypeScript and Tailwind CSS 4.

## Run it

Requires Node.js 22.13 or newer. `.nvmrc` selects Node 24.

```sh
npm ci
npm run dev
```

## Check it

```sh
npm run check
```

The command runs lint, the color token check, the type check and a production build. It stops at the first failure. Netlify runs the same command on every deploy.

## Check it in a browser

```sh
npx playwright install chromium
npm run check:browser
```

The install is needed once. The command builds, serves and tests every route at 1920, 1440, 1024, 768, 390 and 320 pixels: horizontal overflow, overlapping text, a 16px screen gutter, 44px hit areas, visible keyboard focus, reduced motion, console errors and internal links. A failure names the route, width and element. Screenshots are written to `.browser-check/`.

## Colors

Raw color values belong in `src/styles/tokens.css` and nowhere else. The check reads `src` and `public` and fails on hex values, color functions, named colors and Tailwind palette classes. To add a color, add a token there, map it in the `@theme` block and use the utility, for example `text-ink-muted`.

## Design tokens

`src/styles/tokens.css` is the token contract. Edit the base block at the top to change the neutral and accent colors, radius, spacing unit, font, content width and motion. Color roles, type presets, spacing, radius and shadows follow from it. The typeface itself is loaded in `src/app/layout.tsx`.

## Navigation

`src/lib/routes.ts` holds every header and footer link. A new link starts as `planned` and points to `#`. When its page exists, set it to `built` with the real path. The type check fails if that path has no page.

## Release

```sh
npm run release-check
```

It fails while any link is planned, then runs the full check.
