"use client";

import { useState } from "react";
import { Layers, Link2, Package } from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import { StoreProductEditor } from "@/components/store-products/StoreProductEditor";
import { ProductEditor } from "@/components/products/ProductEditor";
import { BundleEditor } from "@/components/bundles/BundleEditor";

type PartnerRow = Database["public"]["Tables"]["partners"]["Row"];
type PillarRow = Database["public"]["Tables"]["pillars"]["Row"];
type ProductRow = Database["public"]["Tables"]["products"]["Row"];
type TriggerTagRow = Database["public"]["Tables"]["trigger_tags"]["Row"];

export function NewProductClient({
  partners,
  pillars,
  allProducts,
  triggerTags,
  role,
  webBaseUrl,
  stripeConfigured,
  initialSource = "galene",
}: {
  partners: PartnerRow[];
  pillars: PillarRow[];
  allProducts: ProductRow[];
  triggerTags: TriggerTagRow[];
  role: AdminRole;
  webBaseUrl: string;
  stripeConfigured: boolean;
  initialSource?: "galene" | "partner" | "bundle";
}) {
  const [source, setSource] = useState<"galene" | "partner" | "bundle">(initialSource);

  return (
    <div className="space-y-4">
      {/* Unified Source Switcher: Nuestro (Galene Atelier) · Aliado (La Selección) · Paquete (Bundle) */}
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-bg-subtle p-3">
        <span className="text-xs font-medium text-fg-muted">
          ¿Qué tipo de producto vas a crear?
        </span>
        <div className="inline-flex flex-wrap rounded-xl border border-border bg-bg p-0.5">
          <button
            type="button"
            onClick={() => setSource("galene")}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition ${
              source === "galene"
                ? "bg-[#161A31] text-[#E9CD92] shadow-xs"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            <span>Nuestro (Galene Atelier)</span>
          </button>
          <button
            type="button"
            onClick={() => setSource("partner")}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition ${
              source === "partner"
                ? "bg-[#161A31] text-[#E9CD92] shadow-xs"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>Aliado (La Selección)</span>
          </button>
          <button
            type="button"
            onClick={() => setSource("bundle")}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition ${
              source === "bundle"
                ? "bg-[#161A31] text-[#E9CD92] shadow-xs"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Paquete (Bundle)</span>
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
      ) : source === "partner" ? (
        <ProductEditor
          initialProduct={null}
          partners={partners}
          pillars={pillars}
          role={role}
        />
      ) : (
        <BundleEditor
          initialBundle={null}
          pillars={pillars}
          allProducts={allProducts}
          initialItems={[]}
          triggerTags={triggerTags}
          initialWeights={[]}
          role={role}
        />
      )}
    </div>
  );
}
