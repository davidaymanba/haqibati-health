/** Page section with an optional monitor-style eyebrow, a heading and an intro. */
export function Section({
  id,
  eyebrow,
  title,
  intro,
  children,
  className,
  headingLevel = "h2",
  ...rest
}: {
  id?: string;
  eyebrow?: string;
  title?: string;
  intro?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  headingLevel?: "h1" | "h2";
} & Omit<React.HTMLAttributes<HTMLElement>, "title">) {
  const Heading = headingLevel;
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={title ? headingId : undefined}
      className={`mx-auto max-w-6xl px-6 py-16 sm:py-24 ${className ?? ""}`}
      {...rest}
    >
      {eyebrow || title || intro ? (
        <header className="mb-10 max-w-2xl space-y-3">
          {eyebrow ? (
            <p className="font-mono text-xs tracking-widest text-vital-green uppercase">
              {eyebrow}
            </p>
          ) : null}
          {title ? (
            <Heading id={headingId} className="text-3xl font-bold text-balance sm:text-4xl">
              {title}
            </Heading>
          ) : null}
          {intro ? <div className="text-lg leading-relaxed text-muted">{intro}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}
