import React from "react";
import { Image, StyleSheet, View } from "react-native";
import { GaleneColors } from "@/constants/theme";

/**
 * Signature Galene horizon + real 3D gold ring mark (/assets/images/galene-ring.webp),
 * layered with the ring cleanly on top of the horizon line.
 */
export function GaleneRingMark({ width = 180 }: { width?: number }) {
  const height = Math.round(width * (975 / 1670));

  return (
    <View style={[styles.wrap, { width: width * 1.45, height }]}>
      <View style={[styles.line, { bottom: height * 0.123 }]} />
      <Image
        source={require("@/assets/images/galene-ring.webp")}
        style={[styles.ring, { width, height }]}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "flex-end",
    position: "relative",
  },
  line: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: "rgba(246, 241, 233, 0.55)",
    zIndex: 1,
  },
  ring: {
    zIndex: 3,
    shadowColor: GaleneColors.lunaSoft,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
  },
});
