"use client";

import { useState } from "react";
import { Link2, Package } from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import { StoreProductEditor } from "@/components/store-products/StoreProductEditor";
import { ProductEditor } from "@/components/products/ProductEditor";

type PartnerRow = Database["public"]["Tables"]["partners"]["Row"];
type PillarRow = Database["public"]["Tables"]["pillars"]["Row"];

export function NewProductClient({
  partners,
  pillars,
  role,
  webBaseUrl,
  stripeConfigured,
}: {
  partners: PartnerRow[];
  pillars: PillarRow[];
  role: AdminRole;
  webBaseUrl: string;
  stripeConfigured: boolean;
}) {
  const [source, setSource] = useState<"galene" | "partner">("galene");

  return (
    <div className="space-y-4">
      {/* Unified Source Switcher: Nuestro (Galene Atelier) vs Aliado (La Selección) */}
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg-subtle p-3">
        <span className="text-xs font-medium text-fg-muted">¿Qué tipo de producto vas a crear?</span>
        <div className="inline-flex rounded-lg border border-border bg-bg p-0.5">
          <button
            type="button"
            onClick={() => setSource("galene")}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3.5 text-xs font-medium transition ${
              source === "galene"
                ? "bg-accent text-accent-fg shadow-xs"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            <span>Nuestro (Galene Atelier)</span>
          </button>
          <button
            type="button"
            onClick={() => setSource("partner")}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3.5 text-xs font-medium transition ${
              source === "partner"
                ? "bg-accent text-accent-fg shadow-xs"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Aliado (La Selección)</span>
          </button>
        </div>
      </div>

      {source === "galene" ? (
        <StoreProductEditor
          initialProduct={null}
          initialPrices={[]}
          initialImages={[]}
          initialOptions={[]}
          initialVariants={[]}
          role={role}
          webBaseUrl={webBaseUrl}
          stripeConfigured={stripeConfigured}
        />
      ) : (
        <ProductEditor
          initialProduct={null}
          partners={partners}
          pillars={pillars}
          role={role}
        />
      )}
    </div>
  );
}
