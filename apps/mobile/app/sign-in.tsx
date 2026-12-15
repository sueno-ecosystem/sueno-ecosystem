import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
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
import { GaleneColors } from "@/constants/theme";
import { useAuth } from "@/lib/auth";
import { useLocale } from "@/lib/i18n";

export default function SignInModal() {
  const { isEn } = useLocale();
  const { sendMagicLink, configured } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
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
        setError(res.error ?? (isEn ? "Could not send link." : "No se pudo enviar el enlace."));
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
          <GaleneRingMark width={150} />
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
          <View style={styles.sentCard}>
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
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              placeholder={isEn ? "you@email.com" : "tu@correo.com"}
              placeholderTextColor={GaleneColors.brumaMuted}
              style={styles.input}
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
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.nocheDeep,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: "center",
  },
  centerBlock: {
    alignItems: "center",
    marginBottom: 28,
  },
  title: {
    marginTop: 22,
    color: GaleneColors.marfil,
    fontSize: 25,
    textAlign: "center",
  },
  subtitle: {
    marginTop: 10,
    color: GaleneColors.bruma,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
    maxWidth: 310,
  },
  form: {
    gap: 12,
  },
  input: {
    backgroundColor: GaleneColors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: GaleneColors.borderStrong,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: GaleneColors.marfil,
    fontSize: 15,
  },
  submitBtn: {
    backgroundColor: GaleneColors.marfil,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: "center",
  },
  submitText: {
    color: GaleneColors.nocheDeep,
    fontSize: 15,
    fontWeight: "600",
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.8,
  },
  error: {
    color: GaleneColors.dangerText,
    fontSize: 13,
    textAlign: "center",
  },
  warn: {
    color: GaleneColors.lunaSoft,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    backgroundColor: GaleneColors.surface,
    padding: 12,
    borderRadius: 12,
  },
  sentCard: {
    backgroundColor: GaleneColors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: GaleneColors.border,
    padding: 22,
    alignItems: "center",
  },
  sentTitle: {
    color: GaleneColors.marfil,
    fontSize: 20,
    fontWeight: "500",
  },
  sentSub: {
    marginTop: 8,
    color: GaleneColors.bruma,
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
  },
  outlineBtn: {
    marginTop: 18,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.luna,
  },
  outlineText: {
    color: GaleneColors.marfil,
    fontSize: 14,
  },
});
