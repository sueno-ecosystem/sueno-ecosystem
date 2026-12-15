import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import "react-native-reanimated";
import { GaleneColors } from "@/constants/theme";
import { AuthProvider } from "@/lib/auth";
import { LocaleProvider } from "@/lib/i18n";

export { ErrorBoundary } from "expo-router";

export const unstable_settings = {
  anchor: "(tabs)",
};

SplashScreen.preventAutoHideAsync().catch(() => {});

const GaleneNavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: GaleneColors.luna,
    background: GaleneColors.nocheDeep,
    card: GaleneColors.surface,
    text: GaleneColors.marfil,
    border: GaleneColors.border,
    notification: GaleneColors.luna,
  },
};

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <LocaleProvider>
      <AuthProvider>
        <ThemeProvider value={GaleneNavTheme}>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: GaleneColors.nocheDeep },
              headerTintColor: GaleneColors.marfil,
              headerShadowVisible: false,
              contentStyle: { backgroundColor: GaleneColors.nocheDeep },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="sign-in"
              options={{
                presentation: "modal",
                title: "",
                headerStyle: { backgroundColor: GaleneColors.nocheDeep },
              }}
            />
            <Stack.Screen
              name="post/[slug]"
              options={{
                title: "",
                headerBackTitle: "",
              }}
            />
          </Stack>
        </ThemeProvider>
      </AuthProvider>
    </LocaleProvider>
  );
}
