import type { Session, User } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import React, { createContext, useContext, useEffect, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "./supabase";

WebBrowser.maybeCompleteAuthSession();

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  configured: boolean;
  sendMagicLink: (email: string) => Promise<{ ok: boolean; error?: string }>;
  signInWithOAuth: (
    provider: "apple" | "google"
  ) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  loading: true,
  configured: false,
  sendMagicLink: async () => ({ ok: false, error: "Not initialized" }),
  signInWithOAuth: async () => ({ ok: false, error: "Not initialized" }),
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const configured = isSupabaseConfigured();

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) {
          setSession(data.session ?? null);
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
    });

    const handleDeepLink = (url: string | null) => {
      if (!url) return;
      if (url.includes("code=") || url.includes("access_token=")) {
        completeAuthFromUrl(url).catch(() => {});
      }
    };

    Linking.getInitialURL().then(handleDeepLink).catch(() => {});
    const linkSub = Linking.addEventListener("url", ({ url }) =>
      handleDeepLink(url)
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
      linkSub.remove();
    };
  }, []);

  const completeAuthFromUrl = async (
    callbackUrl: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const supabase = getSupabase();
    if (!supabase) {
      return { ok: false, error: "Supabase no está configurado en este entorno." };
    }

    const queryPart = callbackUrl.split("?")[1]?.split("#")[0] ?? "";
    const hashPart = callbackUrl.split("#")[1] ?? "";
    const queryParams = new URLSearchParams(queryPart);
    const hashParams = new URLSearchParams(hashPart);

    const errDesc =
      queryParams.get("error_description") ?? hashParams.get("error_description");
    if (errDesc) {
      return { ok: false, error: errDesc };
    }

    const code = queryParams.get("code");
    if (code) {
      const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
      if (exErr) return { ok: false, error: exErr.message };
      return { ok: true };
    }

    const accessToken =
      hashParams.get("access_token") ?? queryParams.get("access_token");
    const refreshToken =
      hashParams.get("refresh_token") ?? queryParams.get("refresh_token");
    if (accessToken && refreshToken) {
      const { error: sessErr } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (sessErr) return { ok: false, error: sessErr.message };
      return { ok: true };
    }

    return { ok: false, error: "No se pudo completar el inicio de sesión." };
  };

  const sendMagicLink = async (
    email: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const supabase = getSupabase();
    if (!supabase) {
      return { ok: false, error: "Supabase no está configurado en este entorno." };
    }
    const clean = email.trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      return { ok: false, error: "Escribe un correo válido." };
    }

    const redirectTo = Linking.createURL("auth/callback");
    const { error } = await supabase.auth.signInWithOtp({
      email: clean,
      options: { emailRedirectTo: redirectTo },
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  };

  const signInWithOAuth = async (
    provider: "apple" | "google"
  ): Promise<{ ok: boolean; error?: string }> => {
    const supabase = getSupabase();
    if (!supabase) {
      return { ok: false, error: "Supabase no está configurado en este entorno." };
    }
    const redirectTo = Linking.createURL("auth/callback");
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });
    if (error || !data?.url) {
      return {
        ok: false,
        error: error?.message ?? "No se pudo iniciar la sesión.",
      };
    }

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== "success" || !result.url) {
      return { ok: false };
    }

    return completeAuthFromUrl(result.url);
  };

  const signOut = async () => {
    const supabase = getSupabase();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        loading,
        configured,
        sendMagicLink,
        signInWithOAuth,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
