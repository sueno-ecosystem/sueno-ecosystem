import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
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

const PHASES: { key: Phase; seconds: number; es: string; en: string }[] = [
  { key: "inhale", seconds: 4, es: "Inhala despacio", en: "Breathe in slowly" },
  { key: "hold", seconds: 4, es: "Sostén con calma", en: "Hold gently" },
  { key: "exhale", seconds: 6, es: "Suelta el aire", en: "Let the breath go" },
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
  const [cycles, setCycles] = useState(0);
  const scale = useRef(new Animated.Value(0.76)).current;

  useEffect(() => {
    if (!visible) {
      setPhaseIndex(0);
      setCycles(0);
      scale.setValue(0.76);
      return;
    }

    const current = PHASES[phaseIndex];
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    const targetScale =
      current.key === "inhale" ? 1.08 : current.key === "hold" ? 1.08 : 0.76;

    Animated.timing(scale, {
      toValue: targetScale,
      duration: current.seconds * 1000,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      setPhaseIndex((prev) => {
        const next = (prev + 1) % PHASES.length;
        if (next === 0) setCycles((c) => c + 1);
        return next;
      });
    }, current.seconds * 1000);

    return () => clearTimeout(timer);
  }, [visible, phaseIndex, scale]);

  const current = PHASES[phaseIndex];

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.inner}>
          <Text style={styles.kicker}>
            {isEn ? "ONE MINUTE OF CALM" : "UN MINUTO EN CALMA"}
          </Text>

          <View style={styles.orbWrap}>
            <Animated.View style={[styles.orbOuter, { transform: [{ scale }] }]}>
              <View style={styles.orbInner} />
            </Animated.View>
          </View>

          <Text style={styles.phaseText}>
            {isEn ? current.en : current.es}
          </Text>
          <Text style={styles.subText}>
            {isEn
              ? `${current.seconds} seconds · ${cycles} ${cycles === 1 ? "cycle" : "cycles"}`
              : `${current.seconds} segundos · ${cycles} ${cycles === 1 ? "ciclo" : "ciclos"}`}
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
    backgroundColor: "rgba(24, 27, 51, 0.96)",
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
    color: GaleneColors.lunaSoft,
  },
  orbWrap: {
    height: 210,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 20,
  },
  orbOuter: {
    width: 146,
    height: 146,
    borderRadius: 73,
    backgroundColor: "rgba(184, 137, 62, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(233, 205, 146, 0.52)",
    alignItems: "center",
    justifyContent: "center",
  },
  orbInner: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "rgba(233, 205, 146, 0.22)",
  },
  phaseText: {
    fontFamily: GaleneFonts.serifItalic,
    fontSize: 34,
    color: GaleneColors.marfil,
    textAlign: "center",
  },
  subText: {
    marginTop: 8,
    fontFamily: GaleneFonts.sans,
    fontSize: 13,
    color: GaleneColors.brumaMuted,
  },
  closeBtn: {
    marginTop: 34,
    paddingVertical: 12,
    paddingHorizontal: 26,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.luna,
  },
  closeText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.72,
  },
});
