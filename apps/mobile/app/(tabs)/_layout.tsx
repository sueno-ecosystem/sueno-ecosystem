import * as Haptics from "expo-haptics";
import { Tabs, useRouter } from "expo-router";
import {
  BookOpenText,
  House,
  MoonStar,
  Plus,
  ShoppingBag,
  UserRound,
  X,
} from "lucide-react-native";
import React, { useState } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BreathingModal } from "@/components/BreathingModal";
import { JournalComposerModal } from "@/components/JournalComposerModal";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useLocale } from "@/lib/i18n";
import { addJournalEntry } from "@/lib/journal";

type TabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

const VISIBLE_TABS = [
  { name: "index", labelEs: "Inicio", labelEn: "Home", Icon: House },
  { name: "community", labelEs: "Comunidad", labelEn: "Community", Icon: BookOpenText },
  { name: "store", labelEs: "Tienda", labelEn: "Store", Icon: ShoppingBag },
  { name: "profile", labelEs: "Perfil", labelEn: "Profile", Icon: UserRound },
] as const;

const webBlurStyle =
  Platform.OS === "web"
    ? ({ backdropFilter: "blur(20px)" } as Record<string, string>)
    : {};

function FloatingPillTabBar({
  state,
  emitter,
  navigateToTab,
  isEn,
  onOpenQuickMenu,
  quickMenuOpen,
}: TabBarProps & {
  isEn: boolean;
  onOpenQuickMenu: () => void;
  quickMenuOpen: boolean;
}) {
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 12);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.dockWrap, { bottom: bottomOffset }]}
    >
      <View style={styles.dockRow}>
        <View
          style={[
            styles.dockPill,
            styles.dockPillLight,
            webBlurStyle,
          ]}
        >
          {VISIBLE_TABS.map(({ name, labelEs, labelEn, Icon }) => {
            const routeIndex = state.routes.findIndex((r) => r.name === name);
            if (routeIndex === -1) return null;

            const route = state.routes[routeIndex];
            const focused = state.index === routeIndex;

            const color = focused ? GaleneColors.ink : "#7A8699";

            const onPress = () => {
              const event = emitter.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                if (Platform.OS !== "web") {
                  Haptics.selectionAsync().catch(() => {});
                }
                navigateToTab(route.key);
              }
            };

            const onLongPress = () => {
              emitter.emit({
                type: "tabLongPress",
                target: route.key,
              });
            };

            return (
              <Pressable
                key={route.key}
                accessibilityRole="button"
                accessibilityState={focused ? { selected: true } : {}}
                accessibilityLabel={isEn ? labelEn : labelEs}
                onPress={onPress}
                onLongPress={onLongPress}
                style={[
                  styles.tabItem,
                  focused && styles.tabItemActiveLight,
                ]}
              >
                <Icon
                  size={19}
                  color={color}
                  strokeWidth={focused ? 1.9 : 1.45}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    {
                      color,
                      fontFamily: focused
                        ? GaleneFonts.sansSemi
                        : GaleneFonts.sansMedium,
                    },
                  ]}
                >
                  {isEn ? labelEn : labelEs}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isEn ? "Quick rituals" : "Acciones rápidas"}
          onPress={() => {
            if (Platform.OS !== "web") {
              Haptics.selectionAsync().catch(() => {});
            }
            onOpenQuickMenu();
          }}
          style={styles.quickPlusBtn}
        >
          {quickMenuOpen ? (
            <X size={20} color={GaleneColors.marfil} strokeWidth={1.8} />
          ) : (
            <Plus size={21} color={GaleneColors.marfil} strokeWidth={1.8} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

export default function TabLayout() {
  const { isEn } = useLocale();
  const router = useRouter();
  const [quickOpen, setQuickOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [breathingOpen, setBreathingOpen] = useState(false);

  return (
    <>
      <Tabs
        tabBar={(props) => (
          <FloatingPillTabBar
            {...props}
            isEn={isEn}
            quickMenuOpen={quickOpen}
            onOpenQuickMenu={() => setQuickOpen((v) => !v)}
          />
        )}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: GaleneColors.marfil },
        }}
      >
        <Tabs.Screen name="index" options={{ title: isEn ? "Home" : "Inicio" }} />
        <Tabs.Screen
          name="community"
          options={{ title: isEn ? "Community" : "Comunidad" }}
        />
        <Tabs.Screen name="store" options={{ title: isEn ? "Store" : "Tienda" }} />
        <Tabs.Screen name="profile" options={{ title: isEn ? "Profile" : "Perfil" }} />
        <Tabs.Screen name="journal" options={{ href: null }} />
        <Tabs.Screen name="learn" options={{ href: null }} />
        <Tabs.Screen name="two" options={{ href: null }} />
      </Tabs>

      {/* Quick Actions Sub-Menu triggered by + */}
      <Modal
        visible={quickOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setQuickOpen(false)}
      >
        <Pressable
          style={styles.quickOverlay}
          onPress={() => setQuickOpen(false)}
        >
          <View style={styles.quickSheet}>
            <Text style={styles.quickKicker}>
              {isEn ? "QUICK RITUALS" : "ACCIONES RÁPIDAS"}
            </Text>

            <Pressable
              onPress={() => {
                setQuickOpen(false);
                setComposerOpen(true);
              }}
              style={styles.quickRow}
            >
              <View style={styles.quickIconCircle}>
                <MoonStar size={15} color={GaleneColors.lunaSoft} strokeWidth={1.7} />
              </View>
              <View style={styles.quickCopy}>
                <Text style={styles.quickTitle}>
                  {isEn ? "Write in 4am Journal" : "Escribir en el diario"}
                </Text>
                <Text style={styles.quickSub}>
                  {isEn ? "Private on this phone" : "Privado en este teléfono"}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => {
                setQuickOpen(false);
                setBreathingOpen(true);
              }}
              style={styles.quickRow}
            >
              <View style={styles.quickIconCircle}>
                <Text style={styles.quickBadgeText}>4·6</Text>
              </View>
              <View style={styles.quickCopy}>
                <Text style={styles.quickTitle}>
                  {isEn ? "Breathe 1 min" : "Respirar 1 min"}
                </Text>
                <Text style={styles.quickSub}>
                  {isEn ? "Slow your rhythm" : "Baja el ritmo del cuerpo"}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => {
                setQuickOpen(false);
                router.push("/(tabs)/community");
              }}
              style={styles.quickRow}
            >
              <View style={styles.quickIconCircle}>
                <Text style={styles.quickPlayIcon}>▶</Text>
              </View>
              <View style={styles.quickCopy}>
                <Text style={styles.quickTitle}>
                  {isEn ? "Listen to something calm" : "Escuchar algo en calma"}
                </Text>
                <Text style={styles.quickSub}>Podcast</Text>
              </View>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      <JournalComposerModal
        visible={composerOpen}
        onClose={() => setComposerOpen(false)}
        onSave={async (input) => {
          await addJournalEntry(input);
          setComposerOpen(false);
          router.push("/(tabs)/journal");
        }}
      />

      <BreathingModal
        visible={breathingOpen}
        onClose={() => setBreathingOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  dockWrap: {
    position: "absolute",
    left: 14,
    right: 14,
    alignItems: "center",
  },
  dockRow: {
    width: "100%",
    maxWidth: 440,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dockPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    padding: 5,
    borderWidth: 1,
    elevation: 12,
  },
  quickPlusBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: GaleneColors.noche,
    borderWidth: 1,
    borderColor: GaleneColors.lunaBorder,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#1F2340",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 12,
  },
  quickOverlay: {
    flex: 1,
    backgroundColor: "rgba(20, 23, 41, 0.36)",
    justifyContent: "flex-end",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingBottom: 92,
  },
  quickSheet: {
    width: 268,
    backgroundColor: GaleneColors.noche,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "rgba(233, 205, 146, 0.34)",
    padding: 12,
    gap: 8,
  },
  quickKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 9.5,
    letterSpacing: 2,
    paddingHorizontal: 6,
    paddingTop: 2,
    paddingBottom: 4,
  },
  quickRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    borderRadius: 14,
    backgroundColor: "rgba(246, 241, 233, 0.06)",
  },
  quickIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(233, 205, 146, 0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  quickBadgeText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 10,
  },
  quickPlayIcon: {
    color: GaleneColors.lunaSoft,
    fontSize: 11,
    marginLeft: 1,
  },
  quickCopy: {
    flex: 1,
  },
  quickTitle: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 13,
  },
  quickSub: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 10.5,
    marginTop: 1,
  },
  dockPillLight: {
    backgroundColor: "rgba(251, 248, 243, 0.94)",
    borderColor: "rgba(31, 35, 64, 0.09)",
    shadowColor: "#1F2340",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 22,
  },
  dockPillNight: {
    backgroundColor: "rgba(24, 27, 51, 0.94)",
    borderColor: "rgba(246, 241, 233, 0.14)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 22,
  },
  tabItem: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  tabItemActiveLight: {
    backgroundColor: "rgba(31, 35, 64, 0.09)",
  },
  tabItemActiveNight: {
    backgroundColor: "rgba(246, 241, 233, 0.13)",
  },
  tabLabel: {
    fontSize: 10,
    marginTop: 3,
  },
});
