import { Tabs } from "expo-router";
import {
  BookOpenText,
  House,
  MoonStar,
  ShoppingBag,
  UserRound,
} from "lucide-react-native";
import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useLocale } from "@/lib/i18n";

function TabIconWrap({
  focused,
  children,
}: {
  focused: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.iconWrap}>
      {children}
      {focused ? <View style={styles.activeDot} /> : null}
    </View>
  );
}

export default function TabLayout() {
  const { isEn } = useLocale();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 10);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: GaleneColors.marfil },
        tabBarStyle: {
          backgroundColor: GaleneColors.marfilCard,
          borderTopColor: GaleneColors.marfilLine,
          borderTopWidth: 1,
          height: 60 + bottomPad,
          paddingTop: 8,
          paddingBottom: bottomPad,
        },
        tabBarActiveTintColor: GaleneColors.ink,
        tabBarInactiveTintColor: "#7E8B9B",
        tabBarLabelStyle: {
          fontFamily: GaleneFonts.sansMedium,
          fontSize: 10.5,
          letterSpacing: 0.15,
          marginTop: 4,
        },
        tabBarItemStyle: {
          paddingHorizontal: 0,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: isEn ? "Home" : "Inicio",
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <House size={20} color={color} strokeWidth={focused ? 1.85 : 1.45} />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="journal"
        options={{
          title: isEn ? "Journal" : "Diario",
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <MoonStar size={20} color={color} strokeWidth={focused ? 1.85 : 1.45} />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="community"
        options={{
          title: isEn ? "Community" : "Comunidad",
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <BookOpenText size={20} color={color} strokeWidth={focused ? 1.85 : 1.45} />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="store"
        options={{
          title: isEn ? "Store" : "Tienda",
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <ShoppingBag size={20} color={color} strokeWidth={focused ? 1.85 : 1.45} />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: isEn ? "Profile" : "Perfil",
          tabBarIcon: ({ color, focused }) => (
            <TabIconWrap focused={focused}>
              <UserRound size={20} color={color} strokeWidth={focused ? 1.85 : 1.45} />
            </TabIconWrap>
          ),
        }}
      />
      <Tabs.Screen name="learn" options={{ href: null }} />
      <Tabs.Screen name="two" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  activeDot: {
    position: "absolute",
    top: -6,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: GaleneColors.luna,
  },
});
