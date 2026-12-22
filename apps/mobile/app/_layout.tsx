import {
  CormorantGaramond_400Regular,
  CormorantGaramond_400Regular_Italic,
  CormorantGaramond_500Medium,
} from "@expo-google-fonts/cormorant-garamond";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from "@expo-google-fonts/inter";
import { useFonts } from "expo-font";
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
    background: GaleneColors.noche,
    card: GaleneColors.nocheDeep,
    text: GaleneColors.marfil,
    border: GaleneColors.hairline,
    notification: GaleneColors.luna,
  },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    CormorantGaramond_400Regular,
    CormorantGaramond_500Medium,
    CormorantGaramond_400Regular_Italic,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <LocaleProvider>
      <AuthProvider>
        <ThemeProvider value={GaleneNavTheme}>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: GaleneColors.noche },
              headerTintColor: GaleneColors.marfil,
              headerShadowVisible: false,
              contentStyle: { backgroundColor: GaleneColors.noche },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="sign-in"
              options={{
                presentation: "modal",
                headerShown: false,
                contentStyle: { backgroundColor: GaleneColors.noche },
              }}
            />
            <Stack.Screen
              name="post/[slug]"
              options={{
                title: "",
                headerBackTitle: "",
                headerStyle: { backgroundColor: GaleneColors.marfil },
                headerTintColor: GaleneColors.ink,
                contentStyle: { backgroundColor: GaleneColors.marfil },
              }}
            />
            <Stack.Screen
              name="product/[slug]"
              options={{
                headerShown: false,
                contentStyle: { backgroundColor: GaleneColors.marfil },
              }}
            />
            <Stack.Screen
              name="orders"
              options={{
                headerShown: false,
                contentStyle: { backgroundColor: GaleneColors.marfil },
              }}
            />
            <Stack.Screen
              name="welcome"
              options={{
                headerShown: false,
                contentStyle: { backgroundColor: GaleneColors.noche },
              }}
            />
            <Stack.Screen
              name="legal"
              options={{
                headerShown: false,
                contentStyle: { backgroundColor: GaleneColors.marfil },
              }}
            />
            <Stack.Screen
              name="auth/callback"
              options={{
                headerShown: false,
                contentStyle: { backgroundColor: GaleneColors.noche },
              }}
            />
          </Stack>
        </ThemeProvider>
      </AuthProvider>
    </LocaleProvider>
  );
}
