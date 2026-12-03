import { connection } from "next/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { UiPreviewClient } from "@/components/shared/UiPreviewClient";
import "@/app/member-area.css";

export const instant = false;

export const metadata: Metadata = {
  title: "UI Components Preview — Galene",
  robots: { index: false, follow: false },
};

export default async function UiPreviewPage() {
  await connection();
  if (process.env.VERCEL_ENV === "production") {
    notFound();
  }
  return <UiPreviewClient />;
}
