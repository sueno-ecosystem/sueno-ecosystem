import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Cormorant_Garamond, Inter } from "next/font/google";
import { AnalyticsProvider } from "@/components/AnalyticsProvider";
import { getSiteUrl } from "@/lib/site";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: "Galene — Noches en calma. Días enteros.",
  description:
    "La casa del descanso femenino. Diario de las 4am, lecciones breves y descanso pensado para mujeres.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Galene — Noches en calma. Días enteros.",
    description: "La casa del descanso femenino. Calm nights. Whole days.",
    url: "/",
    siteName: "Galene",
    type: "website",
  },
};

export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  themeColor: "#1F2340",
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Read x-nonce on each request so Next.js attaches the CSP nonce to framework scripts.
  await headers();
  return (
    <html lang="es" className={`${inter.variable} ${cormorant.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <AnalyticsProvider>{children}</AnalyticsProvider>
      </body>
    </html>
  );
}
