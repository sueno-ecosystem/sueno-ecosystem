import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { FadeBand } from "@/components/FadeBand";
import { FilterDropdown } from "@/components/FilterDropdown";
import { MemberTopBar } from "@/components/MemberTopBar";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useLocale } from "@/lib/i18n";
import { getSupabase, mediaPublicUrl } from "@/lib/supabase";

type CollectionBadge = "atelier" | "paquete" | "seleccion";

interface CatalogItem {
  id: string;
  name: string;
  subline: string;
  badge: CollectionBadge;
  imageUrl: string | null;
  priceLabel: string | null;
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

export default function StoreScreen() {
  const router = useRouter();
  const { isEn } = useLocale();
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [collection, setCollection] = useState<"all" | CollectionBadge>("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Hard Rule #6: iOS app shows no prices, purchase buttons, or website links until decided in docs/decisions.md
  const isIOS = Platform.OS === "ios";

  const load = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [storeRes, imagesRes, pricesRes, bundlesRes, partnerRes] =
        await Promise.all([
          supabase
            .from("store_products")
            .select("id, name, type, status, sort")
            .eq("status", "active")
            .order("sort", { ascending: true })
            .order("created_at", { ascending: false })
            .limit(60),
          supabase
            .from("store_product_images")
            .select("product_id, r2_key, sort")
            .order("sort", { ascending: true }),
          supabase
            .from("store_product_prices")
            .select("product_id, amount, currency, active")
            .eq("active", true),
          supabase
            .from("bundles")
            .select("id, title, title_es, hero_image_key, price_cents, status")
            .eq("status", "published")
            .limit(20),
          supabase
            .from("products")
            .select("id, name, image_key, price_cents, currency, status")
            .eq("status", "published")
            .limit(40),
        ]);

      const firstImgByProduct = new Map<string, string>();
      for (const img of imagesRes.data ?? []) {
        if (!firstImgByProduct.has(img.product_id)) {
          firstImgByProduct.set(img.product_id, img.r2_key);
        }
      }

      const firstPriceByProduct = new Map<
        string,
        { cents: number; currency: string }
      >();
      for (const pr of pricesRes.data ?? []) {
        if (!firstPriceByProduct.has(pr.product_id)) {
          firstPriceByProduct.set(pr.product_id, {
            cents: pr.amount,
            currency: pr.currency,
          });
        }
      }

      const combined: CatalogItem[] = [];

      for (const p of storeRes.data ?? []) {
        const pr = firstPriceByProduct.get(p.id);
        combined.push({
          id: `g-${p.id}`,
          name: p.name,
          subline:
            p.type === "physical"
              ? isEn
                ? "Handmade in Colombia"
                : "Hecho a mano en Colombia"
              : isEn
                ? "Galene Access"
                : "Acceso Galene",
          badge: "atelier",
          imageUrl: mediaPublicUrl(firstImgByProduct.get(p.id)),
          priceLabel: pr ? formatPrice(pr.cents, pr.currency) : null,
        });
      }

      for (const b of bundlesRes.data ?? []) {
        combined.push({
          id: `b-${b.id}`,
          name: isEn ? b.title || b.title_es || b.title : b.title_es || b.title,
          subline: isEn ? "Curated bundle" : "Paquete curado",
          badge: "paquete",
          imageUrl: mediaPublicUrl(b.hero_image_key),
          priceLabel: formatPrice(b.price_cents, "usd"),
        });
      }

      for (const pp of partnerRes.data ?? []) {
        combined.push({
          id: `p-${pp.id}`,
          name: pp.name,
          subline: "La Selección",
          badge: "seleccion",
          imageUrl: mediaPublicUrl(pp.image_key),
          priceLabel: formatPrice(pp.price_cents, pp.currency),
        });
      }

      setItems(combined);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isEn]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (collection === "all") return items;
    return items.filter((it) => it.badge === collection);
  }, [items, collection]);

  return (
    <SafeAreaView style={styles.safe}>
      <MemberTopBar dark />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        bounces={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={GaleneColors.lunaSoft}
          />
        }
      >
        {/* Full-Bleed Midnight Hero: Title ABOVE Main Galene Half-Ring + Gold Subtitle on Solid #1F2340 */}
        <View style={styles.midnightHero}>
          <View style={styles.heroWrap}>
            <Text style={styles.heroKicker}>
              {isEn ? "ATELIER & CURATED" : "ATELIER Y SELECCIÓN"}
            </Text>
            <Text style={styles.title}>{isEn ? "Store" : "Tienda"}</Text>
          </View>

          <View style={styles.ringBandWrap}>
            <View style={styles.ringBox}>
              <View style={[styles.ringHorizonLine, styles.ringHorizonLeft]} />
              <Image
                source={require("@/assets/images/galene-ring.webp")}
                style={styles.ringBandImg}
                resizeMode="contain"
              />
              <View style={[styles.ringHorizonLine, styles.ringHorizonRight]} />
            </View>
          </View>

          <Text style={styles.lead}>
            {isEn
              ? "Made in Colombia and curated objects for the night."
              : "Hecho en Colombia y objetos elegidos para tu noche."}
          </Text>
        </View>

        {/* Smooth SVG Midnight -> Marfil Transition Band */}
        <FadeBand direction="midnight-to-marfil" height={40} />

        <View style={styles.bodyPad}>

        {/* Featured Latest Product Open Preview */}
        {items[0] ? (
          <Pressable
            onPress={() => router.push(`/product/${encodeURIComponent(items[0].id)}`)}
            style={({ pressed }) => [
              styles.featuredCard,
              pressed && { opacity: 0.85 },
            ]}
          >
            {items[0].imageUrl ? (
              <Image
                source={{ uri: items[0].imageUrl }}
                style={styles.featuredImg}
                resizeMode="cover"
              />
            ) : null}
            <View style={styles.featuredBody}>
              <Text style={styles.featuredKicker}>
                {items[0].badge === "atelier"
                  ? "GALENE ATELIER"
                  : items[0].badge === "paquete"
                    ? isEn
                      ? "NIGHT BUNDLE"
                      : "PAQUETE DE NOCHE"
                    : "LA SELECCIÓN"}
              </Text>
              <Text style={styles.featuredTitle}>{items[0].name}</Text>
              <Text style={styles.featuredSubline}>{items[0].subline}</Text>
              {!isIOS && items[0].priceLabel ? (
                <Text style={styles.featuredPrice}>{items[0].priceLabel}</Text>
              ) : null}
            </View>
          </Pressable>
        ) : null}

        <View style={styles.ddRow}>
          <FilterDropdown
            title={isEn ? "Collection" : "Colección"}
            value={collection}
            onChange={(v) => setCollection(v as "all" | CollectionBadge)}
            options={[
              { value: "all", label: isEn ? "All" : "Todo" },
              { value: "atelier", label: "Galene Atelier" },
              { value: "paquete", label: isEn ? "Bundles" : "Paquetes" },
              { value: "seleccion", label: "La Selección" },
            ]}
          />
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={GaleneColors.lunaDark} />
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {isEn
                ? "New pieces are coming soon."
                : "Próximamente nuevas piezas en la tienda."}
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {filtered.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => router.push(`/product/${encodeURIComponent(item.id)}`)}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
              >
                <View style={styles.mediaBox}>
                  {item.imageUrl ? (
                    <Image
                      source={{ uri: item.imageUrl }}
                      style={styles.productImg}
                      resizeMode="cover"
                    />
                  ) : null}
                  <View
                    style={[
                      styles.badgePill,
                      item.badge === "atelier"
                        ? styles.badgeAtelier
                        : styles.badgeLight,
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        item.badge === "atelier"
                          ? styles.badgeTextLight
                          : styles.badgeTextDark,
                      ]}
                    >
                      {item.badge === "atelier"
                        ? "GALENE ATELIER"
                        : item.badge === "paquete"
                          ? isEn
                            ? "BUNDLE"
                            : "PAQUETE"
                          : "LA SELECCIÓN"}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardBody}>
                  <Text style={styles.productName}>{item.name}</Text>
                  <Text style={styles.productSub}>{item.subline}</Text>
                  {!isIOS && item.priceLabel ? (
                    <View style={styles.priceRow}>
                      <Text style={styles.price}>{item.priceLabel}</Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            ))}
          </View>
        )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.noche,
  },
  scroll: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
  },
  content: {
    paddingBottom: 116,
    backgroundColor: GaleneColors.marfil,
  },
  bodyPad: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  midnightHero: {
    width: "100%",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 22,
    backgroundColor: GaleneColors.noche,
    alignItems: "center",
    overflow: "hidden",
  },
  heroWrap: {
    alignItems: "center",
    paddingTop: 4,
  },
  heroKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 10,
    letterSpacing: 2.2,
    textAlign: "center",
    marginBottom: 6,
  },
  title: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 40,
    lineHeight: 42,
    textAlign: "center",
  },
  lead: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.lunaSoft,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    maxWidth: 270,
  },
  ringBandWrap: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    marginBottom: 6,
  },
  ringBox: {
    position: "relative",
    width: 240,
    height: 140,
  },
  ringHorizonLine: {
    position: "absolute",
    bottom: 17.2,
    width: 400,
    height: 1.5,
    backgroundColor: GaleneColors.lunaSoft,
    opacity: 0.72,
  },
  ringHorizonLeft: {
    right: "84.4%",
  },
  ringHorizonRight: {
    left: "84.2%",
  },
  ringBandImg: {
    width: 240,
    height: 140,
    zIndex: 2,
  },
  featuredCard: {
    backgroundColor: GaleneColors.noche,
    borderRadius: 24,
    overflow: "hidden",
    marginBottom: 14,
  },
  featuredImg: {
    width: "100%",
    height: 150,
  },
  featuredBody: {
    padding: 18,
  },
  featuredKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 9.5,
    letterSpacing: 2,
    marginBottom: 6,
  },
  featuredTitle: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 24,
    lineHeight: 28,
  },
  featuredSubline: {
    marginTop: 6,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 13,
    lineHeight: 19,
  },
  featuredPrice: {
    marginTop: 10,
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 13.5,
  },
  ddRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 20,
    marginBottom: 22,
  },
  center: {
    paddingVertical: 56,
    alignItems: "center",
  },
  emptyCard: {
    backgroundColor: GaleneColors.marfilCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    padding: 28,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 14,
  },
  grid: {
    gap: 18,
  },
  card: {
    backgroundColor: GaleneColors.marfilCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    overflow: "hidden",
  },
  mediaBox: {
    height: 230,
    backgroundColor: GaleneColors.marfilSoft,
    position: "relative",
  },
  productImg: {
    width: "100%",
    height: "100%",
  },
  badgePill: {
    position: "absolute",
    top: 14,
    left: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  badgeAtelier: {
    backgroundColor: GaleneColors.noche,
  },
  badgeLight: {
    backgroundColor: "rgba(246, 241, 233, 0.92)",
  },
  badgeText: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 10,
    letterSpacing: 1.6,
  },
  badgeTextLight: {
    color: GaleneColors.marfil,
  },
  badgeTextDark: {
    color: GaleneColors.ink,
  },
  cardBody: {
    padding: 20,
  },
  productName: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.ink,
    fontSize: 25,
    lineHeight: 30,
  },
  productSub: {
    marginTop: 4,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 13.5,
  },
  priceRow: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: GaleneColors.marfilLine,
  },
  price: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.ink,
    fontSize: 16,
  },
});
