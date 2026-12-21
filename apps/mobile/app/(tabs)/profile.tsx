import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { MemberTopBar } from "@/components/MemberTopBar";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";
import {
  clearAllLocalJournalEntries,
  loadJournalEntries,
} from "@/lib/journal";
import { getSupabase } from "@/lib/supabase";

export default function ProfileScreen() {
  const { locale, isEn, setLocale } = useLocale();
  const { user, signOut } = useAuth();
  const router = useRouter();
  const [localCount, setLocalCount] = useState(0);
  const [tagsConsent, setTagsConsent] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);

  const refresh = useCallback(() => {
    loadJournalEntries()
      .then((list) => setLocalCount(list.length))
      .catch(() => {});

    const supabase = getSupabase();
    if (supabase && user) {
      supabase
        .from("profiles")
        .select("tags_sync_consent")
        .eq("id", user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data) setTagsConsent(Boolean(data.tags_sync_consent));
        });
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  // Hard Rule #5: Tag sync requires explicit profiles.tags_sync_consent = true
  const handleToggleConsent = async (next: boolean) => {
    setTagsConsent(next);
    const supabase = getSupabase();
    if (!supabase || !user) return;
    setSavingConsent(true);
    try {
      await supabase
        .from("profiles")
        .update({ tags_sync_consent: next })
        .eq("id", user.id);
    } finally {
      setSavingConsent(false);
    }
  };

  const handleClearJournal = () => {
    Alert.alert(
      isEn ? "Clear local journal" : "Borrar diario local",
      isEn
        ? "This permanently deletes all journal entries saved on this phone."
        : "Esto elimina de forma permanente todas las notas guardadas en este teléfono.",
      [
        { text: isEn ? "Cancel" : "Cancelar", style: "cancel" },
        {
          text: isEn ? "Delete all" : "Borrar todo",
          style: "destructive",
          onPress: () => {
            clearAllLocalJournalEntries()
              .then(() => setLocalCount(0))
              .catch(() => {});
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <MemberTopBar />
      <View style={styles.header}>
        <Text style={styles.kicker}>
          {isEn ? "SETTINGS" : "AJUSTES"}
        </Text>
        <Text style={styles.title}>{isEn ? "Profile" : "Perfil"}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Account — Hard Rule #6: no prices, purchase buttons, or website links */}
        <View style={styles.section}>
          <Text style={styles.sectionKicker}>{isEn ? "ACCOUNT" : "CUENTA"}</Text>
          {user ? (
            <>
              <Text style={styles.sectionTitle}>{user.email}</Text>
              <Text style={styles.muted}>
                {isEn ? "Signed in to Galene" : "Sesión iniciada en Galene"}
              </Text>
              <Pressable
                onPress={() => signOut()}
                style={({ pressed }) => [
                  styles.pillBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.pillBtnOutlineText}>
                  {isEn ? "Sign out" : "Cerrar sesión"}
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.sectionTitle}>
                {isEn ? "Local mode" : "Modo local"}
              </Text>
              <Text style={styles.muted}>
                {isEn
                  ? "Your 4am Journal works offline right away. Sign in anytime."
                  : "Tu Diario de las 4am funciona sin cuenta desde ahora. Inicia sesión cuando quieras."}
              </Text>
              <Pressable
                onPress={() => router.push("/sign-in")}
                style={({ pressed }) => [
                  styles.pillBtnGold,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.pillBtnText}>
                  {isEn ? "Sign in with email" : "Entrar con correo"}
                </Text>
              </Pressable>
            </>
          )}
        </View>

        {/* Language */}
        <View style={styles.section}>
          <Text style={styles.sectionKicker}>
            {isEn ? "LANGUAGE" : "IDIOMA"}
          </Text>
          <View style={styles.langRow}>
            <Pressable
              onPress={() => setLocale("es")}
              style={[styles.langBtn, locale === "es" && styles.langBtnActive]}
            >
              <Text
                style={[
                  styles.langText,
                  locale === "es" && styles.langTextActive,
                ]}
              >
                Español
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setLocale("en")}
              style={[styles.langBtn, locale === "en" && styles.langBtnActive]}
            >
              <Text
                style={[
                  styles.langText,
                  locale === "en" && styles.langTextActive,
                ]}
              >
                English
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Journal Privacy */}
        <View style={styles.section}>
          <Text style={styles.sectionKicker}>
            {isEn ? "JOURNAL PRIVACY" : "PRIVACIDAD DEL DIARIO"}
          </Text>
          <Text style={styles.sectionTitle}>
            {isEn
              ? `${localCount} ${localCount === 1 ? "entry" : "entries"} on this phone`
              : `${localCount} ${localCount === 1 ? "entrada" : "entradas"} en este teléfono`}
          </Text>
          <Text style={styles.muted}>
            {isEn
              ? "Your journal text never leaves your device. We never store or read what you write."
              : "El texto de tu diario nunca sale de tu dispositivo. Nunca guardamos ni leemos lo que escribes."}
          </Text>

          {user && (
            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={styles.switchTitle}>
                  {isEn
                    ? "Sync anonymous trigger tags"
                    : "Sincronizar etiquetas anónimas"}
                </Text>
                <Text style={styles.switchSub}>
                  {isEn
                    ? "Optional. Only trigger tags — never journal text."
                    : "Opcional. Solo etiquetas — nunca texto del diario."}
                </Text>
              </View>
              <Switch
                value={tagsConsent}
                disabled={savingConsent}
                onValueChange={handleToggleConsent}
                trackColor={{
                  false: GaleneColors.nocheDeep,
                  true: GaleneColors.luna,
                }}
                thumbColor={GaleneColors.marfil}
              />
            </View>
          )}

          {localCount > 0 && (
            <Pressable
              onPress={handleClearJournal}
              style={({ pressed }) => [
                styles.dangerBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.dangerText}>
                {isEn ? "Delete local journal" : "Borrar diario de este teléfono"}
              </Text>
            </Pressable>
          )}
        </View>

        <Text style={styles.footer}>
          {isEn
            ? "Galene · A long life is built night by night."
            : "Galene · Una vida larga se construye noche a noche."}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 18,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.marfilLine,
  },
  kicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaDark,
    fontSize: 9.5,
    letterSpacing: 2.2,
    marginBottom: 4,
    textAlign: "center",
  },
  title: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.ink,
    fontSize: 36,
    lineHeight: 39,
    textAlign: "center",
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 24,
    paddingBottom: 116,
  },
  section: {
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.marfilLine,
  },
  sectionKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaDark,
    fontSize: 10,
    letterSpacing: 2.2,
    marginBottom: 8,
  },
  sectionTitle: {
    fontFamily: GaleneFonts.serifMedium,
    color: GaleneColors.ink,
    fontSize: 24,
    lineHeight: 29,
  },
  muted: {
    marginTop: 6,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 13.5,
    lineHeight: 20,
  },
  pillBtnGold: {
    marginTop: 18,
    alignSelf: "flex-start",
    backgroundColor: GaleneColors.noche,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 999,
  },
  pillBtn: {
    marginTop: 18,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: GaleneColors.noche,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 999,
  },
  pillBtnText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 13,
  },
  pillBtnOutlineText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.ink,
    fontSize: 13,
  },
  langRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
  },
  langBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    backgroundColor: GaleneColors.marfilCard,
    alignItems: "center",
  },
  langBtnActive: {
    borderColor: GaleneColors.noche,
    backgroundColor: GaleneColors.noche,
  },
  langText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 13.5,
  },
  langTextActive: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
  },
  switchRow: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: GaleneColors.marfilLine,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  switchCopy: {
    flex: 1,
  },
  switchTitle: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.ink,
    fontSize: 14,
  },
  switchSub: {
    marginTop: 3,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 12,
    lineHeight: 17,
  },
  dangerBtn: {
    marginTop: 18,
    alignSelf: "flex-start",
    backgroundColor: GaleneColors.dangerSoft,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
  },
  dangerText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.dangerText,
    fontSize: 12.5,
  },
  pressed: {
    opacity: 0.72,
  },
  footer: {
    marginTop: 28,
    textAlign: "center",
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.marea,
    fontSize: 15,
  },
});
