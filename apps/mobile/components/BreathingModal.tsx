import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { GaleneColors, GaleneFonts } from "@/constants/theme";
import { useLocale } from "@/lib/i18n";

type Phase = "inhale" | "hold" | "exhale";

// Silent 4-4-6 breathing rhythm: each step shifts smoothly to one Galene brand color (no timers/numbers)
const PHASES: {
  key: Phase;
  seconds: number;
  es: string;
  en: string;
  outerBg: string;
  outerBorder: string;
  midBg: string;
  midBorder: string;
  coreBg: string;
  coreBorder: string;
}[] = [
  {
    key: "inhale",
    seconds: 4,
    es: "Inhala despacio",
    en: "Breathe in slowly",
    // Step 1 — Champagne Gold (Luna)
    outerBg: "rgba(233, 205, 146, 0.28)",
    outerBorder: "rgba(184, 137, 62, 0.55)",
    midBg: "rgba(233, 205, 146, 0.22)",
    midBorder: GaleneColors.luna,
    coreBg: GaleneColors.luna,
    coreBorder: GaleneColors.lunaSoft,
  },
  {
    key: "hold",
    seconds: 4,
    es: "Sostén suave",
    en: "Hold gently",
    // Step 2 — Midnight Blue (Noche)
    outerBg: "rgba(31, 35, 64, 0.14)",
    outerBorder: "rgba(31, 35, 64, 0.42)",
    midBg: "rgba(31, 35, 64, 0.22)",
    midBorder: GaleneColors.noche,
    coreBg: GaleneColors.noche,
    coreBorder: GaleneColors.lunaSoft,
  },
  {
    key: "exhale",
    seconds: 6,
    es: "Exhala sin afán",
    en: "Let the breath go",
    // Step 3 — Soft Mist (Marea / Bruma)
    outerBg: "rgba(90, 107, 126, 0.16)",
    outerBorder: "rgba(90, 107, 126, 0.42)",
    midBg: "rgba(90, 107, 126, 0.22)",
    midBorder: GaleneColors.marea,
    coreBg: GaleneColors.marea,
    coreBorder: GaleneColors.bruma,
  },
];

export function BreathingModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { isEn } = useLocale();
  const [phaseIndex, setPhaseIndex] = useState(0);
  const outerScale = useRef(new Animated.Value(0.72)).current;
  const midScale = useRef(new Animated.Value(0.76)).current;
  const coreScale = useRef(new Animated.Value(0.84)).current;
  const ringOpacity = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    if (!visible) {
      setPhaseIndex(0);
      outerScale.setValue(0.72);
      midScale.setValue(0.76);
      coreScale.setValue(0.84);
      ringOpacity.setValue(0.55);
      return;
    }

    const current = PHASES[phaseIndex];
    if (Platform.OS !== "web" && current.key !== "hold") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    const duration = current.seconds * 1000;
    const easing = Easing.inOut(Easing.sin);

    const targets =
      current.key === "inhale"
        ? { outer: 1.18, mid: 1.1, core: 1.04, opacity: 1 }
        : current.key === "hold"
          ? { outer: 1.2, mid: 1.11, core: 1.05, opacity: 0.94 }
          : { outer: 0.72, mid: 0.76, core: 0.84, opacity: 0.55 };

    const anim = Animated.parallel([
      Animated.timing(outerScale, {
        toValue: targets.outer,
        duration,
        easing,
        useNativeDriver: true,
      }),
      Animated.timing(midScale, {
        toValue: targets.mid,
        duration,
        easing,
        useNativeDriver: true,
      }),
      Animated.timing(coreScale, {
        toValue: targets.core,
        duration,
        easing,
        useNativeDriver: true,
      }),
      Animated.timing(ringOpacity, {
        toValue: targets.opacity,
        duration,
        easing,
        useNativeDriver: true,
      }),
    ]);

    anim.start();

    const timer = setTimeout(() => {
      setPhaseIndex((prev) => (prev + 1) % PHASES.length);
    }, duration);

    return () => {
      clearTimeout(timer);
      anim.stop();
    };
  }, [visible, phaseIndex, outerScale, midScale, coreScale, ringOpacity]);

  const current = PHASES[phaseIndex];

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.inner}>
          <Text style={styles.kicker}>
            {isEn ? "BREATHE WITH GALENE" : "RESPIRA CON GALENE"}
          </Text>

          <View style={styles.orbWrap}>
            <Animated.View
              style={[
                styles.ringOuter,
                {
                  backgroundColor: current.outerBg,
                  borderColor: current.outerBorder,
                  opacity: ringOpacity,
                  transform: [{ scale: outerScale }],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.ringMid,
                {
                  backgroundColor: current.midBg,
                  borderColor: current.midBorder,
                  opacity: ringOpacity,
                  transform: [{ scale: midScale }],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.ringCore,
                {
                  backgroundColor: current.coreBg,
                  borderColor: current.coreBorder,
                  transform: [{ scale: coreScale }],
                },
              ]}
            />
          </View>

          <Text style={styles.phaseText}>
            {isEn ? current.en : current.es}
          </Text>
          <Text style={styles.subText}>
            {isEn
              ? "Follow the rings at your own pace."
              : "Sigue el movimiento de los aros sin afán."}
          </Text>

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
          >
            <Text style={styles.closeText}>
              {isEn ? "Back to my night" : "Volver a mi noche"}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: GaleneColors.marfil,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  inner: {
    width: "100%",
    maxWidth: 340,
    alignItems: "center",
  },
  kicker: {
    fontFamily: GaleneFonts.sansMedium,
    fontSize: 10,
    letterSpacing: 2.6,
    color: GaleneColors.lunaDark,
  },
  orbWrap: {
    width: 240,
    height: 240,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 24,
  },
  ringOuter: {
    position: "absolute",
    width: 196,
    height: 196,
    borderRadius: 98,
    backgroundColor: "rgba(233, 205, 146, 0.22)",
    borderWidth: 1,
    borderColor: "rgba(184, 137, 62, 0.42)",
  },
  ringMid: {
    position: "absolute",
    width: 144,
    height: 144,
    borderRadius: 72,
    backgroundColor: "rgba(233, 205, 146, 0.16)",
    borderWidth: 1.5,
    borderColor: GaleneColors.luna,
  },
  ringCore: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: GaleneColors.noche,
    borderWidth: 1.5,
    borderColor: GaleneColors.lunaSoft,
    shadowColor: "#1F2340",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 6,
  },
  phaseText: {
    fontFamily: GaleneFonts.serifItalic,
    fontSize: 34,
    color: GaleneColors.noche,
    textAlign: "center",
  },
  subText: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    fontSize: 13,
    color: GaleneColors.marea,
    textAlign: "center",
  },
  closeBtn: {
    marginTop: 36,
    paddingVertical: 13,
    paddingHorizontal: 28,
    borderRadius: 999,
    backgroundColor: GaleneColors.noche,
  },
  closeText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.78,
  },
});
