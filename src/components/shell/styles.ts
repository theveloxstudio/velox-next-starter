// Shared by every link in the shell, so hover, press and current page match.
export const quietLink =
  "hit-area inline-flex items-center rounded-control text-ink-muted transition-colors hover:bg-hover hover:text-ink active:bg-pressed active:text-ink aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8";

const button =
  "hit-area inline-flex h-control items-center justify-center rounded-control border px-4 text-small font-medium whitespace-nowrap transition-colors";

export const primaryButton = `${button} border-action bg-action text-action-label shadow-control hover:border-action-hover hover:bg-action-hover active:border-action-pressed active:bg-action-pressed`;

export const secondaryButton = `${button} border-control-edge bg-object text-ink hover:bg-well active:bg-pressed`;
