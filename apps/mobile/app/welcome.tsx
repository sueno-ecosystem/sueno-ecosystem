import { useRouter } from "expo-router";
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

export default function WelcomeScreen() {
  const router = useRouter();
  const { isEn } = useLocale();

  const pillars = isEn
    ? [
        {
          kicker: "4AM JOURNAL",
          title: "Private, only on your phone",
          body: "Write what wakes you up without creating an account. Your words never leave this device.",
        },
        {
          kicker: "BREATHING",
          title: "4–4–6 without timers or pressure",
          body: "Follow the soft rhythm of the ring whenever your mind feels loud at night.",
        },
        {
          kicker: "COMMUNITY & STORE",
          title: "Slow notes, audio, and Colombian atelier",
          body: "Listen to episodes, read reflections, and discover calm objects made for the night.",
        },
      ]
    : [
        {
          kicker: "DIARIO DE LAS 4AM",
          title: "Privado, solo en tu teléfono",
          body: "Escribe lo que te despierta sin crear cuenta. Tus palabras nunca salen de este dispositivo.",
        },
        {
          kicker: "RESPIRACIÓN",
          title: "4–4–6 sin cronómetros ni afán",
          body: "Sigue el ritmo suave del anillo cuando la mente no quiera bajar el volumen.",
        },
        {
          kicker: "COMUNIDAD Y TIENDA",
          title: "Notas pausadas, audio y atelier colombiano",
          body: "Escucha episodios, lee reflexiones y descubre objetos pensados para tu noche.",
        },
      ];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Midnight Hero: BIENVENIDA + Buenas noches. ABOVE Main Half-Ring */}
        <View style={styles.midnightHero}>
          <Text style={styles.heroKicker}>
            {isEn ? "WELCOME" : "BIENVENIDA"}
          </Text>
          <Text style={styles.heroTitle}>
            {isEn ? "Good evening." : "Buenas noches."}
          </Text>

          <View style={styles.ringBox}>
            <View style={[styles.ringHorizonLine, styles.ringHorizonLeft]} />
            <Image
              source={require("@/assets/images/galene-ring.webp")}
              style={styles.mainRingImg}
              resizeMode="contain"
            />
            <View style={[styles.ringHorizonLine, styles.ringHorizonRight]} />
          </View>

          <Text style={styles.heroSubtitle}>
            {isEn
              ? "A quiet place to understand your nights without rush."
              : "Un lugar tranquilo para entender tus noches sin afán."}
          </Text>
        </View>

        {/* Dedicated Text-Free Fade-to-Marfil Band */}
        <View style={styles.fadeBand} />

        {/* Quiet Pillars on Marfil */}
        <View style={styles.body}>
          {pillars.map((p, i) => (
            <View key={i} style={styles.card}>
              <Text style={styles.cardKicker}>{p.kicker}</Text>
              <Text style={styles.cardTitle}>{p.title}</Text>
              <Text style={styles.cardBody}>{p.body}</Text>
            </View>
          ))}

          <Pressable
            onPress={() => router.replace("/(tabs)")}
            style={({ pressed }) => [styles.ctaBtn, pressed && styles.pressed]}
          >
            <Text style={styles.ctaText}>
              {isEn ? "Enter my space" : "Entrar a mi espacio"}
            </Text>
          </Pressable>

          <Text style={styles.disclaimer}>
            {isEn
              ? "Galene accompanies, never diagnoses."
              : "Galene acompaña, no diagnostica."}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: GaleneColors.noche,
  },
  scroll: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
  },
  content: {
    flexGrow: 1,
    paddingBottom: 48,
  },
  midnightHero: {
    backgroundColor: GaleneColors.noche,
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 26,
    alignItems: "center",
    overflow: "hidden",
  },
  heroKicker: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 10,
    letterSpacing: 2.4,
    color: GaleneColors.lunaSoft,
    marginBottom: 8,
  },
  heroTitle: {
    fontFamily: GaleneFonts.serif,
    fontSize: 42,
    lineHeight: 46,
    color: GaleneColors.marfil,
    textAlign: "center",
  },
  ringBox: {
    position: "relative",
    width: 240,
    height: 120,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    marginBottom: 8,
  },
  mainRingImg: {
    width: 240,
    height: 120,
    zIndex: 2,
  },
  ringHorizonLine: {
    position: "absolute",
    bottom: "12.3%",
    height: 1,
    width: 220,
    backgroundColor: "rgba(233, 205, 146, 0.45)",
    zIndex: 1,
  },
  ringHorizonLeft: {
    right: "84.4%",
  },
  ringHorizonRight: {
    left: "84.2%",
  },
  heroSubtitle: {
    fontFamily: GaleneFonts.sans,
    fontSize: 14,
    lineHeight: 21,
    color: GaleneColors.lunaSoft,
    textAlign: "center",
    maxWidth: 280,
  },
  fadeBand: {
    height: 24,
    backgroundColor: "rgba(31, 35, 64, 0.14)",
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 18,
    gap: 12,
  },
  card: {
    borderRadius: 20,
    backgroundColor: "#FBF8F3",
    borderWidth: 1,
    borderColor: "rgba(31, 35, 64, 0.09)",
    padding: 18,
  },
  cardKicker: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 10,
    letterSpacing: 2,
    color: GaleneColors.lunaDark,
    marginBottom: 6,
  },
  cardTitle: {
    fontFamily: GaleneFonts.serif,
    fontSize: 22,
    lineHeight: 26,
    color: GaleneColors.noche,
  },
  cardBody: {
    marginTop: 6,
    fontFamily: GaleneFonts.sans,
    fontSize: 13.5,
    lineHeight: 20,
    color: GaleneColors.marea,
  },
  ctaBtn: {
    marginTop: 10,
    backgroundColor: GaleneColors.noche,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: "center",
  },
  ctaText: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 14.5,
    color: GaleneColors.marfil,
  },
  disclaimer: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    fontSize: 11.5,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: GaleneColors.marea,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.78,
  },
});
