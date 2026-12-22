// `npm run build` also reads this file outside Next.js, to name the component
// registry, so it takes type imports only.
export const site = {
  name: "Velox Next starter",
  // The wordmark in the header and footer. Keep it short enough for a 320px screen.
  shortName: "Velox",
  description: "A Next.js foundation that checks every change before it ships.",
  // Your public address. The component registry publishes it as its homepage.
  url: "https://example.com",
} as const;
