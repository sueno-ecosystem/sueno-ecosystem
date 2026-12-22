import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import {
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useLocale } from "@/lib/i18n";

export default function LegalScreen() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const router = useRouter();
  const { isEn } = useLocale();
  const isTerms = kind === "terms";

  const sections = isTerms
    ? isEn
      ? [
          {
            heading: "1. Educational nature",
            body: "Galene offers reflections, breathing guidance, and educational content about rest. It does not diagnose, prescribe, or replace professional medical care.",
          },
          {
            heading: "2. Your account & local journal",
            body: "You can use the 4am Journal locally without an account. If you sign in, you are responsible for keeping access to your email secure.",
          },
          {
            heading: "3. Store orders",
            body: "Physical pieces from Galene Atelier and curated items from La Selección are processed securely. Reach out to hola@galenesleep.com for any support with an order.",
          },
        ]
      : [
          {
            heading: "1. Carácter educativo",
            body: "Galene ofrece reflexiones, guías de respiración y contenido educativo sobre el descanso. No diagnostica, no receta ni sustituye atención médica profesional.",
          },
          {
            heading: "2. Tu cuenta y diario local",
            body: "Puedes usar el Diario de las 4am de forma local sin crear cuenta. Si inicias sesión, eres responsable de cuidar el acceso a tu correo.",
          },
          {
            heading: "3. Pedidos de la tienda",
            body: "Las piezas de Galene Atelier y La Selección se procesan de forma segura. Escríbenos a hola@galenesleep.com ante cualquier duda con un pedido.",
          },
        ]
    : isEn
      ? [
          {
            heading: "1. Your journal stays on your phone",
            body: "Everything you write in the 4am Journal is stored exclusively on your device. We never upload, log, or read your journal text.",
          },
          {
            heading: "2. Optional anonymous tag sync",
            body: "Only if you explicitly enable tag sync in Profile will anonymous sleep-trigger tags sync to your account. You can turn this off at any time.",
          },
          {
            heading: "3. Account deletion & contact",
            body: "You can delete your local journal or request full account deletion from Profile at any time, or by emailing hola@galenesleep.com.",
          },
        ]
      : [
          {
            heading: "1. Tu diario se queda en tu teléfono",
            body: "Todo lo que escribes en el Diario de las 4am se guarda únicamente en tu dispositivo. Nunca subimos, registramos ni leemos el texto de tu diario.",
          },
          {
            heading: "2. Sincronización opcional de etiquetas",
            body: "Solo si activas explícitamente la sincronización en Perfil se guardarán etiquetas anónimas en tu cuenta. Puedes desactivarlo cuando quieras.",
          },
          {
            heading: "3. Eliminación de cuenta y contacto",
            body: "Puedes borrar tu diario local o solicitar la eliminación de tu cuenta desde Perfil en cualquier momento, o escribiendo a hola@galenesleep.com.",
          },
        ];

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar: Circular Back Arrow + Centered LEGAL */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          accessibilityLabel={isEn ? "Back" : "Volver"}
          style={({ pressed }) => [styles.backCircle, pressed && styles.pressed]}
        >
          <Text style={styles.backArrow}>←</Text>
        </Pressable>
        <Text style={styles.topLabel}>LEGAL</Text>
        <View style={styles.topSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.kicker}>GALENE</Text>
          <Text style={styles.title}>
            {isTerms
              ? isEn
                ? "Terms of use"
                : "Términos de uso"
              : isEn
                ? "Privacy policy"
                : "Política de privacidad"}
          </Text>
        </View>

        <View style={styles.ringBandWrap}>
          <Image
            source={require("@/assets/images/galene-ring-top.webp")}
            style={styles.ringBandImg}
            resizeMode="cover"
          />
        </View>

        <View style={styles.bodyPad}>
          {sections.map((sec, idx) => (
            <View key={idx} style={styles.card}>
              <Text style={styles.cardHeading}>{sec.heading}</Text>
              <Text style={styles.cardBody}>{sec.body}</Text>
            </View>
          ))}
        </View>

        {/* Inverse Marfil-to-Midnight Bottom Shadow Band & Footer */}
        <View style={styles.fadeToMidnight} />
        <View style={styles.midnightFooter}>
          <Text style={styles.footerBrand}>GALENE</Text>
          <Text style={styles.footerSub}>
            {isEn
              ? "Galene accompanies, never diagnoses · hola@galenesleep.com"
              : "Galene acompaña, no diagnostica · hola@galenesleep.com"}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 8,
  },
  backCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "rgba(31, 35, 64, 0.14)",
    backgroundColor: "#FBF8F3",
    alignItems: "center",
    justifyContent: "center",
  },
  backArrow: {
    fontSize: 17,
    color: GaleneColors.noche,
  },
  topLabel: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 10.5,
    letterSpacing: 2.2,
    color: GaleneColors.marea,
  },
  topSpacer: {
    width: 38,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingTop: 10,
  },
  header: {
    alignItems: "center",
    paddingHorizontal: 20,
  },
  kicker: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 10,
    letterSpacing: 2.2,
    color: GaleneColors.lunaDark,
    marginBottom: 6,
  },
  title: {
    fontFamily: GaleneFonts.serif,
    fontSize: 36,
    lineHeight: 40,
    color: GaleneColors.noche,
    textAlign: "center",
  },
  ringBandWrap: {
    width: "100%",
    marginTop: 12,
    marginBottom: 18,
    overflow: "hidden",
  },
  ringBandImg: {
    width: "100%",
    height: 46,
    opacity: 0.9,
  },
  bodyPad: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 12,
    flex: 1,
  },
  card: {
    borderRadius: 20,
    backgroundColor: "#FBF8F3",
    borderWidth: 1,
    borderColor: "rgba(31, 35, 64, 0.09)",
    padding: 18,
  },
  cardHeading: {
    fontFamily: GaleneFonts.serif,
    fontSize: 21,
    color: GaleneColors.noche,
    marginBottom: 6,
  },
  cardBody: {
    fontFamily: GaleneFonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: GaleneColors.marea,
  },
  fadeToMidnight: {
    height: 28,
    backgroundColor: "rgba(31, 35, 64, 0.14)",
  },
  midnightFooter: {
    backgroundColor: GaleneColors.noche,
    paddingHorizontal: 24,
    paddingTop: 26,
    paddingBottom: 42,
    alignItems: "center",
  },
  footerBrand: {
    fontFamily: GaleneFonts.serif,
    fontSize: 16,
    letterSpacing: 5,
    color: GaleneColors.marfil,
  },
  footerSub: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    fontSize: 12,
    color: GaleneColors.lunaSoft,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.72,
  },
});
