import type { ComponentPropsWithRef, ReactNode } from "react";

export type FixtureNoteProps = Omit<ComponentPropsWithRef<"div">, "title" | "children"> & {
  /** One line that names what the note is about. */
  title: string;
  /** Supporting text. Leave it out to show the title alone. */
  children?: ReactNode;
};

export function FixtureNote({ title, children, className, ...props }: FixtureNoteProps) {
  const root = "w-full rounded-object border border-edge bg-object p-5 shadow-control wrap-anywhere";

  return (
    <div {...props} className={className ? `${root} ${className}` : root}>
      <p className="text-body font-medium text-ink text-balance">{title}</p>
      {children ? <div className="mt-1 text-small text-ink-muted text-pretty">{children}</div> : null}
    </div>
  );
}
