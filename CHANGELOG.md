# Changelog

Releases of the starter, newest first. The newest one matches `version` in `package.json`. To take a release without losing your changes, follow [docs/updating.md](docs/updating.md).

A release that needs something from you lists it under "When you update".

## 0.1.0

The first version.

### Added

- A header with a phone menu, a footer and one route map for every link, with a release check that fails while a link has no page.
- A token file for color, type, spacing, radius, shadow and motion, in light and dark, with a check for raw color values elsewhere.
- A folder format for components that install with the shadcn CLI, with a contract check, a registry build and an install check.
- Browser checks at six widths.
- A Netlify configuration that publishes only when `npm run check` passes.
- Guides for re-theming, adding a page, adding a component and updating, and rules for coding agents.
- A check that keeps package versions exact, the version number in step and every file assigned an owner.
