import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { GaleneRingMark } from "@/components/GaleneRingMark";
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
        style={styles.inner}
      >
        <View style={styles.centerBlock}>
          <GaleneRingMark width={160} />
          <Text style={styles.title}>
            {isEn ? "Welcome back to Galene." : "Bienvenida de vuelta a Galene."}
          </Text>
          <Text style={styles.subtitle}>
            {isEn
              ? "We will send a single-use link to your email. No password needed."
              : "Te enviamos un enlace de un solo uso a tu correo. Sin contraseñas."}
          </Text>
        </View>

        {sent ? (
          <View style={styles.sentWrap}>
            <Text style={styles.sentTitle}>
              {isEn ? "Check your inbox." : "Revisa tu correo."}
            </Text>
            <Text style={styles.sentSub}>
              {isEn
                ? `We sent a sign-in link to ${email.trim()}. Open it on this phone to continue.`
                : `Enviamos un enlace de entrada a ${email.trim()}. Ábrelo en este teléfono para continuar.`}
            </Text>
            <Pressable
              onPress={() => router.back()}
              style={styles.outlineBtn}
            >
              <Text style={styles.outlineText}>
                {isEn ? "Back" : "Volver"}
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.form}>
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
              placeholderTextColor={GaleneColors.brumaMuted}
              selectionColor={GaleneColors.lunaSoft}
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
                    ? "Send sign-in link"
                    : "Enviar enlace de acceso"}
              </Text>
            </Pressable>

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
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  ringBandWrap: {
    marginHorizontal: -28,
    marginTop: 12,
    marginBottom: 4,
    overflow: "hidden",
  },
  ringBandImg: {
    width: "106%",
    height: 40,
    alignSelf: "center",
  },
  localSkipBtn: {
    paddingVertical: 10,
    alignItems: "center",
  },
  localSkipText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 12.5,
  },
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.noche,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: "center",
  },
  centerBlock: {
    alignItems: "center",
    marginBottom: 32,
  },
  title: {
    marginTop: 24,
    fontFamily: GaleneFonts.serif,
    color: GaleneColors.marfil,
    fontSize: 33,
    lineHeight: 38,
    textAlign: "center",
  },
  subtitle: {
    marginTop: 10,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 22,
    maxWidth: 300,
  },
  form: {
    gap: 14,
  },
  input: {
    backgroundColor: GaleneColors.nocheDeep,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: GaleneColors.hairlineStrong,
    paddingHorizontal: 18,
    paddingVertical: 15,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marfil,
    fontSize: 15,
  },
  inputFocused: {
    borderColor: GaleneColors.lunaBorder,
  },
  submitBtn: {
    borderWidth: 1.25,
    borderColor: GaleneColors.luna,
    backgroundColor: GaleneColors.lunaWash,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: "center",
  },
  submitText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 14,
    letterSpacing: 0.3,
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.72,
  },
  error: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.dangerText,
    fontSize: 13,
    textAlign: "center",
  },
  warn: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.lunaSoft,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  sentWrap: {
    alignItems: "center",
    paddingVertical: 12,
  },
  sentTitle: {
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.marfil,
    fontSize: 28,
  },
  sentSub: {
    marginTop: 10,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 13.5,
    lineHeight: 21,
    textAlign: "center",
  },
  outlineBtn: {
    marginTop: 22,
    paddingHorizontal: 26,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.luna,
  },
  outlineText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 13,
  },
});
