import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { GaleneColors } from "@/constants/theme";

interface FadeBandProps {
  direction?: "midnight-to-marfil" | "marfil-to-midnight";
  height?: number;
}

/**
 * Full-bleed smooth SVG gradient transition between Midnight (#1F2340) and Marfil (#F6F1E9).
 * Replaces flat translucent bars so there are never harsh horizontal borders on any phone width.
 */
export function FadeBand({
  direction = "midnight-to-marfil",
  height = 38,
}: FadeBandProps) {
  const isToMarfil = direction === "midnight-to-marfil";
  const topColor = isToMarfil ? GaleneColors.noche : GaleneColors.marfil;
  const bottomColor = isToMarfil ? GaleneColors.marfil : GaleneColors.noche;
  const gradId = isToMarfil ? "galeneFadeDown" : "galeneFadeUp";

  return (
    <View style={[styles.wrap, { height }]} pointerEvents="none">
      <Svg width="100%" height={height} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={topColor} stopOpacity="1" />
            <Stop offset="55%" stopColor={topColor} stopOpacity="0.45" />
            <Stop offset="100%" stopColor={bottomColor} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height={height} fill={`url(#${gradId})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    overflow: "hidden",
  },
});
