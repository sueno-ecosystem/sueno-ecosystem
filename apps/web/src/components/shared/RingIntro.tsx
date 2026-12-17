import Image from "next/image";

/**
 * Landing hero intro (left line → light crosses ring → right line → flames),
 * with the ring always layered cleanly on top of the horizon lines.
 */
export function RingIntro({
  maxWidth = 420,
  quote,
  caption,
  priority = false,
  className = "",
}: {
  maxWidth?: number;
  quote?: string;
  caption?: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div className={`w-full ${className}`} style={{ maxWidth }}>
      <div aria-hidden="true" className="jx">
        <div className="jx-ln jx-l" />
        <div className="jx-ln jx-r" />
        <div className="jx-head-track jx-hl-track">
          <div className="jx-head jx-hl" />
        </div>
        <div className="jx-head-track jx-hr-track">
          <div className="jx-head jx-hr" />
        </div>
        <div className="jx-flame jx-flame-l" />
        <div className="jx-flame jx-flame-r" />
        <div className="jx-ring-clip">
          <Image
            src="/brand/galene-ring.webp"
            alt=""
            width={1670}
            height={975}
            priority={priority}
            unoptimized
            decoding="async"
            className="jx-ringimg"
          />
        </div>
      </div>

      {quote ? (
        <p className="ma-serif jx-fade mt-10 text-center text-[clamp(24px,3vw,34px)] italic text-[#F6F1E9]">
          {quote}
        </p>
      ) : null}
      {caption ? (
        <p className="ma-cap jx-fade mt-3 text-center font-sans text-[11px] not-italic tracking-[0.22em] text-[#C9CFD6]/80">
          {caption}
        </p>
      ) : null}
    </div>
  );
}
