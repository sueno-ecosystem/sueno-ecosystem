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
import { GaleneColors } from "@/constants/theme";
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
        <View style={styles.card}>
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
              ? `${current.seconds} seconds · ${cycles} ${cycles === 1 ? "cycle" : "cycles"} completed`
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
    backgroundColor: "rgba(9, 12, 24, 0.92)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: GaleneColors.surface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: GaleneColors.border,
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: "center",
  },
  kicker: {
    fontSize: 11,
    letterSpacing: 2.2,
    color: GaleneColors.lunaSoft,
    fontWeight: "600",
  },
  orbWrap: {
    height: 190,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 16,
  },
  orbOuter: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(184, 137, 62, 0.16)",
    borderWidth: 1.5,
    borderColor: "rgba(233, 205, 146, 0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  orbInner: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "rgba(233, 205, 146, 0.24)",
  },
  phaseText: {
    fontSize: 26,
    color: GaleneColors.marfil,
    fontWeight: "400",
    textAlign: "center",
  },
  subText: {
    marginTop: 8,
    fontSize: 13,
    color: GaleneColors.brumaMuted,
  },
  closeBtn: {
    marginTop: 28,
    paddingVertical: 13,
    paddingHorizontal: 26,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.luna,
  },
  closeText: {
    color: GaleneColors.marfil,
    fontSize: 14,
    fontWeight: "500",
  },
  pressed: {
    opacity: 0.75,
  },
});
