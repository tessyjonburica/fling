import type { CSSProperties } from "react";

/** Off-white frame, thicker bottom, handwritten caption, optional washi tape. */
export function Polaroid({
  src,
  name,
  caption,
  tape = false,
  className = "",
  style,
  captionDelay,
  aspect,
}: {
  src: string;
  name?: string;
  caption?: string | null;
  tape?: boolean;
  className?: string;
  style?: CSSProperties;
  captionDelay?: number;
  /** Show the photo at this shape (width / height) instead of a square crop. */
  aspect?: number;
}) {
  return (
    <figure
      className={`relative bg-polaroid p-[5%] pb-[20%] shadow-[var(--shadow-card)] ${className}`}
      style={style}
    >
      {tape && (
        <span
          aria-hidden
          className="absolute -top-[6%] left-1/2 h-[12%] w-[42%] -translate-x-1/2 rotate-[-3deg] bg-amber/60"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element -- remote user photos, sized by CSS */}
      <img src={src} alt={caption || (name ? `Photo from ${name}` : "Photo")} draggable={false} className={`w-full bg-paper-deep object-cover ${aspect ? "block" : "aspect-square"}`} style={aspect ? { aspectRatio: String(aspect) } : undefined} />
      {(name || caption) && (
        <figcaption
          className="absolute inset-x-[6%] bottom-0 flex h-[20%] flex-col items-center justify-center text-center leading-none text-ink-soft"
          style={{ animation: captionDelay !== undefined ? `fade-in 0.6s ${captionDelay}s both` : undefined }}
        >
          <span className="w-full truncate font-hand text-[1.3em] leading-tight">{caption || name}</span>
          {caption && name && (
            <span className="mt-[0.15em] w-full truncate text-[0.55em] font-semibold uppercase tracking-[0.18em] text-ink-soft/70">
              {name}
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}
