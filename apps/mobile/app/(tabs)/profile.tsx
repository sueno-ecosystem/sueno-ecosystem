import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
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

  const handleDeleteAccountRequest = () => {
    Alert.alert(
      isEn ? "Delete account & cloud data" : "Eliminar cuenta y datos",
      isEn
        ? "This permanently removes your account and any synced cloud data. To complete deletion, confirm below or email hola@galenesleep.com."
        : "Esto elimina de forma permanente tu cuenta y datos sincronizados. Confirma abajo o escríbenos a hola@galenesleep.com.",
      [
        { text: isEn ? "Cancel" : "Cancelar", style: "cancel" },
        {
          text: isEn ? "Confirm delete" : "Sí, eliminar",
          style: "destructive",
          onPress: () => {
            signOut().catch(() => {});
          },
        },
      ]
    );
  };

  const initial = (user?.email?.trim()?.[0] ?? "G").toUpperCase();

  return (
    <SafeAreaView style={styles.safe}>
      {/* Custom Profile Top Bar: GALENE on left, Salir / Log out on right */}
      <View style={styles.profileTopBar}>
        <Text style={styles.brandWordmark}>GALENE</Text>
        {user ? (
          <Pressable
            onPress={() => signOut()}
            style={({ pressed }) => [styles.salirBtn, pressed && styles.pressed]}
          >
            <Text style={styles.salirText}>
              {isEn ? "Log out" : "Salir"}
            </Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => router.push("/sign-in")}
            style={({ pressed }) => [styles.salirBtn, pressed && styles.pressed]}
          >
            <Text style={styles.salirText}>
              {isEn ? "Sign in" : "Entrar"}
            </Text>
          </Pressable>
        )}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Centered Profile Circle + AJUSTES + Perfil */}
        <View style={styles.header}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarLetter}>{initial}</Text>
          </View>
          <Text style={styles.kicker}>
            {isEn ? "SETTINGS" : "AJUSTES"}
          </Text>
          <Text style={styles.title}>{isEn ? "Profile" : "Perfil"}</Text>
        </View>

        {/* Side-to-Side Secondary Ring Below Perfil */}
        <View style={styles.ringBandWrap}>
          <Image
            source={require("@/assets/images/galene-ring-top.webp")}
            style={styles.ringBandImg}
            resizeMode="cover"
          />
        </View>

        {/* Midnight Noche CUENTA Focal Card (no membership badge) */}
        <View style={styles.accountCard}>
          <Text style={styles.accountKicker}>{isEn ? "ACCOUNT" : "CUENTA"}</Text>
          {user ? (
            <>
              <Text style={styles.accountTitle}>{user.email}</Text>
              <Text style={styles.accountSub}>
                {isEn ? "Signed in to Galene" : "Sesión iniciada en Galene"}
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.accountTitle}>
                {isEn ? "Local mode" : "Modo local"}
              </Text>
              <Text style={styles.accountSub}>
                {isEn
                  ? "Your 4am Journal works offline right away. Sign in anytime."
                  : "Tu Diario de las 4am funciona sin cuenta desde ahora. Inicia sesión cuando quieras."}
              </Text>
              <Pressable
                onPress={() => router.push("/sign-in")}
                style={({ pressed }) => [
                  styles.accountCta,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.accountCtaText}>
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

        {/* Orders & Legal Links */}
        <View style={styles.section}>
          <Text style={styles.sectionKicker}>
            {isEn ? "ORDERS & LEGAL" : "PEDIDOS Y LEGAL"}
          </Text>

          <Pressable
            onPress={() => router.push("/orders")}
            style={({ pressed }) => [styles.navRow, pressed && styles.pressed]}
          >
            <Text style={styles.navRowText}>
              {isEn ? "My store orders" : "Mis pedidos de la tienda"}
            </Text>
            <Text style={styles.navRowArrow}>→</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/legal?kind=privacy")}
            style={({ pressed }) => [styles.navRow, pressed && styles.pressed]}
          >
            <Text style={styles.navRowText}>
              {isEn ? "Privacy policy" : "Política de privacidad"}
            </Text>
            <Text style={styles.navRowArrow}>→</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/legal?kind=terms")}
            style={({ pressed }) => [styles.navRow, pressed && styles.pressed]}
          >
            <Text style={styles.navRowText}>
              {isEn ? "Terms of use" : "Términos de uso"}
            </Text>
            <Text style={styles.navRowArrow}>→</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push("/welcome")}
            style={({ pressed }) => [
              styles.navRow,
              styles.navRowLast,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.navRowText}>
              {isEn ? "View welcome guide" : "Ver bienvenida"}
            </Text>
            <Text style={styles.navRowArrow}>→</Text>
          </Pressable>

          <Text style={[styles.muted, { marginTop: 12 }]}>
            {isEn
              ? "Support: hola@galenesleep.com"
              : "Soporte: hola@galenesleep.com"}
          </Text>
          <Text style={[styles.muted, { marginTop: 6 }]}>
            {isEn
              ? "Educational content only. Galene accompanies your nights and does not diagnose or replace medical care."
              : "Contenido educativo. Galene acompaña tus noches, no diagnostica ni sustituye atención médica."}
          </Text>
        </View>

        {user ? (
          <Pressable
            onPress={handleDeleteAccountRequest}
            style={({ pressed }) => [
              styles.deleteAccountBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.deleteAccountText}>
              {isEn ? "Delete account & cloud data" : "Eliminar cuenta y datos"}
            </Text>
          </Pressable>
        ) : null}

        <Text style={styles.footer}>GALENE · V1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
  },
  profileTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  brandWordmark: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.noche,
    fontSize: 16,
    letterSpacing: 5,
  },
  salirBtn: {
    backgroundColor: GaleneColors.noche,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  salirText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 11.5,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: GaleneColors.noche,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  avatarLetter: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.lunaSoft,
    fontSize: 22,
  },
  ringBandWrap: {
    width: "112%",
    alignSelf: "center",
    marginTop: 6,
    marginBottom: 20,
    overflow: "hidden",
  },
  ringBandImg: {
    width: "100%",
    height: 42,
  },
  accountCard: {
    backgroundColor: GaleneColors.noche,
    borderRadius: 24,
    padding: 18,
    marginBottom: 16,
  },
  accountKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 9.5,
    letterSpacing: 2,
    marginBottom: 4,
  },
  accountTitle: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 24,
    lineHeight: 28,
  },
  accountSub: {
    marginTop: 4,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 12.5,
    lineHeight: 18,
  },
  accountCta: {
    marginTop: 14,
    alignSelf: "flex-start",
    backgroundColor: GaleneColors.lunaSoft,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  accountCtaText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.noche,
    fontSize: 12,
  },
  deleteAccountBtn: {
    marginTop: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(154, 62, 62, 0.38)",
    backgroundColor: GaleneColors.marfilCard,
    paddingVertical: 12,
    alignItems: "center",
  },
  deleteAccountText: {
    fontFamily: GaleneFonts.sansMedium,
    color: "#9A3E3E",
    fontSize: 12.5,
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
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.marfilLine,
  },
  navRowLast: {
    borderBottomWidth: 0,
  },
  navRowText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.ink,
    fontSize: 14,
  },
  navRowArrow: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 15,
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
