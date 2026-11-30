import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import { AnalyticsProvider } from "@/components/AnalyticsProvider";
import { getSiteUrl } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: "Galene — Calm nights. Whole days.",
  description:
    "Understand what keeps waking you up and change it, without pills. Short lessons, a private 4am journal, and sleep setups matched to your nights.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Galene — Calm nights. Whole days.",
    description: "Understand what keeps waking you up and change it, without pills.",
    url: "/",
    siteName: "Galene",
    type: "website",
  },
};

export const dynamic = "force-dynamic";

export const viewport: Viewport = { themeColor: "#0b0f1a" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Read x-nonce on each request so Next.js attaches the CSP nonce to framework scripts.
  await headers();
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <AnalyticsProvider>{children}</AnalyticsProvider>
      </body>
    </html>
  );
}
