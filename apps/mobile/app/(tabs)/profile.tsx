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
import { GaleneColors } from "@/constants/theme";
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
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>{isEn ? "Profile" : "Perfil"}</Text>

        {/* Account card — Hard Rule #6: no prices, purchase buttons, or website links */}
        <View style={styles.card}>
          <Text style={styles.kicker}>{isEn ? "ACCOUNT" : "CUENTA"}</Text>
          {user ? (
            <>
              <Text style={styles.email}>{user.email}</Text>
              <Text style={styles.muted}>
                {isEn
                  ? "Signed in to Galene"
                  : "Sesión iniciada en Galene"}
              </Text>
              <Pressable
                onPress={() => signOut()}
                style={({ pressed }) => [
                  styles.outlineBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.outlineBtnText}>
                  {isEn ? "Sign out" : "Cerrar sesión"}
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.cardHeading}>
                {isEn ? "Using local mode" : "Usando modo local"}
              </Text>
              <Text style={styles.muted}>
                {isEn
                  ? "Your 4am Journal works offline right away. Sign in anytime to access your account."
                  : "Tu Diario de las 4am funciona sin cuenta desde ahora. Inicia sesión cuando quieras."}
              </Text>
              <Pressable
                onPress={() => router.push("/sign-in")}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.primaryBtnText}>
                  {isEn ? "Sign in" : "Entrar con correo"}
                </Text>
              </Pressable>
            </>
          )}
        </View>

        {/* Language selector */}
        <View style={styles.card}>
          <Text style={styles.kicker}>{isEn ? "LANGUAGE" : "IDIOMA"}</Text>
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
        <View style={styles.card}>
          <Text style={styles.kicker}>
            {isEn ? "JOURNAL PRIVACY" : "PRIVACIDAD DEL DIARIO"}
          </Text>
          <Text style={styles.cardHeading}>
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
                    : "Opcional. Solo etiquetas de detonantes — nunca texto del diario."}
                </Text>
              </View>
              <Switch
                value={tagsConsent}
                disabled={savingConsent}
                onValueChange={handleToggleConsent}
                trackColor={{
                  false: GaleneColors.surfaceElevated,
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
    backgroundColor: GaleneColors.nocheDeep,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 40,
    gap: 14,
  },
  title: {
    color: GaleneColors.marfil,
    fontSize: 22,
    fontWeight: "500",
    marginBottom: 4,
  },
  card: {
    backgroundColor: GaleneColors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: GaleneColors.border,
    padding: 18,
  },
  kicker: {
    color: GaleneColors.lunaSoft,
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 1.6,
    marginBottom: 8,
  },
  cardHeading: {
    color: GaleneColors.marfil,
    fontSize: 17,
    fontWeight: "500",
  },
  email: {
    color: GaleneColors.marfil,
    fontSize: 16,
    fontWeight: "500",
  },
  muted: {
    marginTop: 6,
    color: GaleneColors.brumaMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  primaryBtn: {
    marginTop: 16,
    backgroundColor: GaleneColors.marfil,
    paddingVertical: 12,
    borderRadius: 999,
    alignItems: "center",
  },
  primaryBtnText: {
    color: GaleneColors.nocheDeep,
    fontSize: 14,
    fontWeight: "600",
  },
  outlineBtn: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: GaleneColors.borderStrong,
    paddingVertical: 11,
    borderRadius: 999,
    alignItems: "center",
  },
  outlineBtnText: {
    color: GaleneColors.marfil,
    fontSize: 13,
    fontWeight: "500",
  },
  langRow: {
    flexDirection: "row",
    gap: 10,
  },
  langBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: GaleneColors.border,
    alignItems: "center",
  },
  langBtnActive: {
    borderColor: GaleneColors.luna,
    backgroundColor: GaleneColors.lunaGlow,
  },
  langText: {
    color: GaleneColors.bruma,
    fontSize: 14,
  },
  langTextActive: {
    color: GaleneColors.marfil,
    fontWeight: "600",
  },
  switchRow: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: GaleneColors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  switchCopy: {
    flex: 1,
  },
  switchTitle: {
    color: GaleneColors.marfil,
    fontSize: 14,
    fontWeight: "500",
  },
  switchSub: {
    marginTop: 2,
    color: GaleneColors.brumaMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  dangerBtn: {
    marginTop: 16,
    backgroundColor: GaleneColors.dangerSoft,
    paddingVertical: 11,
    borderRadius: 14,
    alignItems: "center",
  },
  dangerText: {
    color: GaleneColors.dangerText,
    fontSize: 13,
    fontWeight: "500",
  },
  pressed: {
    opacity: 0.78,
  },
  footer: {
    marginTop: 14,
    textAlign: "center",
    color: GaleneColors.brumaMuted,
    fontSize: 12,
  },
});
