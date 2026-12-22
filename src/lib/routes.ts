// Every navigation and footer destination, defined once. When a page ships, set
// its entry to status "built" with the real path. `npm run release-check` fails
// until no entry is planned. This module takes type imports only, because the
// release check loads it outside the Next.js build.
import type { Route } from "next";

export type Entry = { label: string } & (
  | { status: "planned"; href: "#" }
  | { status: "built"; href: Route }
);

const planned = (label: string): Entry => ({ label, status: "planned", href: "#" });

export const routes = {
  home: { label: "Home", status: "built", href: "/" },
  features: planned("Features"),
  pricing: planned("Pricing"),
  docs: planned("Docs"),
  changelog: planned("Changelog"),
  guides: planned("Guides"),
  support: planned("Support"),
  about: planned("About"),
  careers: planned("Careers"),
  contact: planned("Contact"),
  privacy: planned("Privacy"),
  terms: planned("Terms"),
  signIn: planned("Sign in"),
  getStarted: planned("Get started"),
} satisfies Record<string, Entry>;

export const headerLinks: readonly Entry[] = [
  routes.features,
  routes.pricing,
  routes.docs,
  routes.changelog,
];

export const headerActions = { secondary: routes.signIn, primary: routes.getStarted };

export const footerGroups: readonly { title: string; links: readonly Entry[] }[] = [
  { title: "Product", links: [routes.features, routes.pricing, routes.changelog] },
  { title: "Resources", links: [routes.docs, routes.guides, routes.support] },
  { title: "Company", links: [routes.about, routes.careers, routes.contact] },
  { title: "Legal", links: [routes.privacy, routes.terms] },
];
