import Image from "next/image";

/**
 * Landing hero intro (left line → light crosses ring → right line → flames),
 * without the night-lines landscape. Respects prefers-reduced-motion.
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
        <Image
          src="/galene-ring.webp"
          alt=""
          width={1670}
          height={975}
          priority={priority}
          unoptimized
          className="jx-ringimg jx-ring"
        />
        <div className="jx-ln jx-l" />
        <div className="jx-ln jx-r" />
        <div className="jx-head jx-hl" />
        <div className="jx-head jx-hr" />
        <div className="jx-flame jx-flame-l" />
        <div className="jx-flame jx-flame-r" />
      </div>

      {quote ? (
        <p className="ma-serif jx-quote mt-10 text-center text-[clamp(24px,3vw,34px)] italic text-[#F6F1E9]">
          {quote}
        </p>
      ) : null}
      {caption ? (
        <p className="ma-cap jx-quote mt-3 text-center text-[#C9CFD6] opacity-80">
          {caption}
        </p>
      ) : null}
    </div>
  );
}
