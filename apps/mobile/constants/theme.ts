import { Platform } from "react-native";

/**
 * Editorial Noche tokens matching Galene's web member area (member-area.css)
 * tuned for zero glare at 4am.
 */
export const GaleneColors = {
  noche: "#1F2340",
  nocheDeep: "#181B33",
  surface: "rgba(246, 241, 233, 0.04)",
  surfaceSoft: "rgba(246, 241, 233, 0.065)",
  surfaceElevated: "#262B4D",
  hairline: "rgba(246, 241, 233, 0.11)",
  hairlineStrong: "rgba(246, 241, 233, 0.22)",
  marfil: "#F6F1E9",
  bruma: "#C9CFD6",
  brumaMuted: "rgba(201, 207, 214, 0.62)",
  luna: "#B8893E",
  lunaSoft: "#E9CD92",
  lunaWash: "rgba(184, 137, 62, 0.14)",
  lunaBorder: "rgba(184, 137, 62, 0.48)",
  dangerSoft: "rgba(217, 119, 119, 0.12)",
  dangerText: "#E5A5A5",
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
