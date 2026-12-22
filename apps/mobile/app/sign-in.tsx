import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { GaleneColors, GaleneFonts, webNoOutline } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";

export default function SignInModal() {
  const { isEn } = useLocale();
  const { sendMagicLink, configured } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [focused, setFocused] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    setSending(true);
    try {
      const res = await sendMagicLink(email);
      if (res.ok) {
        setSent(true);
      } else {
        setError(
          res.error ??
            (isEn ? "Could not send link." : "No se pudo enviar el enlace.")
        );
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Midnight Top Hero (matches mockup Sign In) */}
          <View style={styles.midnightHero}>
            <View style={styles.topBar}>
              <Text style={styles.wordmark}>GALENE</Text>
              <Pressable onPress={() => router.back()}>
                <Text style={styles.skipText}>{isEn ? "Skip" : "Omitir"}</Text>
              </Pressable>
            </View>

            <View style={styles.heroCenter}>
              <Text style={styles.heroKicker}>GALENE</Text>
              <Text style={styles.title}>{isEn ? "Sign in" : "Entrar"}</Text>

              <View style={styles.mainRingWrap}>
                <View style={styles.mainRingBox}>
                  <View style={[styles.horizonLine, styles.horizonLeft]} />
                  <Image
                    source={require("@/assets/images/galene-ring.webp")}
                    style={styles.mainRingImg}
                    resizeMode="contain"
                  />
                  <View style={[styles.horizonLine, styles.horizonRight]} />
                </View>
              </View>

              <Text style={styles.subtitle}>
                {isEn
                  ? "Save your tags, comments, and store orders with your email."
                  : "Guarda tus etiquetas, comentarios y pedidos con tu correo."}
              </Text>
            </View>
          </View>

          {/* Dedicated Text-Free Transition Band to Marfil */}
          <View style={styles.fadeBand} />

          {/* Marfil Body */}
          <View style={styles.body}>
            {sent ? (
              <View style={styles.sentCard}>
                <Text style={styles.sentKicker}>
                  {isEn ? "MAGIC LINK SENT" : "ENLACE ENVIADO"}
                </Text>
                <Text style={styles.sentTitle}>
                  {isEn ? "Check your inbox." : "Revisa tu correo."}
                </Text>
                <Text style={styles.sentSub}>
                  {isEn
                    ? `We sent a sign-in link to ${email.trim()}. Open it on this phone to continue.`
                    : `Enviamos un enlace de entrada a ${email.trim()}. Ábrelo en este teléfono para continuar.`}
                </Text>
                <Pressable onPress={() => router.back()} style={styles.outlineBtn}>
                  <Text style={styles.outlineText}>
                    {isEn ? "Back" : "Volver"}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.formCard}>
                {!configured && (
                  <Text style={styles.warn}>
                    {isEn
                      ? "Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in apps/mobile/.env to enable sign-in."
                      : "Agrega EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY en apps/mobile/.env para activar el inicio de sesión."}
                  </Text>
                )}
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  placeholder={isEn ? "you@email.com" : "tu@correo.com"}
                  placeholderTextColor={GaleneColors.marea}
                  selectionColor={GaleneColors.lunaDark}
                  style={[styles.input, focused && styles.inputFocused, webNoOutline]}
                />
                {error ? <Text style={styles.error}>{error}</Text> : null}

                <Pressable
                  onPress={handleSubmit}
                  disabled={!email.trim() || sending || !configured}
                  style={({ pressed }) => [
                    styles.submitBtn,
                    (!email.trim() || sending || !configured) && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.submitText}>
                    {sending
                      ? isEn
                        ? "Sending…"
                        : "Enviando…"
                      : isEn
                        ? "Send magic link"
                        : "Enviar enlace mágico"}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>

          {/* Side-to-Side Secondary Ring */}
          <View style={styles.ringBandWrap}>
            <Image
              source={require("@/assets/images/galene-ring-top.webp")}
              style={styles.ringBandImg}
              resizeMode="cover"
            />
          </View>

          <Pressable onPress={() => router.back()} style={styles.localSkipBtn}>
            <Text style={styles.localSkipText}>
              {isEn
                ? "Continue in local mode without an account"
                : "Seguir en modo local sin cuenta"}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 32,
  },
  midnightHero: {
    backgroundColor: GaleneColors.noche,
    paddingTop: 14,
    paddingBottom: 22,
    overflow: "hidden",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    paddingBottom: 12,
  },
  wordmark: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 16,
    letterSpacing: 5,
  },
  skipText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 12.5,
  },
  heroCenter: {
    alignItems: "center",
    paddingHorizontal: 24,
  },
  heroKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 9.5,
    letterSpacing: 2.2,
    marginBottom: 4,
  },
  title: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 38,
    lineHeight: 40,
    textAlign: "center",
  },
  mainRingWrap: {
    width: "116%",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    marginBottom: 6,
    overflow: "hidden",
  },
  mainRingBox: {
    position: "relative",
    width: 230,
    height: 134,
  },
  horizonLine: {
    position: "absolute",
    bottom: 16.5,
    width: 400,
    height: 1.5,
    backgroundColor: GaleneColors.lunaSoft,
    opacity: 0.72,
  },
  horizonLeft: {
    right: "84.4%",
  },
  horizonRight: {
    left: "84.2%",
  },
  mainRingImg: {
    width: 230,
    height: 134,
    zIndex: 2,
  },
  subtitle: {
    marginTop: 6,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.lunaSoft,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
    maxWidth: 270,
  },
  fadeBand: {
    height: 20,
    backgroundColor: "rgba(31, 35, 64, 0.14)",
    marginBottom: 14,
  },
  body: {
    paddingHorizontal: 20,
  },
  formCard: {
    backgroundColor: GaleneColors.marfilCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    padding: 18,
    gap: 12,
  },
  input: {
    backgroundColor: GaleneColors.marfil,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#D8C5A0",
    paddingHorizontal: 18,
    paddingVertical: 13,
    fontFamily: GaleneFonts.sans,
    fontSize: 14,
    color: GaleneColors.noche,
  },
  inputFocused: {
    borderColor: GaleneColors.lunaDark,
  },
  submitBtn: {
    backgroundColor: GaleneColors.noche,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
  },
  submitText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 14,
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.8,
  },
  warn: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.lunaDark,
    fontSize: 12,
    lineHeight: 18,
  },
  error: {
    fontFamily: GaleneFonts.sans,
    color: "#9A3E3E",
    fontSize: 12.5,
  },
  sentCard: {
    backgroundColor: GaleneColors.noche,
    borderRadius: 24,
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  sentKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 10,
    letterSpacing: 2,
  },
  sentTitle: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 26,
    textAlign: "center",
  },
  sentSub: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 20,
  },
  outlineBtn: {
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 24,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.lunaSoft,
  },
  outlineText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 13,
  },
  ringBandWrap: {
    width: "100%",
    marginTop: 22,
    marginBottom: 8,
    overflow: "hidden",
  },
  ringBandImg: {
    width: "106%",
    height: 42,
    alignSelf: "center",
  },
  localSkipBtn: {
    paddingVertical: 10,
    alignItems: "center",
  },
  localSkipText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marea,
    fontSize: 12.5,
  },
});
