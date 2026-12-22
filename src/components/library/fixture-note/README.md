# Fixture note

A titled note with optional supporting text. It is a throwaway that proves the component path, and `npm run release-check` fails while it exists.

Server Component. No client code and no packages beyond React. Built for Next.js 16, React 19 and Tailwind CSS 4.

## Install

In a new app with a `src` directory and a `components.json`, from the root of that app:

```sh
npx shadcn@4.24.1 add <starter>/public/r/velox-tokens.json <starter>/public/r/fixture-note.json
```

`<starter>` is the folder of this repository after `npm run build`. Then add one line to the global stylesheet, after the Tailwind import:

```css
@import "../styles/velox-tokens.css";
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
