export const GaleneColors = {
  nocheDeep: "#0E1224",
  noche: "#1F2340",
  surface: "#171B33",
  surfaceElevated: "#232849",
  border: "rgba(201, 207, 214, 0.14)",
  borderStrong: "rgba(201, 207, 214, 0.24)",
  marfil: "#F6F1E9",
  bruma: "#C9CFD6",
  brumaMuted: "#8F99AD",
  luna: "#B8893E",
  lunaSoft: "#E9CD92",
  lunaGlow: "rgba(184, 137, 62, 0.18)",
  emeraldSoft: "rgba(110, 179, 146, 0.18)",
  emeraldText: "#9ED4B8",
  dangerSoft: "rgba(217, 119, 119, 0.16)",
  dangerText: "#E5A0A0",
} as const;

export const GaleneTheme = {
  dark: true,
  colors: {
    primary: GaleneColors.luna,
    background: GaleneColors.nocheDeep,
    card: GaleneColors.surface,
    text: GaleneColors.marfil,
    border: GaleneColors.border,
    notification: GaleneColors.luna,
  },
} as const;
