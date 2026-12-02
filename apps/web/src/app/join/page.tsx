import { JoinClient } from "@/components/v3/JoinClient";
import { safeRedirectPath } from "@/lib/redirects";
import "../pages.css";

export const metadata = {
  title: "Entrar · Galene",
  alternates: { canonical: "/join" },
};

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  const rawError = Array.isArray(params.error) ? params.error[0] : params.error;

  const nextPath = safeRedirectPath(rawNext, "/account");
  const initialError = rawError === "auth";

  return <JoinClient nextPath={nextPath} initialError={initialError} />;
}
