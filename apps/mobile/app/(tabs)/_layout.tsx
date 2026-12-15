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
        sceneStyle: { backgroundColor: GaleneColors.noche },
        tabBarStyle: {
          backgroundColor: GaleneColors.nocheDeep,
          borderTopColor: GaleneColors.hairline,
          borderTopWidth: 1,
          height: 82,
          paddingTop: 10,
          paddingBottom: 24,
        },
        tabBarActiveTintColor: GaleneColors.lunaSoft,
        tabBarInactiveTintColor: GaleneColors.brumaMuted,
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
          title: "4am",
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: "moon.stars", android: "nights_stay", web: "nights_stay" }}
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
        name="learn"
        options={{
          title: isEn ? "Learn" : "Aprende",
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: "sparkles", android: "auto_stories", web: "auto_stories" }}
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
      <Tabs.Screen name="two" options={{ href: null }} />
    </Tabs>
  );
}
