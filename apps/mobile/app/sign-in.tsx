import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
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
import Svg, { Path } from "react-native-svg";
import { FadeBand } from "@/components/FadeBand";
import { GaleneColors, GaleneFonts, webNoOutline } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";

function AppleIcon() {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24" fill="#FFFFFF">
      <Path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </Svg>
  );
}

function GoogleIcon() {
  return (
    <Svg width={17} height={17} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <Path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </Svg>
  );
}

export default function SignInModal() {
  const { isEn } = useLocale();
  const { sendMagicLink, signInWithOAuth, configured } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState<"idle" | "apple" | "google" | "magic">("idle");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOAuth = async (provider: "apple" | "google") => {
    setError(null);
    setBusy(provider);
    try {
      const res = await signInWithOAuth(provider);
      if (res.ok) {
        router.back();
      } else if (res.error) {
        setError(res.error);
      }
    } finally {
      setBusy("idle");
    }
  };

  const handleSubmit = async () => {
    setError(null);
    setBusy("magic");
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
      setBusy("idle");
    }
  };

  return (
    <SafeAreaView style={styles.safeTop}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* Full-Bleed Midnight Hero */}
          <View style={styles.midnightHero}>
            <View style={styles.topBar}>
              <Text style={styles.wordmark}>GALENE</Text>
              <Pressable
                onPress={() => router.back()}
                style={({ pressed }) => [pressed && styles.pressed]}
              >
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
                  ? "No passwords. Sign in with Apple, Google, or a link to your email."
                  : "Sin contraseñas. Entra con Apple, Google o con un enlace a tu correo."}
              </Text>
            </View>
          </View>

          {/* Silky Smooth SVG Midnight -> Marfil Transition */}
          <FadeBand direction="midnight-to-marfil" height={40} />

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
              <>
                {!configured && (
                  <Text style={styles.warn}>
                    {isEn
                      ? "Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in apps/mobile/.env to enable sign-in."
                      : "Agrega EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY en apps/mobile/.env para activar el inicio de sesión."}
                  </Text>
                )}

                {/* Apple & Google OAuth Buttons */}
                <View style={styles.oauthGroup}>
                  <Pressable
                    onPress={() => handleOAuth("apple")}
                    disabled={busy !== "idle" || !configured}
                    style={({ pressed }) => [
                      styles.oauthBtn,
                      styles.appleBtn,
                      (busy !== "idle" || !configured) && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    {busy === "apple" ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <AppleIcon />
                    )}
                    <Text style={styles.appleText}>
                      {isEn ? "Continue with Apple" : "Continuar con Apple"}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => handleOAuth("google")}
                    disabled={busy !== "idle" || !configured}
                    style={({ pressed }) => [
                      styles.oauthBtn,
                      styles.googleBtn,
                      (busy !== "idle" || !configured) && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    {busy === "google" ? (
                      <ActivityIndicator size="small" color={GaleneColors.noche} />
                    ) : (
                      <GoogleIcon />
                    )}
                    <Text style={styles.googleText}>
                      {isEn ? "Continue with Google" : "Continuar con Google"}
                    </Text>
                  </Pressable>
                </View>

                {/* Full-Bleed Secondary Galene Ring directly below Apple & Google */}
                <View style={styles.ringBandWrap}>
                  <Image
                    source={require("@/assets/images/galene-ring-top.webp")}
                    style={styles.ringBandImg}
                    resizeMode="cover"
                  />
                </View>

                <Text style={styles.orLabel}>
                  {isEn ? "OR WITH YOUR EMAIL" : "O CON TU CORREO"}
                </Text>

                {/* Email Magic Link Card */}
                <View style={styles.formCard}>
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
                    style={[
                      styles.input,
                      focused && styles.inputFocused,
                      webNoOutline,
                    ]}
                  />
                  {error ? <Text style={styles.error}>{error}</Text> : null}

                  <Pressable
                    onPress={handleSubmit}
                    disabled={!email.trim() || busy !== "idle" || !configured}
                    style={({ pressed }) => [
                      styles.submitBtn,
                      (!email.trim() || busy !== "idle" || !configured) &&
                        styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.submitText}>
                      {busy === "magic"
                        ? isEn
                          ? "Sending…"
                          : "Enviando…"
                        : isEn
                          ? "Send me the link"
                          : "Enviarme el enlace"}
                    </Text>
                  </Pressable>
                </View>
              </>
            )}

            <Pressable
              onPress={() => router.back()}
              style={({ pressed }) => [
                styles.localSkipBtn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.localSkipText}>
                {isEn
                  ? "Continue in local mode without an account"
                  : "Seguir en modo local sin cuenta"}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeTop: {
    flex: 1,
    backgroundColor: GaleneColors.noche,
  },
  flex: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
  },
  scroll: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 42,
    backgroundColor: GaleneColors.marfil,
  },
  midnightHero: {
    width: "100%",
    backgroundColor: GaleneColors.noche,
    paddingTop: 10,
    paddingBottom: 20,
    overflow: "hidden",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    paddingBottom: 10,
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
    fontSize: 13,
  },
  heroCenter: {
    alignItems: "center",
    paddingHorizontal: 24,
  },
  heroKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 10,
    letterSpacing: 2.4,
    marginBottom: 4,
  },
  title: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 40,
    lineHeight: 42,
    textAlign: "center",
  },
  mainRingWrap: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    marginBottom: 6,
  },
  mainRingBox: {
    position: "relative",
    width: 230,
    height: 126,
    alignItems: "center",
    justifyContent: "center",
  },
  horizonLine: {
    position: "absolute",
    bottom: "12.3%",
    width: 500,
    height: 1,
    backgroundColor: GaleneColors.lunaSoft,
    opacity: 0.62,
  },
  horizonLeft: {
    right: "84.4%",
  },
  horizonRight: {
    left: "84.2%",
  },
  mainRingImg: {
    width: 230,
    height: 126,
    zIndex: 2,
  },
  subtitle: {
    marginTop: 4,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.lunaSoft,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
    maxWidth: 280,
  },
  body: {
    paddingTop: 6,
    paddingBottom: 16,
  },
  oauthGroup: {
    paddingHorizontal: 20,
    gap: 10,
  },
  oauthBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  appleBtn: {
    backgroundColor: "#11131A",
  },
  appleText: {
    fontFamily: GaleneFonts.sansMedium,
    color: "#FFFFFF",
    fontSize: 14.5,
  },
  googleBtn: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(31, 35, 64, 0.14)",
  },
  googleText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.noche,
    fontSize: 14.5,
  },
  ringBandWrap: {
    width: "100%",
    marginTop: 18,
    marginBottom: 12,
    overflow: "hidden",
  },
  ringBandImg: {
    width: "100%",
    height: 46,
    opacity: 0.9,
  },
  orLabel: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 10,
    letterSpacing: 2,
    color: GaleneColors.marea,
    textAlign: "center",
    marginBottom: 12,
  },
  formCard: {
    marginHorizontal: 20,
    backgroundColor: GaleneColors.marfilCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    padding: 16,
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
    fontSize: 14.5,
    color: GaleneColors.ink,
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
    fontSize: 14.5,
  },
  sentCard: {
    marginHorizontal: 20,
    backgroundColor: GaleneColors.marfilCard,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    padding: 22,
    alignItems: "center",
    gap: 10,
  },
  sentKicker: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 10,
    letterSpacing: 2.2,
    color: GaleneColors.lunaDark,
  },
  sentTitle: {
    fontFamily: GaleneFonts.serif,
    fontSize: 28,
    color: GaleneColors.noche,
  },
  sentSub: {
    fontFamily: GaleneFonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: GaleneColors.marea,
    textAlign: "center",
  },
  outlineBtn: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: GaleneColors.noche,
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  outlineText: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 13.5,
    color: GaleneColors.noche,
  },
  warn: {
    marginHorizontal: 20,
    marginBottom: 12,
    fontFamily: GaleneFonts.sans,
    fontSize: 12,
    color: GaleneColors.dangerText,
    textAlign: "center",
  },
  error: {
    fontFamily: GaleneFonts.sans,
    fontSize: 12.5,
    color: GaleneColors.dangerText,
    textAlign: "center",
  },
  localSkipBtn: {
    marginTop: 20,
    alignItems: "center",
    paddingVertical: 8,
  },
  localSkipText: {
    fontFamily: GaleneFonts.sans,
    fontSize: 13,
    color: GaleneColors.marea,
    textDecorationLine: "underline",
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.78,
  },
});
