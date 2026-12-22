import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useLocale } from "@/lib/i18n";
import { getSupabase, mediaPublicUrl } from "@/lib/supabase";

interface ProductDetail {
  id: string;
  name: string;
  kicker: string;
  subline: string;
  description: string | null;
  imageUrl: string | null;
  priceLabel: string | null;
  details: string[];
}

function formatPrice(cents: number | null, currency: string | null): string | null {
  if (typeof cents !== "number" || !Number.isFinite(cents)) return null;
  const curr = (currency || "usd").toUpperCase();
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat(curr === "COP" ? "es-CO" : "en-US", {
      style: "currency",
      currency: curr,
      maximumFractionDigits: curr === "COP" ? 0 : 2,
    }).format(amount);
  } catch {
    return `${curr} ${amount.toFixed(0)}`;
  }
}

export default function ProductDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const router = useRouter();
  const { isEn } = useLocale();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);

  // Hard Rule #6: iOS app shows no prices, purchase buttons, or website links until decided in docs/decisions.md
  const isIOS = Platform.OS === "ios";

  useEffect(() => {
    let active = true;
    async function load() {
      const raw = typeof slug === "string" ? decodeURIComponent(slug) : "";
      const supabase = getSupabase();
      if (!supabase || !raw) {
        if (active) setLoading(false);
        return;
      }

      try {
        // 1. Try store_products (prefixed g-<id> or slug)
        const isPrefixedStore = raw.startsWith("g-");
        const isPrefixedBundle = raw.startsWith("b-");
        const isPrefixedPartner = raw.startsWith("p-");

        if (!isPrefixedBundle && !isPrefixedPartner) {
          const query = supabase
            .from("store_products")
            .select("id, slug, name, description, type, status")
            .eq("status", "active");
          const { data: sp } = isPrefixedStore
            ? await query.eq("id", raw.slice(2)).maybeSingle()
            : await query.eq("slug", raw).maybeSingle();

          if (sp && active) {
            const [imgRes, priceRes] = await Promise.all([
              supabase
                .from("store_product_images")
                .select("r2_key, sort")
                .eq("product_id", sp.id)
                .order("sort", { ascending: true })
                .limit(1),
              supabase
                .from("store_product_prices")
                .select("amount, currency")
                .eq("product_id", sp.id)
                .eq("active", true)
                .limit(1),
            ]);
            const firstImg = imgRes.data?.[0]?.r2_key ?? null;
            const firstPrice = priceRes.data?.[0] ?? null;
            setProduct({
              id: sp.id,
              name: sp.name,
              kicker: "GALENE ATELIER",
              subline:
                sp.type === "physical"
                  ? isEn
                    ? "Handmade in Colombia"
                    : "Hecho a mano en Colombia"
                  : isEn
                    ? "Galene Access"
                    : "Acceso Galene",
              description: sp.description ?? null,
              imageUrl: mediaPublicUrl(firstImg),
              priceLabel: firstPrice
                ? formatPrice(firstPrice.amount, firstPrice.currency)
                : null,
              details: isEn
                ? [
                    "Designed for calm, unhurried nights.",
                    "Crafted in small batches in Colombia.",
                    "Galene accompanies your rest, never diagnoses.",
                  ]
                : [
                    "Diseñado para noches tranquilas y sin afán.",
                    "Elaborado en lotes pequeños en Colombia.",
                    "Galene acompaña tu descanso, no diagnostica.",
                  ],
            });
            setLoading(false);
            return;
          }
        }

        // 2. Try bundles (prefixed b-<id> or slug)
        if (!isPrefixedStore && !isPrefixedPartner) {
          const query = supabase
            .from("bundles")
            .select("id, slug, title, title_es, description, description_es, hero_image_key, price_cents, status")
            .eq("status", "published");
          const { data: b } = isPrefixedBundle
            ? await query.eq("id", raw.slice(2)).maybeSingle()
            : await query.eq("slug", raw).maybeSingle();

          if (b && active) {
            setProduct({
              id: b.id,
              name: isEn ? b.title || b.title_es || b.title : b.title_es || b.title,
              kicker: isEn ? "NIGHT BUNDLE" : "PAQUETE DE NOCHE",
              subline: isEn ? "Curated bundle" : "Paquete curado",
              description: isEn
                ? b.description || b.description_es || null
                : b.description_es || b.description || null,
              imageUrl: mediaPublicUrl(b.hero_image_key),
              priceLabel: formatPrice(b.price_cents, "usd"),
              details: isEn
                ? [
                    "Thoughtfully paired objects for your night ritual.",
                    "Curated by Galene.",
                  ]
                : [
                    "Objetos elegidos para acompañar tu ritual nocturno.",
                    "Curado por Galene.",
                  ],
            });
            setLoading(false);
            return;
          }
        }

        // 3. Try partner products (prefixed p-<id> or slug)
        if (!isPrefixedStore && !isPrefixedBundle) {
          const query = supabase
            .from("products")
            .select("id, slug, name, description, image_key, price_cents, currency, status")
            .eq("status", "published");
          const { data: pp } = isPrefixedPartner
            ? await query.eq("id", raw.slice(2)).maybeSingle()
            : await query.eq("slug", raw).maybeSingle();

          if (pp && active) {
            setProduct({
              id: pp.id,
              name: pp.name,
              kicker: "LA SELECCIÓN",
              subline: isEn ? "Curated for the night" : "Elegido para tu noche",
              description: pp.description ?? null,
              imageUrl: mediaPublicUrl(pp.image_key),
              priceLabel: formatPrice(pp.price_cents, pp.currency),
              details: isEn
                ? [
                    "Selected for quiet, low-stimulation evenings.",
                    "Galene accompanies, never diagnoses.",
                  ]
                : [
                    "Elegido para noches tranquilas y sin sobreestimulación.",
                    "Galene acompaña, no diagnostica.",
                  ],
            });
            setLoading(false);
            return;
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [slug, isEn]);

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar: Circular Back Arrow + Centered TIENDA */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          accessibilityLabel={isEn ? "Back" : "Volver"}
          style={({ pressed }) => [styles.backCircle, pressed && styles.pressed]}
        >
          <Text style={styles.backArrow}>←</Text>
        </Pressable>
        <Text style={styles.topLabel}>{isEn ? "STORE" : "TIENDA"}</Text>
        <View style={styles.topSpacer} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={GaleneColors.lunaDark} />
        </View>
      ) : !product ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>
            {isEn ? "Piece not found" : "Pieza no encontrada"}
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [styles.backPill, pressed && styles.pressed]}
          >
            <Text style={styles.backPillText}>
              {isEn ? "Back to store" : "Volver a la tienda"}
            </Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* Centered Header + Side-to-Side Secondary Ring */}
          <View style={styles.header}>
            <Text style={styles.kicker}>{product.kicker}</Text>
            <Text style={styles.title}>{product.name}</Text>
            <Text style={styles.subline}>{product.subline}</Text>
          </View>

          <View style={styles.ringBandWrap}>
            <Image
              source={require("@/assets/images/galene-ring-top.webp")}
              style={styles.ringBandImg}
              resizeMode="cover"
            />
          </View>

          <View style={styles.bodyPad}>
            {/* Product Media */}
            {product.imageUrl ? (
              <View style={styles.mediaCard}>
                <Image
                  source={{ uri: product.imageUrl }}
                  style={styles.heroImg}
                  resizeMode="cover"
                />
              </View>
            ) : null}

            {/* Description & Price (price strictly gated off on iOS per Hard Rule #6) */}
            <View style={styles.infoCard}>
              {!isIOS && product.priceLabel ? (
                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>{product.priceLabel}</Text>
                  <Text style={styles.priceHint}>
                    {isEn ? "Atelier edition" : "Edición Atelier"}
                  </Text>
                </View>
              ) : null}

              {product.description ? (
                <Text style={styles.description}>{product.description}</Text>
              ) : (
                <Text style={styles.description}>
                  {isEn
                    ? "A quiet object crafted to soften the transition into night."
                    : "Un objeto sereno pensado para suavizar el paso hacia la noche."}
                </Text>
              )}

              <View style={styles.divider} />

              <Text style={styles.detailsHeading}>
                {isEn ? "DETAILS" : "DETALLES"}
              </Text>
              {product.details.map((line, idx) => (
                <View key={idx} style={styles.detailRow}>
                  <View style={styles.detailDot} />
                  <Text style={styles.detailText}>{line}</Text>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
  },
  backCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "rgba(31, 35, 64, 0.14)",
    backgroundColor: "#FBF8F3",
    alignItems: "center",
    justifyContent: "center",
  },
  backArrow: {
    fontSize: 17,
    color: GaleneColors.noche,
  },
  topLabel: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 10.5,
    letterSpacing: 2.2,
    color: GaleneColors.marea,
  },
  topSpacer: {
    width: 38,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontFamily: GaleneFonts.serif,
    fontSize: 24,
    color: GaleneColors.noche,
    marginBottom: 14,
  },
  backPill: {
    backgroundColor: GaleneColors.noche,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
  },
  backPillText: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 13,
    color: GaleneColors.marfil,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: 10,
    paddingBottom: 60,
  },
  bodyPad: {
    paddingHorizontal: 20,
  },
  header: {
    alignItems: "center",
    paddingHorizontal: 24,
  },
  kicker: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 10,
    letterSpacing: 2.2,
    color: GaleneColors.lunaDark,
    marginBottom: 6,
  },
  title: {
    fontFamily: GaleneFonts.serif,
    fontSize: 34,
    lineHeight: 38,
    color: GaleneColors.noche,
    textAlign: "center",
  },
  subline: {
    marginTop: 6,
    fontFamily: GaleneFonts.sans,
    fontSize: 13,
    color: GaleneColors.marea,
    textAlign: "center",
  },
  ringBandWrap: {
    width: "100%",
    marginTop: 12,
    marginBottom: 18,
    overflow: "hidden",
  },
  ringBandImg: {
    width: "100%",
    height: 46,
    opacity: 0.9,
  },
  mediaCard: {
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "#EFE9DF",
    borderWidth: 1,
    borderColor: "rgba(31, 35, 64, 0.08)",
    marginBottom: 18,
  },
  heroImg: {
    width: "100%",
    aspectRatio: 4 / 3,
  },
  infoCard: {
    borderRadius: 22,
    backgroundColor: "#FBF8F3",
    borderWidth: 1,
    borderColor: "rgba(31, 35, 64, 0.09)",
    padding: 20,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  priceLabel: {
    fontFamily: GaleneFonts.serif,
    fontSize: 30,
    color: GaleneColors.noche,
  },
  priceHint: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: GaleneColors.lunaDark,
  },
  description: {
    fontFamily: GaleneFonts.sans,
    fontSize: 14.5,
    lineHeight: 22,
    color: GaleneColors.noche,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(31, 35, 64, 0.09)",
    marginVertical: 16,
  },
  detailsHeading: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 10,
    letterSpacing: 2,
    color: GaleneColors.lunaDark,
    marginBottom: 10,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 8,
  },
  detailDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: GaleneColors.lunaDark,
    marginTop: 7,
  },
  detailText: {
    flex: 1,
    fontFamily: GaleneFonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: GaleneColors.marea,
  },
  pressed: {
    opacity: 0.72,
  },
});
