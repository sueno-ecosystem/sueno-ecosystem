import { Platform } from "react-native";

/**
 * Galene dual-surface tokens matching web member-area.css:
 * - Noche (#1F2340) for 4am / Journal / Breathing / Feature cards
 * - Marfil (#F6F1E9) for editorial daytime reading (Community, Learn, Profile, Reader)
 * - Luna (#B8893E) gold accents · Bruma (#C9CFD6) · Marea (#5A6B7E)
 */
export const GaleneColors = {
  // Night surfaces (4am, Journal, Feature cards)
  noche: "#1F2340",
  nocheDeep: "#181B33",
  surface: "rgba(246, 241, 233, 0.04)",
  surfaceSoft: "rgba(246, 241, 233, 0.065)",
  surfaceElevated: "#262B4D",
  hairline: "rgba(246, 241, 233, 0.12)",
  hairlineStrong: "rgba(246, 241, 233, 0.24)",

  // Day surfaces (Marfil editorial canvas — exact match to web after-login)
  marfil: "#F6F1E9",
  marfilCard: "#FBF8F3",
  marfilSoft: "#EFE8DC",
  marfilLine: "#E6E0D6",
  marea: "#5A6B7E",
  ink: "#1F2340",
  inkMuted: "#5A6B7E",

  // Shared accents
  bruma: "#C9CFD6",
  brumaMuted: "rgba(201, 207, 214, 0.68)",
  luna: "#B8893E",
  lunaDark: "#8A6528",
  lunaSoft: "#E9CD92",
  lunaWash: "rgba(184, 137, 62, 0.14)",
  lunaBorder: "rgba(184, 137, 62, 0.48)",
  dangerSoft: "rgba(196, 78, 78, 0.12)",
  dangerText: "#B94A4A",
  dangerTextNight: "#E5A5A5",
} as const;

export const GaleneFonts = {
  serif: "CormorantGaramond_400Regular",
  serifMedium: "CormorantGaramond_500Medium",
  serifItalic: "CormorantGaramond_400Regular_Italic",
  sans: "Inter_400Regular",
  sansMedium: "Inter_500Medium",
  sansSemi: "Inter_600SemiBold",
} as const;

/** Removes default yellow/blue browser focus outline on React Native Web TextInputs */
export const webNoOutline =
  Platform.OS === "web" ? ({ outlineStyle: "none" } as Record<string, string>) : {};
