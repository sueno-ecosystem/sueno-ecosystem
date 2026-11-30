export const HERO_HOOKS: Record<string, string> = {
  "1": "No es miedo a morir. Es querer vivir muchos años, y bien.",
  "2": "Dormir mal no te quita la vida. Te quita los años buenos.",
  "3": "Cada noche cuenta para los años que vienen.",
  "4": "Despertarte a las 4am no es una emergencia.",
};

export function resolveHeroHook(param?: string | string[]): {
  hookId: string;
  hookText: string;
} {
  const raw = Array.isArray(param) ? param[0] : param;
  if (raw && raw in HERO_HOOKS) {
    return { hookId: raw, hookText: HERO_HOOKS[raw] };
  }
  const envHook = process.env.NEXT_PUBLIC_HERO_HOOK;
  if (envHook && envHook in HERO_HOOKS) {
    return { hookId: envHook, hookText: HERO_HOOKS[envHook] };
  }
  return { hookId: "1", hookText: HERO_HOOKS["1"] };
}
