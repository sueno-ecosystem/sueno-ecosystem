"use client";

import { getDistinctId, track } from "@/lib/analytics";

export function PartnerOutboundLink({
  productId,
  partnerName,
  href,
  className = "",
}: {
  productId: string;
  partnerName: string;
  href: string;
  className?: string;
}) {
  function handleClick() {
    track("partner_outbound_click", { product_id: productId, partner: partnerName });
    const payload = JSON.stringify({
      productId,
      distinct_id: getDistinctId(),
    });
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon(
        "/api/outbound-click",
        new Blob([payload], { type: "application/json" })
      );
    } else {
      void fetch("/api/outbound-click", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      });
    }
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="sponsored noopener noreferrer"
      onClick={handleClick}
      className={
        className ||
        "inline-flex items-center justify-center rounded-full border border-line bg-card px-6 py-3.5 text-sm font-semibold text-foreground transition hover:border-accent/60 hover:text-accent"
      }
    >
      Ver en {partnerName} →
    </a>
  );
}
