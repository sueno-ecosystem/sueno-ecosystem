import { Tabs } from "expo-router";
import { SymbolView } from "expo-symbols";
import React from "react";
import { GaleneColors } from "@/constants/theme";
import { useLocale } from "@/lib/i18n";

export default function TabLayout() {
  const { isEn } = useLocale();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: GaleneColors.nocheDeep },
        tabBarStyle: {
          backgroundColor: GaleneColors.surface,
          borderTopColor: GaleneColors.border,
          height: 82,
          paddingTop: 8,
          paddingBottom: 24,
        },
        tabBarActiveTintColor: GaleneColors.lunaSoft,
        tabBarInactiveTintColor: GaleneColors.brumaMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          letterSpacing: 0.4,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "4am",
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: "moon.stars", android: "nights_stay", web: "nights_stay" }}
              tintColor={color}
              size={22}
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
              name={{ ios: "book.closed", android: "menu_book", web: "book" }}
              tintColor={color}
              size={22}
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
              size={22}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="learn"
        options={{
          title: isEn ? "Learn" : "Aprende",
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: "sparkles", android: "auto_stories", web: "auto_stories" }}
              tintColor={color}
              size={22}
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
              size={22}
            />
          ),
        }}
      />
      {/* Hide legacy template route if still present */}
      <Tabs.Screen name="two" options={{ href: null }} />
    </Tabs>
  );
}
