import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { Cormorant_Garamond, Geist, Geist_Mono, Inter } from "next/font/google";
import { AnalyticsProvider } from "@/components/AnalyticsProvider";
import { getSiteUrl } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
  display: "swap",
});
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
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

export const viewport: Viewport = {
  themeColor: "#1F2340",
  viewportFit: "cover",
};

/**
 * Reads x-nonce inside <Suspense> so Next.js 16 binds the per-request CSP nonce
 * to framework scripts on dynamic renders without blocking static /_not-found prerendering.
 */
async function NonceReader() {
  await headers();
  return null;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} ${cormorant.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Suspense fallback={null}>
          <NonceReader />
        </Suspense>
        <AnalyticsProvider>{children}</AnalyticsProvider>
      </body>
    </html>
  );
}
