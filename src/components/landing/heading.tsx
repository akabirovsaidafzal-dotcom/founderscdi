/**
 * Section headings, one style for the whole page. data-r marks what runtime/reveal.ts brings in as it scrolls
 * into view ("title" = word by word); the server HTML is always the finished state.
 */
export function Eyebrow({ children, dark, className = "" }: { children: React.ReactNode; dark?: boolean; className?: string }) {
  return (
    <div data-r="eyebrow" className={`l-eyebrow ${dark ? "text-white/80" : "text-ink-2"} ${className}`}>
      <span className="l-eyebrow-bar" aria-hidden />
      <span>{children}</span>
    </div>
  );
}

export function Title({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <h2 data-r="title" className={`l-title mt-4 font-display font-extrabold ${className}`}>
      {children}
    </h2>
  );
}
