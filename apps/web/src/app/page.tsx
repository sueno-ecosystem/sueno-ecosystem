import Link from "next/link";
import { CheckoutButton } from "@/components/CheckoutButton";
import { FaqList } from "@/components/FaqList";
import { LandingTracker } from "@/components/LandingTracker";
import { WaitlistForm } from "@/components/WaitlistForm";
import { HeroV3 } from "@/components/v3/HeroV3";
import { resolveHeroHook } from "@/lib/hooks-v3";
import "./v3.css";

const FOUNDING_PRICE = "$29";
const FOUNDING_TERM = "first 3 months";
const REGULAR_PRICE = "$19/month";

const features = [
  {
    title: "Learn",
    body: "Short videos across environment, clothing, wearables, medications and sleep basics. Two minutes each, made to watch in bed.",
  },
  {
    title: "The 4am Journal",
    body: "When you wake up, dump what's in your head in night mode, then tap what's keeping you up. Your words never leave your phone.",
  },
  {
    title: "Bundles",
    body: "Based on what you tag, Galene suggests one or two sleep setups from brands we've vetted: cooler sheets, better light, quieter rooms.",
  },
];

const faqs = [
  {
    q: "When does Galene open?",
    a: "We're building it now. Founding members get early access first and updates along the way.",
  },
  {
    q: "iPhone or Android?",
    a: "Both. You'll get a link to download it when it's ready.",
  },
  {
    q: "Is my journal private?",
    a: "Yes. What you write stays on your phone. If you choose to, only the quick tags you tap (like \"too hot\") sync, to personalize suggestions.",
  },
  {
    q: "Is this medical treatment?",
    a: "No. Galene is education and habit tools, not medical care. If you take sleep medication or think you have a sleep disorder, talk to your doctor before changing anything.",
  },
  {
    q: "What if I change my mind?",
    a: "Email us before launch and we'll refund your founding membership in full.",
  },
];

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ hook?: string | string[] }>;
}) {
  const params = await searchParams;
  const { hookId, hookText } = resolveHeroHook(params.hook);

  return (
    <main className="flex-1 min-w-0">
      <LandingTracker />

      {/* Phase 1: v3 Hero + 280px Dawn */}
      <HeroV3 hookId={hookId} hookText={hookText} />
      <div aria-hidden="true" className="v3-dawn" />

      {/* Placeholder Marfil spacer until Phase 2 sections replace the lower bands */}
      <div className="bg-[#F6F1E9] h-12" aria-hidden="true" />

      {/* Temporary lower sections kept functional until Phases 2 & 3 */}
      <section data-section="features" className="border-t border-line">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="text-center text-2xl font-semibold sm:text-3xl">Three tools for better nights</h2>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="rounded-3xl border border-line bg-card p-7">
                <h3 className="text-lg font-semibold text-accent">{f.title}</h3>
                <p className="mt-3 leading-relaxed text-muted">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="v3offer" data-section="founding" className="border-t border-line">
        <div className="mx-auto max-w-3xl px-6 py-20 text-center">
          <div id="founding" className="rounded-3xl border border-accent/40 bg-card p-8 sm:p-12">
            <p className="text-sm font-medium tracking-widest text-accent uppercase">Founding member</p>
            <p className="mt-4 text-5xl font-semibold">{FOUNDING_PRICE}</p>
            <p className="mt-2 text-muted">
              one-time, covers your {FOUNDING_TERM} after launch. After that, {REGULAR_PRICE} only if you choose to stay.
            </p>
            <ul className="mx-auto mt-8 max-w-sm space-y-3 text-left text-muted">
              <li>✓ Early access before public launch</li>
              <li>✓ Founding price while Galene is new</li>
              <li>✓ Help shape what we build</li>
              <li>✓ Full refund if you change your mind before launch</li>
            </ul>
            <div className="mt-10 flex justify-center">
              <CheckoutButton location="founding">Reserve my spot · {FOUNDING_PRICE}</CheckoutButton>
            </div>
          </div>
        </div>
      </section>

      <section id="waitlist" data-section="waitlist" className="border-t border-line">
        <div className="mx-auto flex max-w-3xl flex-col items-center px-6 py-20 text-center">
          <h2 className="text-2xl font-semibold sm:text-3xl">Not ready yet?</h2>
          <p className="mt-3 text-muted">Get one email when Galene opens. Nothing else.</p>
          <div className="mt-8 flex w-full justify-center">
            <WaitlistForm />
          </div>
        </div>
      </section>

      <section data-section="faq" className="border-t border-line">
        <div className="mx-auto max-w-3xl px-6 py-20">
          <h2 className="text-center text-2xl font-semibold sm:text-3xl">Questions</h2>
          <FaqList items={faqs} />
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 py-10 text-sm text-muted sm:flex-row">
          <p>© 2026 Galene · Calm nights. Whole days.</p>
          <div className="flex items-center gap-6">
            <Link href="/privacy" className="underline-offset-4 hover:text-foreground hover:underline">
              Privacy
            </Link>
            <p>Education and habit tools, not medical advice.</p>
          </div>
        </div>
      </footer>
    </main>
  );
}
