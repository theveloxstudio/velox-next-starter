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

## Colors

Raw color values belong in `src/styles/tokens.css` and nowhere else. The check reads `src` and `public` and fails on hex values, color functions, named colors and Tailwind palette classes. To add a color, add a token there, map it in the `@theme` block and use the utility, for example `text-ink-muted`.
