/* eslint-disable @next/next/no-img-element */

/** Today in Tashkent, yyyy-mm-dd (the server renders it; the page is dynamic, so it is always today's). */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());

/**
 * A 3D slot dressed as an exam document: red hairline frame with one cut corner, crop marks, a red tab and
 * mono metadata. Inside: the poster (a still of the same 3D object, shown with JS off, with reduced motion and
 * on devices that don't get the 3D layer) and the empty, aria-hidden placeholder PortalGL tracks. The
 * placeholder has no padding or border (PortalGL measures it); all decoration lives on this wrapper.
 */
export function Frame({
  kind,
  tab,
  meta,
  clip = true,
  fill = 1,
  depth = 4,
  tone = "light",
  note,
  className = "",
  children,
}: {
  kind: string;
  tab: string;
  meta: [string, string][];
  clip?: boolean;
  fill?: number;
  depth?: number;
  tone?: "light" | "dark" | "red" | "white";
  /** right end of the metadata line under the frame */
  note?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={`l-frame relative ${className}`} data-tone={tone} data-r="frame">
      <svg className="l-frame-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <polygon points="0.5,0.5 86,0.5 99.5,11 99.5,99.5 0.5,99.5" />
      </svg>
      <span className="l-crop l-crop-tl" aria-hidden />
      <span className="l-crop l-crop-tr" aria-hidden />
      <span className="l-crop l-crop-bl" aria-hidden />
      <span className="l-crop l-crop-br" aria-hidden />
      <span className="l-frame-tab l-mono">{tab}</span>
      <dl className="l-frame-meta l-mono">
        {meta.map(([k, v]) => (
          <div key={k} className="flex gap-2">
            <dt>{k}</dt>
            <dd data-meta={k}>{v}</dd>
          </div>
        ))}
        {note ? <div className="ml-auto">{note}</div> : null}
      </dl>
      <img data-3d-poster src={`/media/3d/${kind}.webp`} alt="" width={640} height={640} loading="lazy" decoding="async" className="l-poster" />
      <div data-3d={kind} data-clip={clip ? undefined : "false"} data-fill={fill} data-depth={depth} aria-hidden className="absolute inset-0" />
      {children}
    </div>
  );
}
