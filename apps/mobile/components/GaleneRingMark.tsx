import React, { useEffect, useRef } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { GaleneColors } from "@/constants/theme";

/**
 * Signature Galene split horizon + real 3D gold ring mark (/assets/images/galene-ring.webp),
 * with separate left/right horizon lines that stop cleanly at the ring feet and animate smoothly.
 */
export function GaleneRingMark({
  width = 180,
  animated = true,
}: {
  width?: number;
  animated?: boolean;
}) {
  const height = Math.round(width * (975 / 1670));
  const totalWidth = width * 1.45;
  const lineWidth = (totalWidth - width) / 2 + width * 0.16;
  const lineBottom = height * 0.123;

  const leftAnim = useRef(new Animated.Value(animated ? 0 : 1)).current;
  const ringAnim = useRef(new Animated.Value(animated ? 0 : 1)).current;
  const rightAnim = useRef(new Animated.Value(animated ? 0 : 1)).current;

  useEffect(() => {
    if (!animated) {
      leftAnim.setValue(1);
      ringAnim.setValue(1);
      rightAnim.setValue(1);
      return;
    }

    let cancelled = false;
    let sequence: Animated.CompositeAnimation | null = null;
    const useNativeDriver = Platform.OS !== "web";

    const setFinal = () => {
      leftAnim.setValue(1);
      ringAnim.setValue(1);
      rightAnim.setValue(1);
    };

    void AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) {
          setFinal();
          return;
        }

        leftAnim.setValue(0);
        ringAnim.setValue(0);
        rightAnim.setValue(0);

        sequence = Animated.sequence([
          Animated.timing(leftAnim, {
            toValue: 1,
            duration: 900,
            easing: Easing.bezier(0.37, 0, 0.63, 1),
            useNativeDriver,
          }),
          Animated.timing(ringAnim, {
            toValue: 1,
            duration: 1100,
            easing: Easing.bezier(0.22, 1, 0.36, 1),
            useNativeDriver,
          }),
          Animated.timing(rightAnim, {
            toValue: 1,
            duration: 900,
            easing: Easing.bezier(0.37, 0, 0.63, 1),
            useNativeDriver,
          }),
        ]);
        sequence.start();
      })
      .catch(() => {
        if (!cancelled) {
          setFinal();
        }
      });

    return () => {
      cancelled = true;
      sequence?.stop();
    };
  }, [animated, leftAnim, ringAnim, rightAnim]);

  const leftTranslateX = leftAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-lineWidth / 2, 0],
  });
  const rightTranslateX = rightAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-lineWidth / 2, 0],
  });
  const ringTranslateY = ringAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [5, 0],
  });

  return (
    <View style={[styles.wrap, { width: totalWidth, height }]}>
      <Animated.View
        style={[
          styles.line,
          styles.leftLine,
          {
            width: lineWidth,
            bottom: lineBottom,
            opacity: leftAnim,
            transform: [{ translateX: leftTranslateX }, { scaleX: leftAnim }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.line,
          styles.rightLine,
          {
            width: lineWidth,
            bottom: lineBottom,
            opacity: rightAnim,
            transform: [{ translateX: rightTranslateX }, { scaleX: rightAnim }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.ringWrap,
          {
            width,
            height,
            opacity: ringAnim,
            transform: [{ translateY: ringTranslateY }],
          },
        ]}
      >
        <Image
          source={require("@/assets/images/galene-ring.webp")}
          style={[styles.ring, { width, height }]}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
      </Animated.View>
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
    height: 1.5,
    backgroundColor: "rgba(246, 241, 233, 0.72)",
    zIndex: 1,
  },
  leftLine: {
    left: 0,
  },
  rightLine: {
    right: 0,
  },
  ringWrap: {
    zIndex: 3,
  },
  ring: {
    shadowColor: GaleneColors.lunaSoft,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
  },
});
