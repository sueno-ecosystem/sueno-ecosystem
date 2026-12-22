import { useRouter } from "expo-router";
import React, { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { GaleneColors } from "@/constants/theme";
import { useAuth } from "@/lib/auth";

export default function AuthCallbackScreen() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (user) {
      router.replace("/(tabs)");
      return;
    }
    const timer = setTimeout(() => {
      router.replace("/(tabs)");
    }, 1500);
    return () => clearTimeout(timer);
  }, [user, loading, router]);

  return (
    <View style={styles.root}>
      <ActivityIndicator color={GaleneColors.lunaSoft} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: GaleneColors.noche,
    alignItems: "center",
    justifyContent: "center",
  },
});
