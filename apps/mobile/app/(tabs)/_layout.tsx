import * as Haptics from "expo-haptics";
import { Tabs } from "expo-router";
import {
  BookOpenText,
  House,
  MoonStar,
  ShoppingBag,
  UserRound,
} from "lucide-react-native";
import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useLocale } from "@/lib/i18n";

type TabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

const VISIBLE_TABS = [
  { name: "index", labelEs: "Inicio", labelEn: "Home", Icon: House },
  { name: "journal", labelEs: "Diario", labelEn: "Journal", Icon: MoonStar },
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
}: TabBarProps & { isEn: boolean }) {
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 12);
  const activeRouteName = state.routes[state.index]?.name;
  const isNightTab = activeRouteName === "journal";

  return (
    <View
      pointerEvents="box-none"
      style={[styles.dockWrap, { bottom: bottomOffset }]}
    >
      <View
        style={[
          styles.dockPill,
          isNightTab ? styles.dockPillNight : styles.dockPillLight,
          webBlurStyle,
        ]}
      >
        {VISIBLE_TABS.map(({ name, labelEs, labelEn, Icon }) => {
          const routeIndex = state.routes.findIndex((r) => r.name === name);
          if (routeIndex === -1) return null;

          const route = state.routes[routeIndex];
          const focused = state.index === routeIndex;

          const color = focused
            ? isNightTab
              ? GaleneColors.lunaSoft
              : GaleneColors.ink
            : isNightTab
              ? GaleneColors.brumaMuted
              : "#7A8699";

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
                focused &&
                  (isNightTab
                    ? styles.tabItemActiveNight
                    : styles.tabItemActiveLight),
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
    </View>
  );
}

export default function TabLayout() {
  const { isEn } = useLocale();

  return (
    <Tabs
      tabBar={(props) => <FloatingPillTabBar {...props} isEn={isEn} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: GaleneColors.marfil },
      }}
    >
      <Tabs.Screen name="index" options={{ title: isEn ? "Home" : "Inicio" }} />
      <Tabs.Screen name="journal" options={{ title: isEn ? "Journal" : "Diario" }} />
      <Tabs.Screen
        name="community"
        options={{ title: isEn ? "Community" : "Comunidad" }}
      />
      <Tabs.Screen name="store" options={{ title: isEn ? "Store" : "Tienda" }} />
      <Tabs.Screen name="profile" options={{ title: isEn ? "Profile" : "Perfil" }} />
      <Tabs.Screen name="learn" options={{ href: null }} />
      <Tabs.Screen name="two" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  dockWrap: {
    position: "absolute",
    left: 16,
    right: 16,
    alignItems: "center",
  },
  dockPill: {
    width: "100%",
    maxWidth: 420,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    padding: 5,
    borderWidth: 1,
    elevation: 12,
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
