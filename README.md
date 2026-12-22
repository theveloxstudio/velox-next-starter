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

The install is needed once. On Linux or in a Codespace, add `--with-deps`.

The command tests the checks themselves, builds, serves and then tests every route at 1920, 1440, 1024, 768, 390 and 320 pixels:

| Check | Fails when |
| --- | --- |
| Overflow | content or text goes past the side of the screen or of an open menu, or a wrapper cuts off text or a control |
| Text overlap | two pieces of text cover each other |
| Screen gutter | text or a filled or bordered box sits less than 16px from the side |
| Hit area | a control cannot be clicked across 44 by 44 pixels (links inside a sentence are exempt) |
| Focus | a control looks the same with and without keyboard focus |
| Reduced motion | anything still transitions, animates or scrolls smoothly when reduced motion is requested |
| Console | the page logs an error |
| Links | an internal link, its `#fragment` or the page icon leads nowhere |

Phone menus and other popovers are opened from the keyboard and checked the same way. A failure names the route, widths and element. Screenshots are written to `.browser-check/`.

It runs in Chromium with the light color scheme. Dark colors, other browsers, keyboard reach of controls taken out of the Tab order and pages that no link reaches under a dynamic route are not covered. It does not run on deploy, so run it before you merge.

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
