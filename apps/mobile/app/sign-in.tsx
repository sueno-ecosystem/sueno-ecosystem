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
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { FadeBand } from "@/components/FadeBand";
import { GaleneColors, GaleneFonts, webNoOutline } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";

function AppleIcon() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill={GaleneColors.noche}>
      <Path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </Svg>
  );
}

function GoogleIcon() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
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
  const { width: screenWidth } = useWindowDimensions();
  const [email, setEmail] = useState("");
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState<"idle" | "apple" | "google" | "magic">("idle");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Full-width arch ring proportional to any phone width
  const ringWidth = Math.min(screenWidth * 0.96, 440);
  const ringHeight = ringWidth * 0.56;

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
          {/* Full-Bleed Midnight Hero: GALENE / Omitir header + Big Arch Ring with GALENE + Entrar centered inside */}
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

            <View style={styles.ringStage}>
              <View style={[styles.ringBox, { width: ringWidth, height: ringHeight }]}>
                <View style={[styles.horizonLine, styles.horizonLeft]} />
                <Image
                  source={require("@/assets/images/galene-ring.webp")}
                  style={[styles.mainRingImg, { width: ringWidth, height: ringHeight }]}
                  resizeMode="contain"
                />
                <View style={[styles.horizonLine, styles.horizonRight]} />

                {/* Centered GALENE + Entrar inside the arch */}
                <View style={styles.archCopy} pointerEvents="none">
                  <Text style={styles.heroKicker}>GALENE</Text>
                  <Text style={styles.title}>{isEn ? "Sign in" : "Entrar"}</Text>
                </View>
              </View>
            </View>

            <Text style={styles.subtitle}>
              {isEn
                ? "Save your tags, comments, and orders with your email."
                : "Guarda tus etiquetas, comentarios y pedidos con tu correo."}
            </Text>
          </View>

          {/* Smooth SVG Midnight -> Marfil Transition */}
          <FadeBand direction="midnight-to-marfil" height={44} />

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

                {/* 1. Email Magic-Link Card */}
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
                    placeholderTextColor="#9A958C"
                    selectionColor={GaleneColors.lunaDark}
                    style={[
                      styles.input,
                      focused && styles.inputFocused,
                      webNoOutline,
                    ]}
                  />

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
                          ? "Send magic link"
                          : "Enviar enlace mágico"}
                    </Text>
                  </Pressable>
                </View>

                {error ? <Text style={styles.error}>{error}</Text> : null}

                {/* 2. Side-by-Side Apple & Google Pill Buttons with Icons */}
                <View style={styles.oauthRow}>
                  <Pressable
                    onPress={() => handleOAuth("apple")}
                    disabled={busy !== "idle" || !configured}
                    style={({ pressed }) => [
                      styles.oauthPill,
                      (busy !== "idle" || !configured) && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    {busy === "apple" ? (
                      <ActivityIndicator size="small" color={GaleneColors.noche} />
                    ) : (
                      <>
                        <AppleIcon />
                        <Text style={styles.oauthPillText}>Apple</Text>
                      </>
                    )}
                  </Pressable>

                  <Pressable
                    onPress={() => handleOAuth("google")}
                    disabled={busy !== "idle" || !configured}
                    style={({ pressed }) => [
                      styles.oauthPill,
                      (busy !== "idle" || !configured) && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    {busy === "google" ? (
                      <ActivityIndicator size="small" color={GaleneColors.noche} />
                    ) : (
                      <>
                        <GoogleIcon />
                        <Text style={styles.oauthPillText}>Google</Text>
                      </>
                    )}
                  </Pressable>
                </View>
              </>
            )}

            {/* 3. Full-Bleed Edge-to-Edge Secondary Galene Ring */}
            <View style={styles.ringBandWrap}>
              <Image
                source={require("@/assets/images/galene-ring-top.webp")}
                style={styles.ringBandImg}
                resizeMode="cover"
              />
            </View>

            {/* 4. Local Mode Skip */}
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
    paddingBottom: 36,
    backgroundColor: GaleneColors.marfil,
  },
  midnightHero: {
    width: "100%",
    backgroundColor: GaleneColors.noche,
    paddingTop: 12,
    paddingBottom: 24,
    alignItems: "center",
    overflow: "hidden",
  },
  topBar: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    paddingBottom: 14,
  },
  wordmark: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 18,
    letterSpacing: 4.5,
  },
  skipText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 13.5,
  },
  ringStage: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  ringBox: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  mainRingImg: {
    zIndex: 2,
  },
  horizonLine: {
    position: "absolute",
    bottom: "12.3%",
    width: 300,
    height: 1.5,
    backgroundColor: GaleneColors.lunaSoft,
    opacity: 0.72,
    zIndex: 1,
  },
  horizonLeft: {
    right: "84.4%",
  },
  horizonRight: {
    left: "84.2%",
  },
  archCopy: {
    position: "absolute",
    bottom: "14%",
    alignItems: "center",
    zIndex: 3,
  },
  heroKicker: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 11,
    letterSpacing: 3,
    marginBottom: 4,
  },
  title: {
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 44,
    lineHeight: 46,
    textAlign: "center",
  },
  subtitle: {
    marginTop: 20,
    paddingHorizontal: 28,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.lunaSoft,
    fontSize: 14.5,
    textAlign: "center",
    lineHeight: 22,
    maxWidth: 320,
  },
  body: {
    paddingTop: 8,
    backgroundColor: GaleneColors.marfil,
  },
  formCard: {
    marginHorizontal: 22,
    backgroundColor: "#FAF6F0",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "#E6E0D6",
    padding: 18,
    gap: 14,
  },
  input: {
    backgroundColor: GaleneColors.marfil,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#D8C5A0",
    paddingHorizontal: 20,
    paddingVertical: 14,
    fontFamily: GaleneFonts.sans,
    fontSize: 15,
    color: GaleneColors.ink,
  },
  inputFocused: {
    borderColor: GaleneColors.lunaDark,
  },
  submitBtn: {
    backgroundColor: GaleneColors.noche,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: "center",
  },
  submitText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 15,
  },
  oauthRow: {
    flexDirection: "row",
    gap: 12,
    marginHorizontal: 22,
    marginTop: 14,
  },
  oauthPill: {
    flex: 1,
    flexDirection: "row",
    gap: 8,
    backgroundColor: "#FAF6F0",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#E6E0D6",
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  oauthPillText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.noche,
    fontSize: 15,
  },
  ringBandWrap: {
    width: "100%",
    marginTop: 22,
    marginBottom: 18,
    overflow: "hidden",
  },
  ringBandImg: {
    width: "100%",
    height: 52,
  },
  sentCard: {
    marginHorizontal: 22,
    backgroundColor: "#FAF6F0",
    borderRadius: 26,
    borderWidth: 1,
    borderColor: "#E6E0D6",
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
    marginHorizontal: 22,
    marginBottom: 12,
    fontFamily: GaleneFonts.sans,
    fontSize: 12,
    color: GaleneColors.dangerText,
    textAlign: "center",
  },
  error: {
    marginTop: 10,
    marginHorizontal: 22,
    fontFamily: GaleneFonts.sans,
    fontSize: 12.5,
    color: GaleneColors.dangerText,
    textAlign: "center",
  },
  localSkipBtn: {
    alignItems: "center",
    paddingVertical: 8,
  },
  localSkipText: {
    fontFamily: GaleneFonts.sans,
    fontSize: 13.5,
    color: GaleneColors.marea,
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.78,
  },
});
