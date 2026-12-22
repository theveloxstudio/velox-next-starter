# Agent instructions

A Next.js 16 (App Router), React 19, TypeScript and Tailwind CSS 4 project. A change is done when the checks pass, not when the code looks right.

Read the guide for the task before you edit:

- Colors, typeface, name or layout: [docs/re-theming.md](docs/re-theming.md)
- A page or a header or footer link: [docs/adding-a-page.md](docs/adding-a-page.md)
- A component: [docs/adding-a-component.md](docs/adding-a-component.md)
- A newer starter release: [docs/updating.md](docs/updating.md)

Before your first change, run `git branch --all`. If no `starter` branch is listed and the files are still as received, commit them and run `git branch starter`. Updates depend on it.

## Commands

| Command | Use it to |
| --- | --- |
| `npm ci` | install the locked packages |
| `npm run dev` | work locally |
| `npm run check` | verify every change |
| `npm run check:browser` | verify a change that affects what a page looks like or does |
| `npm run check:install` | verify that changed components install into a new app (needs a network) |
| `npm run release-check` | verify before a launch |

Run `npx playwright install chromium` once before the first `check:browser`. On Linux, add `--with-deps`.

## Rules

### Styling

- Raw color values go in `src/styles/tokens.css` only. Everywhere else in `src` and `public`, use the utility for a token.
- The theme removes several Tailwind default scales. A removed class produces no CSS and no error, so use only these:

| For | Classes |
| --- | --- |
| Color | `ground`, `object`, `well`, `ink`, `ink-muted`, `ink-subtle`, `ink-disabled`, `edge-subtle`, `edge`, `edge-strong`, `control-edge`, `hover`, `pressed`, `action`, `action-label`, `action-hover`, `action-pressed`, `accent`, `bar`, `scrim` (as in `bg-object`, `text-ink-muted`, `border-edge`) |
| Type | `text-display`, `text-title`, `text-heading`, `text-lead`, `text-body`, `text-small`, `text-label` |
| Radius | `rounded-inner`, `rounded-control`, `rounded-object`, `rounded-full` |
| Shadow and blur | `shadow-control`, `shadow-overlay`, `backdrop-blur-bar` |
| Width | `max-w-page`, `max-w-prose`, `max-w-full`, or an explicit value such as `max-w-[32rem]` |
| Font and easing | `font-sans`, `ease-standard` |

- `text-sm`, `rounded-lg`, `shadow-md`, `max-w-2xl`, `bg-white` and `font-mono` are examples of classes that do nothing here.
- Spacing utilities work as usual. `px-gutter`, `py-section`, `gap-head` and `h-hit` follow the layout tokens.

### Pages and links

- Every header and footer link lives in `src/lib/routes.ts`. Do not write a link into the header or footer by hand.
- Every page has one `<main id="content">`, the target of the skip link, and one `h1`. Every page except the home page exports a `metadata` title.

### Code

- Components are Server Components unless they need state, effects or browser events. Add `"use client"` to the smallest file that needs it.
- Every control is at least 44 by 44 pixels to click. Use `h-hit` or `size-hit`, or the `hit-area` class on a smaller control inside this app. `hit-area` does not ship with installable components.
- Keep the focus outline from `src/app/globals.css` and keep motion off under reduced motion.
- Pin new packages to an exact version with `npm install <name>@<version>`, and commit `package-lock.json` as npm writes it.

### Content

- Do not invent customers, numbers, quotes or capabilities in page copy. Ask for the facts.

## Files

| You may change | Change only when asked | Never edit by hand |
| --- | --- | --- |
| `src/app/`, `src/components/`, `src/lib/`, `src/styles/tokens.css`, `public/`, `docs/`, `README.md` | `scripts/`, `eslint.config.mjs`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `netlify.toml`, `package.json`, `CHANGELOG.md`, `.nvmrc`, `.npmrc` | `package-lock.json`, `public/r/`, `.next/`, `next-env.d.ts`, the marked Next.js blocks below |

`npm install` writes `package-lock.json`, and `npm run build` writes `public/r/`.

## Verify

1. Run `npm run check`.
2. If a page looks or behaves differently, run `npm run check:browser`. Then look at the changed pages in light and dark, because the script only tests light and does not measure contrast.
3. If a component changed, run `npm run check:install`.
4. Report what you ran, what passed and what you did not run.

When a check fails, fix the code. Do not disable a rule, skip a step or edit a script to make it pass.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
