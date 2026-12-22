# velox-next-starter

A Next.js foundation that checks every change before it ships.

Next.js 16 (App Router), React 19, TypeScript and Tailwind CSS 4.

It includes a header with a phone menu, a footer, one route map for every link, a token file for color, type, spacing and motion, light and dark color schemes, and a folder format for components that install with the shadcn CLI. It does not include a finished brand design, authentication, payments or a CMS.

## Install and run

Requires Node.js 22.13 or a later 22 release, or Node.js 24 or newer. `.nvmrc` selects Node 24. npm stops the install on any other version.

```sh
npm ci
npm run dev
```

Open the address the terminal prints, usually `http://localhost:3000`.

To serve a production build:

```sh
npm run build
npm run start
```

## Make it yours

Before your first change, run `git branch starter` on the files as you received them. [Updating](docs/updating.md) depends on it.

1. [Re-theme it](docs/re-theming.md): name, mark, colors, typeface, radius and layout.
2. [Add pages](docs/adding-a-page.md) and link them. Most header and footer links start without a page.
3. [Add components](docs/adding-a-component.md), and remove the `fixture-note` example.
4. Run `npm run release-check` before you launch.

To take a newer release later without losing your changes, follow [docs/updating.md](docs/updating.md).

If a coding agent works on the project, point it at [AGENTS.md](AGENTS.md).

## Check it

```sh
npm run check
```

Runs lint, the raw color check, the component folder check, the version and ownership check, the type check and a production build. It stops at the first failure.

## Check it in a browser

```sh
npx playwright install chromium
npm run check:browser
```

The install is needed once. On Linux or in a Codespace, add `--with-deps`.

The command tests the checks themselves, builds, serves and then tests the routes at 1920, 1440, 1024, 768, 390 and 320 pixels:

| Check | Fails when |
| --- | --- |
| Overflow | content or text goes past the side of the screen or of an open menu, or a wrapper cuts off text or a control |
| Text overlap | two pieces of text cover each other |
| Screen gutter | text or a filled or bordered box sits less than 16px from the side |
| Header fit | the page header cuts text short, even with an ellipsis, or anything in one of its rows sticks out of that row |
| Hit area | a control cannot be clicked across 44 by 44 pixels (links inside a sentence are exempt) |
| Focus | a control looks the same with and without keyboard focus |
| Reduced motion | anything still transitions, animates or scrolls smoothly when reduced motion is requested |
| Console | the page logs an error |
| Links | an internal link, its `#fragment` or the page icon leads nowhere |

Phone menus and other popovers are opened from the keyboard and checked the same way. A failure names the route, widths and element. Screenshots are written to `.browser-check/`.

It runs in Chromium with the light color scheme. It does not measure color contrast, and it does not cover dark colors, other browsers, controls taken out of the Tab order or dynamic routes that no link reaches. It does not run on deploy, so run it before you merge.

## Release

```sh
npm run release-check
```

It fails while any header or footer link is `planned` or any example component marked as a fixture exists, then runs `npm run check`. It fails on a new copy of this project, and that is expected.

## Deploy

`netlify.toml` configures Netlify: each deploy runs `npm run check` and publishes only if it passes. Deploys to other hosts have not been tested.

## Where things are

| Path | Holds |
| --- | --- |
| `src/app/` | pages, the root layout, global styles and the page icon |
| `src/components/shell/` | header, footer, phone menu, wordmark and shared link and button styles |
| `src/components/library/` | one folder per installable component |
| `src/lib/routes.ts` | every header and footer link |
| `src/lib/site.ts` | the product name, short name, description and public address |
| `src/styles/tokens.css` | the token file: the only place for raw color values |
| `scripts/` | the checks and the registry build |
| `CHANGELOG.md` | what changed in each release of the starter |
| `public/r/` | registry files written by `npm run build`, not committed |
