import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";
import { getSupabase } from "@/lib/supabase";

interface OrderRow {
  id: string;
  created_at: string;
  status: string;
}

function formatDate(iso: string, isEn: boolean): string {
  try {
    return new Intl.DateTimeFormat(isEn ? "en-US" : "es-CO", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export default function OrdersScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { isEn } = useLocale();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      const supabase = getSupabase();
      if (!supabase || !user) {
        if (active) setLoading(false);
        return;
      }
      try {
        const { data } = await supabase
          .from("store_orders")
          .select("id, created_at, status")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(30);
        if (active && data) {
          setOrders(data);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user]);

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar: Circular Back Arrow + Centered PERFIL */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          accessibilityLabel={isEn ? "Back" : "Volver"}
          style={({ pressed }) => [styles.backCircle, pressed && styles.pressed]}
        >
          <Text style={styles.backArrow}>←</Text>
        </Pressable>
        <Text style={styles.topLabel}>{isEn ? "PROFILE" : "PERFIL"}</Text>
        <View style={styles.topSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.kicker}>
            {isEn ? "STORE HISTORY" : "HISTORIAL DE TIENDA"}
          </Text>
          <Text style={styles.title}>
            {isEn ? "My orders" : "Mis pedidos"}
          </Text>
        </View>

        <View style={styles.ringBandWrap}>
          <Image
            source={require("@/assets/images/galene-ring-top.webp")}
            style={styles.ringBandImg}
            resizeMode="cover"
          />
        </View>

        <View style={styles.bodyPad}>
          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={GaleneColors.lunaDark} />
            </View>
          ) : !user ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                {isEn ? "Sign in to see your orders" : "Entra para ver tus pedidos"}
              </Text>
              <Text style={styles.emptyText}>
                {isEn
                  ? "Orders placed with your email appear here automatically."
                  : "Los pedidos hechos con tu correo aparecen aquí automáticamente."}
              </Text>
              <Pressable
                onPress={() => router.push("/sign-in")}
                style={({ pressed }) => [styles.ctaBtn, pressed && styles.pressed]}
              >
                <Text style={styles.ctaText}>
                  {isEn ? "Sign in" : "Entrar"}
                </Text>
              </Pressable>
            </View>
          ) : orders.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                {isEn ? "No orders yet" : "Aún no tienes pedidos"}
              </Text>
              <Text style={styles.emptyText}>
                {isEn
                  ? "When you order from Galene Atelier or La Selección, you can follow the status here."
                  : "Cuando hagas un pedido en Galene Atelier o La Selección, podrás seguirlo desde aquí."}
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {orders.map((order) => (
                <View key={order.id} style={styles.orderCard}>
                  <View style={styles.orderTop}>
                    <Text style={styles.orderId}>
                      #{order.id.slice(0, 8).toUpperCase()}
                    </Text>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusText}>
                        {order.status === "paid"
                          ? isEn
                            ? "Confirmed"
                            : "Confirmado"
                          : order.status}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.orderDate}>
                    {formatDate(order.created_at, isEn)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Inverse Marfil-to-Midnight Bottom Footer with Main Galene Half-Ring */}
        <View style={styles.fadeToMidnight} />
        <View style={styles.midnightFooter}>
          <View style={styles.ringBox}>
            <View style={[styles.ringHorizonLine, styles.ringHorizonLeft]} />
            <Image
              source={require("@/assets/images/galene-ring.webp")}
              style={styles.mainRingImg}
              resizeMode="contain"
            />
            <View style={[styles.ringHorizonLine, styles.ringHorizonRight]} />
          </View>
          <Text style={styles.footerNote}>
            {isEn
              ? "Questions about an order? Write to hola@galenesleep.com"
              : "¿Dudas con un pedido? Escríbenos a hola@galenesleep.com"}
          </Text>
        </View>
      </ScrollView>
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
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingTop: 10,
  },
  header: {
    alignItems: "center",
    paddingHorizontal: 20,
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
    fontSize: 38,
    lineHeight: 42,
    color: GaleneColors.noche,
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
  bodyPad: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    flex: 1,
  },
  center: {
    paddingVertical: 40,
    alignItems: "center",
  },
  emptyCard: {
    borderRadius: 22,
    backgroundColor: "#FBF8F3",
    borderWidth: 1,
    borderColor: "rgba(31, 35, 64, 0.09)",
    padding: 24,
    alignItems: "center",
  },
  emptyTitle: {
    fontFamily: GaleneFonts.serif,
    fontSize: 24,
    color: GaleneColors.noche,
    textAlign: "center",
  },
  emptyText: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: GaleneColors.marea,
    textAlign: "center",
    maxWidth: 280,
  },
  ctaBtn: {
    marginTop: 18,
    backgroundColor: GaleneColors.noche,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
  },
  ctaText: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 13,
    color: GaleneColors.marfil,
  },
  list: {
    gap: 12,
  },
  orderCard: {
    borderRadius: 18,
    backgroundColor: "#FBF8F3",
    borderWidth: 1,
    borderColor: "rgba(31, 35, 64, 0.09)",
    padding: 16,
  },
  orderTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  orderId: {
    fontFamily: GaleneFonts.serif,
    fontSize: 20,
    color: GaleneColors.noche,
  },
  statusPill: {
    backgroundColor: "rgba(31, 35, 64, 0.08)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusText: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 11,
    color: GaleneColors.noche,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  orderDate: {
    marginTop: 6,
    fontFamily: GaleneFonts.sans,
    fontSize: 12.5,
    color: GaleneColors.marea,
  },
  fadeToMidnight: {
    height: 28,
    backgroundColor: "rgba(31, 35, 64, 0.14)",
  },
  midnightFooter: {
    backgroundColor: GaleneColors.noche,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 42,
    alignItems: "center",
    overflow: "hidden",
  },
  ringBox: {
    position: "relative",
    width: 220,
    height: 110,
    alignItems: "center",
    justifyContent: "center",
  },
  mainRingImg: {
    width: 220,
    height: 110,
    zIndex: 2,
  },
  ringHorizonLine: {
    position: "absolute",
    bottom: "12.3%",
    height: 1,
    width: 220,
    backgroundColor: "rgba(233, 205, 146, 0.45)",
    zIndex: 1,
  },
  ringHorizonLeft: {
    right: "84.4%",
  },
  ringHorizonRight: {
    left: "84.2%",
  },
  footerNote: {
    marginTop: 12,
    fontFamily: GaleneFonts.sans,
    fontSize: 12.5,
    lineHeight: 19,
    color: GaleneColors.lunaSoft,
    textAlign: "center",
    maxWidth: 260,
  },
  pressed: {
    opacity: 0.72,
  },
});
