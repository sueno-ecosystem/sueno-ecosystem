import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Check, X } from "lucide-react";
import { getAdminSession } from "@/lib/auth";
import { getMembersBucket, getPublicBucket } from "@/lib/media/storage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Health · Galene Admin",
  robots: { index: false, follow: false },
};

interface CheckItem {
  name: string;
  configured: boolean;
}

interface ServiceGroup {
  service: string;
  ready: boolean;
  vars: CheckItem[];
}

function hasEnv(name: string): boolean {
  const val = process.env[name];
  return typeof val === "string" && val.trim().length > 0;
}

export default async function HealthPage() {
  const session = await getAdminSession();
  if (session.status !== "ok") {
    redirect("/login");
  }

  const r2Creds =
    hasEnv("R2_ACCOUNT_ID") &&
    hasEnv("R2_ACCESS_KEY_ID") &&
    hasEnv("R2_SECRET_ACCESS_KEY");

  const groups: ServiceGroup[] = [
    {
      service: "Supabase",
      ready: hasEnv("NEXT_PUBLIC_SUPABASE_URL") && hasEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
      vars: [
        { name: "NEXT_PUBLIC_SUPABASE_URL", configured: hasEnv("NEXT_PUBLIC_SUPABASE_URL") },
        {
          name: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
          configured: hasEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
        },
      ],
    },
    {
      service: "Stripe",
      ready: hasEnv("STRIPE_SECRET_KEY"),
      vars: [{ name: "STRIPE_SECRET_KEY", configured: hasEnv("STRIPE_SECRET_KEY") }],
    },
    {
      service: "R2 Public (galene-media)",
      ready: r2Creds && Boolean(getPublicBucket()) && hasEnv("NEXT_PUBLIC_MEDIA_BASE_URL"),
      vars: [
        { name: "R2_ACCOUNT_ID", configured: hasEnv("R2_ACCOUNT_ID") },
        { name: "R2_ACCESS_KEY_ID", configured: hasEnv("R2_ACCESS_KEY_ID") },
        { name: "R2_SECRET_ACCESS_KEY", configured: hasEnv("R2_SECRET_ACCESS_KEY") },
        { name: "R2_BUCKET_PUBLIC", configured: Boolean(getPublicBucket()) },
        { name: "NEXT_PUBLIC_MEDIA_BASE_URL", configured: hasEnv("NEXT_PUBLIC_MEDIA_BASE_URL") },
      ],
    },
    {
      service: "R2 Members (galene-members)",
      ready: r2Creds && Boolean(getMembersBucket()),
      vars: [
        { name: "R2_ACCOUNT_ID", configured: hasEnv("R2_ACCOUNT_ID") },
        { name: "R2_ACCESS_KEY_ID", configured: hasEnv("R2_ACCESS_KEY_ID") },
        { name: "R2_SECRET_ACCESS_KEY", configured: hasEnv("R2_SECRET_ACCESS_KEY") },
        { name: "R2_BUCKET_MEMBERS", configured: Boolean(getMembersBucket()) },
      ],
    },
    {
      service: "PostHog",
      ready: hasEnv("NEXT_PUBLIC_POSTHOG_KEY") || hasEnv("NEXT_PUBLIC_POSTHOG_DASHBOARD_URL"),
      vars: [
        { name: "NEXT_PUBLIC_POSTHOG_KEY", configured: hasEnv("NEXT_PUBLIC_POSTHOG_KEY") },
        { name: "NEXT_PUBLIC_POSTHOG_HOST", configured: hasEnv("NEXT_PUBLIC_POSTHOG_HOST") },
        {
          name: "NEXT_PUBLIC_POSTHOG_DASHBOARD_URL",
          configured: hasEnv("NEXT_PUBLIC_POSTHOG_DASHBOARD_URL"),
        },
      ],
    },
    {
      service: "Resend",
      ready: hasEnv("RESEND_API_KEY"),
      vars: [{ name: "RESEND_API_KEY", configured: hasEnv("RESEND_API_KEY") }],
    },
    {
      service: "Site",
      ready: hasEnv("NEXT_PUBLIC_SITE_URL"),
      vars: [{ name: "NEXT_PUBLIC_SITE_URL", configured: hasEnv("NEXT_PUBLIC_SITE_URL") }],
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Environment Health</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Server-side configuration status for admin services (boolean only; values are never exposed).
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {groups.map((group) => (
          <div
            key={group.service}
            className="rounded-lg border border-border bg-bg-subtle p-4"
          >
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <h2 className="text-sm font-semibold text-fg">{group.service}</h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                  group.ready
                    ? "bg-emerald-500/15 text-emerald-500"
                    : "bg-amber-500/15 text-amber-500"
                }`}
              >
                {group.ready ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                {group.ready ? "true" : "false"}
              </span>
            </div>
            <ul className="mt-3 space-y-1.5">
              {group.vars.map((v) => (
                <li key={v.name} className="flex items-center justify-between text-xs">
                  <code className="text-fg-muted">{v.name}</code>
                  <span
                    className={`inline-flex items-center gap-1 font-mono ${
                      v.configured ? "text-emerald-500" : "text-fg-muted"
                    }`}
                  >
                    {v.configured ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
                    {String(v.configured)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
