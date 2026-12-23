# Re-theming

Most of the look comes from `src/styles/tokens.css`. The name, the mark and the typeface live in a few other files.

## Name and mark

| Change | File |
| --- | --- |
| Product name, wordmark text, description and public address | `src/lib/site.ts` |
| Mark beside the wordmark (the `svg`) | `src/components/shell/brand.tsx` |
| Browser tab icon | `src/app/icon.svg` |
| Package name | `package.json`, then run `npm install` so `package-lock.json` matches |
| Project title | `README.md` |

`name` is also the home page headline and the page title. `shortName` is the wordmark, which is never cut short. On a 320px screen, beside the shipped header button, its text has 68px: "Acme Co" fits and "Northwind" does not.

Every deploy publishes the component registry, and its index at `/r/registry.json` carries `name` and `url` as its name and homepage. `url` ships as `https://example.com`, so set it to your own address. The token item keeps the name `velox-tokens`.

## Base tokens

The block at the top of `src/styles/tokens.css` restyles the whole product:

| Token | Changes |
| --- | --- |
| `--base-neutral-hue` | the tint of backgrounds, text, borders and shadows (0 to 360) |
| `--base-neutral-chroma` | how strong that tint is (0 is pure gray) |
| `--base-accent-hue` | the hue of the accent color (0 to 360) |
| `--base-accent-chroma` | how strong the accent is (0, the default, is gray) |
| `--base-radius` | every corner: inner, control and object |
| `--base-space` | the step behind spacing utilities such as `p-4` |
| `--base-font` | the typeface |
| `--base-content-width` | the widest the header, content and footer grow |
| `--base-duration` | transition length |
| `--base-ease` | transition curve |

## Brand color

The accent colors the focus outline and the underline on the current page. Set its hue and chroma in the base block:

```css
--base-accent-hue: 150;
--base-accent-chroma: 0.16;
```

Primary buttons use the text color, not the accent. To give them the accent, replace these three lines in the color roles:

```css
--action: var(--accent);
--action-hover: color-mix(in oklab, var(--action) 86%, var(--ink));
--action-pressed: color-mix(in oklab, var(--action) 76%, var(--ink));
```

Change all three together. The default hover and pressed colors blend toward the background, which drops button text below a 4.5:1 contrast ratio on an accent in light mode. The lines above blend toward the text color instead.

With the shipped lightness values and a chroma of 0.16 or lower, button text and the focus outline keep at least 4.5:1 at every hue, in light and dark.

To use exact brand colors, replace the `--accent` role with a light and a dark value:

```css
--accent: light-dark(#0b6b3a, #6fd19a);
```

No script measures contrast, so check your own colors: button text on the button in its default, hover and pressed states, and the focus outline on the page, in both color schemes.

## Typeface

The typeface is loaded in `src/app/layout.tsx` and named in the token file. To use your own font file:

1. Save it as `src/app/fonts/brand.woff2`.
2. In `src/app/layout.tsx`, replace the `GeistSans` import with:

```tsx
import localFont from "next/font/local";
```

3. Below the `import "./globals.css";` line, add:

```tsx
const brandFont = localFont({ src: "./fonts/brand.woff2", variable: "--font-brand" });
```

4. On the `html` element, replace `GeistSans.variable` with `brandFont.variable`.
5. In `src/styles/tokens.css`, replace `--font-geist-sans` with `--font-brand`, so the line reads:

   ```css
   --base-font: var(--font-brand, ui-sans-serif), system-ui, sans-serif;
   ```

   Keep the `ui-sans-serif` inside `var()`. An app that installs the tokens without loading your font falls back to it. Without it, that app drops the whole stack and keeps the font it inherits.
6. Run `npm uninstall geist` if nothing else uses it.

For hosted fonts and other options, read `node_modules/next/dist/docs/app/getting-started/fonts.md`, which is there after `npm ci`.

A wider typeface or a longer name can push the header or the home headline into the side margin on a small phone. `npm run check:browser` reports it. Shorten `shortName` or the button label for the header, and `name` or the headline in `src/app/page.tsx` for the home page.

## Light or dark only

The product follows the system setting. To fix it to one scheme, change both of these to `light` or both to `dark`:

- `color-scheme: light dark;` in `src/styles/tokens.css`
- `colorScheme: "light dark"` in `src/app/layout.tsx`

## Sizes and layout

These sit under the layout roles in `src/styles/tokens.css`. `--base-space` does not change them.

| Token | Sets |
| --- | --- |
| `--section-space` | space above and below a section |
| `--head-gap` | space between a heading block and what follows |
| `--gutter` | the side margin; keep it at `1rem` or more |
| `--header-height` | header height |
| `--control-height` | button height |
| `--hit-size` | smallest click target; keep it at `2.75rem` or more |
| `--size-display`, `--size-title`, `--size-heading`, `--size-lead` | the large type sizes |

The `@media (width < 48rem)` block below them holds the phone values. Line height, letter spacing, weight and the small type sizes are in the `@theme` block.

## Verify

```sh
npm run check
npm run check:browser
```

Then open the pages in light and dark yourself.
