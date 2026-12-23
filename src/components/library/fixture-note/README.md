# Fixture note

A titled note with optional supporting text. It is a throwaway that proves the component path, and `npm run release-check` fails while it exists.

Server Component. No client code and no packages beyond React. Built for Next.js 16, React 19 and Tailwind CSS 4.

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
   npx shadcn@4.24.1 add <starter>/public/r/velox-tokens.json <starter>/public/r/fixture-note.json
   ```

   They land in `src/styles/velox-tokens.css` and `src/components/library/fixture-note/fixture-note.tsx`.

3. In `src/app/globals.css`, add this line below `@import "tailwindcss";`:

   ```css
   @import "../styles/velox-tokens.css";
   ```

4. Import the component where you use it:

   ```tsx
   import { FixtureNote } from "@/components/library/fixture-note/fixture-note";
   ```

## Props

| Prop | Type | Default | Effect |
| --- | --- | --- | --- |
| `title` | `string` | required | The first line of the note |
| `children` | `ReactNode` | none | Supporting text under the title |

Other `div` props, including `ref` and `className`, go to the root element. `className` adds classes and does not replace conflicting ones.

## States

Title with text, long content and title alone. It has no events and no interactive states.

## Accessibility

The title is a paragraph, so the page decides its own heading levels. Text colors come from the token contract.

## Limits

The token file replaces the default Tailwind color, font, text, radius and shadow scales. Add it to a new app, not to one that already relies on those scales. Screen reader, forced colors and browser runs beyond Chromium are not recorded.

## Changelog

- 0.1.0: added the first version.

License: not set.
