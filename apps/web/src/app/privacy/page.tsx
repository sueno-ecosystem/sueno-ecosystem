import Link from "next/link";

export const metadata = {
  title: "Privacy · Galene",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl flex-1 px-6 py-20">
      <Link href="/" className="text-sm text-muted underline underline-offset-4 hover:text-foreground">
        ← Back to Galene
      </Link>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">Privacy</h1>
      <p className="mt-4 leading-relaxed text-muted">
        The 4am Journal (Diario) stays strictly on your phone. Journal entries never leave your device and are never
        sent to our servers or included in analytics.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Community comments</h2>
      <p className="mt-2 leading-relaxed text-muted">
        Comments you choose to post in Comunidad are visible to other active Galene members alongside your first name
        only (never your email or account ID). Comments are never indexed by search engines and are not visible to
        logged-out visitors. You can remove your own comments at any time.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Analytics</h2>
      <p className="mt-2 leading-relaxed text-muted">
        We use analytics and anonymous session recordings to improve the site. Specifically, we use privacy-first
        product analytics (PostHog) to understand which lessons and pages are helpful, measure page performance, and
        see how visitors find Galene. We do not send emails, names, or form contents to analytics, all session-replay
        inputs are masked, and we respect your browser&apos;s Do Not Track setting.
      </p>
    </main>
  );
}
