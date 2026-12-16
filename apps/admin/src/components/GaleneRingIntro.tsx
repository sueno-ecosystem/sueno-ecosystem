"use client";

import Image from "next/image";

/**
 * Animated Galene Ring hero intro (left line → light crosses ring → right line → flames).
 * Matches the landing page hero animation and respects prefers-reduced-motion.
 */
export function GaleneRingIntro({
  maxWidth = 260,
  compact = false,
  priority = false,
  className = "",
}: {
  maxWidth?: number;
  compact?: boolean;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`w-full ${compact ? "overflow-hidden jx-compact" : "overflow-visible"} ${className}`}
      style={{ maxWidth }}
    >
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
    </div>
  );
}
