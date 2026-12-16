import { useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";

export function MemberTopBar({ dark = false }: { dark?: boolean }) {
  const { locale, setLocale } = useLocale();
  const { user } = useAuth();
  const router = useRouter();

  const firstName =
    (user?.user_metadata?.first_name as string | undefined)?.trim() ||
    (user?.user_metadata?.full_name as string | undefined)?.split(" ")[0] ||
    null;
  const initial = (firstName?.[0] || user?.email?.[0] || "G").toUpperCase();

  return (
    <View style={[styles.header, dark && styles.headerDark]}>
      <Text style={[styles.wordmark, dark && styles.wordmarkDark]}>GALENE</Text>
      <View style={styles.right}>
        <Pressable
          onPress={() => setLocale(locale === "es" ? "en" : "es")}
          style={[styles.localePill, dark && styles.localePillDark]}
        >
          <Text style={[styles.localeText, dark && styles.localeTextDark]}>
            {locale === "es" ? "ES" : "EN"}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => router.push("/(tabs)/profile")}
          style={[styles.avatarCircle, dark && styles.avatarCircleDark]}
        >
          <Text style={[styles.avatarLetter, dark && styles.avatarLetterDark]}>
            {initial}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: GaleneColors.marfil,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.marfilLine,
  },
  headerDark: {
    backgroundColor: GaleneColors.noche,
    borderBottomColor: GaleneColors.hairline,
  },
  wordmark: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.ink,
    fontSize: 19,
    letterSpacing: 6.5,
  },
  wordmarkDark: {
    color: GaleneColors.marfil,
  },
  right: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  localePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    backgroundColor: GaleneColors.marfilCard,
  },
  localePillDark: {
    borderColor: GaleneColors.hairlineStrong,
    backgroundColor: GaleneColors.nocheDeep,
  },
  localeText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.ink,
    fontSize: 11,
    letterSpacing: 1,
  },
  localeTextDark: {
    color: GaleneColors.marfil,
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: GaleneColors.noche,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarCircleDark: {
    backgroundColor: GaleneColors.marfil,
  },
  avatarLetter: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.marfil,
    fontSize: 15,
  },
  avatarLetterDark: {
    color: GaleneColors.noche,
  },
});
