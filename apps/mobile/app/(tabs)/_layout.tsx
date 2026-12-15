import { Tabs } from "expo-router";
import { SymbolView } from "expo-symbols";
import React from "react";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useLocale } from "@/lib/i18n";

export default function TabLayout() {
  const { isEn } = useLocale();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: GaleneColors.marfil },
        tabBarStyle: {
          backgroundColor: GaleneColors.marfilCard,
          borderTopColor: GaleneColors.marfilLine,
          borderTopWidth: 1,
          height: 82,
          paddingTop: 10,
          paddingBottom: 24,
        },
        tabBarActiveTintColor: GaleneColors.ink,
        tabBarInactiveTintColor: GaleneColors.marea,
        tabBarLabelStyle: {
          fontFamily: GaleneFonts.sansMedium,
          fontSize: 10,
          letterSpacing: 0.9,
          textTransform: "uppercase",
          marginTop: 3,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: isEn ? "Home" : "Inicio",
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: "house", android: "home", web: "home" }}
              tintColor={color}
              size={20}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="journal"
        options={{
          title: isEn ? "Journal" : "Diario",
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: "book.closed", android: "menu_book", web: "menu_book" }}
              tintColor={color}
              size={20}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="community"
        options={{
          title: isEn ? "Community" : "Comunidad",
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: "bubble.left.and.bubble.right", android: "forum", web: "forum" }}
              tintColor={color}
              size={20}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="store"
        options={{
          title: isEn ? "Store" : "Tienda",
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: "bag", android: "shopping_bag", web: "shopping_bag" }}
              tintColor={color}
              size={20}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: isEn ? "Profile" : "Perfil",
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: "person.circle", android: "person", web: "person" }}
              tintColor={color}
              size={20}
            />
          ),
        }}
      />
      <Tabs.Screen name="learn" options={{ href: null }} />
      <Tabs.Screen name="two" options={{ href: null }} />
    </Tabs>
  );
}
