import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { FaqList } from "@/components/FaqList";
import { LandingTracker } from "@/components/LandingTracker";
import { FooterV3 } from "@/components/v3/FooterV3";
import { GenerationsV3, type PublicTestimonial } from "@/components/v3/GenerationsV3";
import { HeroV3 } from "@/components/v3/HeroV3";
import { NightsTimelineV3 } from "@/components/v3/NightsTimelineV3";
import { OfferV3 } from "@/components/v3/OfferV3";
import { RibbonLayer } from "@/components/v3/RibbonLayer";
import { resolveHeroHook } from "@/lib/hooks-v3";
import { localizePath } from "@/lib/i18n";
import { getRequestLocale } from "@/lib/i18n-server";
import { buildPageMetadata, getSiteSeo } from "@/lib/seo";
import { getMediaBaseUrl, getSiteUrl } from "@/lib/site";
import { getPodcastShow, getSiteContentMap, isSafeHttpUrl } from "@/lib/site-content";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import "./v3.css";

export const instant = false;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string | string[] }>;
}): Promise<Metadata> {
  const [params, locale] = await Promise.all([searchParams, getRequestLocale()]);
  const preview = params.preview === "1";
  const seo = await getSiteSeo(locale, preview);
  return buildPageMetadata({ seo, locale, path: "/", isHome: true });
}

const V3_FAQS_ES = [
  {
    q: "¿Cuándo abre la app de Galene?",
    a: "Estamos construyéndola ahora. Puedes crear tu cuenta gratis hoy y te avisamos en cuanto abra.",
  },
  {
    q: "¿Mi diario es privado?",
    a: "Sí. Lo que escribes se queda cifrado en tu teléfono y nunca sale de ahí.",
  },
  {
    q: "¿Es un tratamiento médico?",
    a: "No. Galene acompaña, no diagnostica. Habla con tu médica antes de cambiar un medicamento.",
  },
  {
    q: "¿Envían a Colombia y Estados Unidos?",
    a: "Sí. Cada pieza en la tienda muestra tiempos de envío y condiciones claras antes de comprar.",
  },
  {
    q: "¿Tiene costo unirse a la comunidad?",
    a: "No. La comunidad, las guías y los episodios son gratuitos al crear tu cuenta.",
  },
];

const V3_FAQS_EN = [
  {
    q: "When does the Galene app open?",
    a: "We are building it now. You can create your free account today and we will notify you as soon as it opens.",
  },
  {
    q: "Is my journal private?",
    a: "Yes. What you write stays encrypted on your phone and never leaves your device.",
  },
  {
    q: "Is this a medical treatment?",
    a: "No. Galene accompanies, never diagnoses. Speak with your doctor before changing any medication.",
  },
  {
    q: "Do you ship to the US and Colombia?",
    a: "Yes. Every piece in the store shows clear shipping times and return policies before you check out.",
  },
  {
    q: "Does it cost anything to join the community?",
    a: "No. The community, guides, and episodes are free when you create your account.",
  },
];

async function getPublishedTestimonials(): Promise<PublicTestimonial[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("testimonials")
      .select("id, name, quote_es, quote_en, context_es, context_en, tone, image_key")
      .eq("status", "published")
      .order("position", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(30);

    if (error || !data) return [];
    const mediaBase = getMediaBaseUrl();
    return data.map((row) => ({
      id: row.id,
      name: row.name,
      quoteEs: row.quote_es,
      quoteEn: row.quote_en ?? "",
      contextEs: row.context_es ?? "",
      contextEn: row.context_en ?? "",
      tone: row.tone,
      imageUrl: row.image_key && mediaBase ? `${mediaBase}/${row.image_key}` : null,
    }));
  } catch {
    return [];
  }
}

interface LatestPodcastDrop {
  slug: string;
  title: string;
  titleEs: string | null;
  excerpt: string | null;
  excerptEs: string | null;
  coverUrl: string | null;
  episodeNumber: number | null;
  durationMinutes: number | null;
}

async function getLatestPodcastDrop(): Promise<LatestPodcastDrop | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("posts")
      .select(
        "slug, title, title_es, excerpt, excerpt_es, cover_key, episode_number, duration_seconds"
      )
      .eq("type", "episode")
      .eq("status", "published")
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;
    const mediaBase = getMediaBaseUrl();
    const durationMinutes =
      typeof data.duration_seconds === "number" && data.duration_seconds > 0
        ? Math.max(1, Math.round(data.duration_seconds / 60))
        : null;

    return {
      slug: data.slug,
      title: data.title,
      titleEs: data.title_es,
      excerpt: data.excerpt,
      excerptEs: data.excerpt_es,
      coverUrl: data.cover_key && mediaBase ? `${mediaBase}/${data.cover_key}` : null,
      episodeNumber: data.episode_number,
      durationMinutes,
    };
  } catch {
    return null;
  }
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ hook?: string | string[]; preview?: string | string[] }>;
}) {
  await connection();
  const params = await searchParams;
  const preview = params.preview === "1";
  const locale = await getRequestLocale();
  const [testimonials, latestEpisode, seo, podcastRes, footerRes] = await Promise.all([
    getPublishedTestimonials(),
    getLatestPodcastDrop(),
    getSiteSeo(locale, preview),
    getPodcastShow(preview),
    getSiteContentMap(["site.footer"], locale, preview),
  ]);
  const { hookId, hookText } = resolveHeroHook(params.hook);
  const isEn = locale === "en";

  const siteUrl = getSiteUrl();
  const footerObj = footerRes.map["site.footer"] ?? {};
  const sameAs = Array.from(
    new Set(
      [
        podcastRes.show?.youtube_url,
        podcastRes.show?.apple_url,
        podcastRes.show?.spotify_url,
        podcastRes.show?.instagram_url,
        footerObj.instagram_url,
        footerObj.youtube_url,
        footerObj.tiktok_url,
      ].filter(isSafeHttpUrl)
    )
  );
  const homeJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: seo.siteName || "Galene",
        url: siteUrl,
        logo: `${siteUrl}/icon.png`,
        ...(sameAs.length > 0 ? { sameAs } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: seo.siteName || "Galene",
        url: siteUrl,
        description: seo.homeDescription,
        inLanguage: isEn ? "en" : "es",
        publisher: { "@id": `${siteUrl}/#organization` },
      },
    ],
  };

  const podcastHref = latestEpisode
    ? localizePath(`/comunidad/${latestEpisode.slug}`, locale)
    : localizePath("/comunidad", locale);
  const podcastPill = latestEpisode?.episodeNumber
    ? isEn
      ? `Podcast · Episode ${latestEpisode.episodeNumber}`
      : `Podcast · Episodio ${latestEpisode.episodeNumber}`
    : isEn
      ? "Latest episode"
      : "Último episodio";
  const podcastMeta = latestEpisode?.durationMinutes
    ? `${latestEpisode.durationMinutes} min`
    : isEn
      ? "Galene Podcast"
      : "Podcast de Galene";
  const podcastTitle = latestEpisode
    ? isEn
      ? latestEpisode.title
      : latestEpisode.titleEs?.trim() || latestEpisode.title
    : isEn
      ? "“I tried it for 21 nights. Here is what changed and what did not.”"
      : "“Lo probé durante 21 noches. Te cuento qué cambió y qué no.”";
  const podcastExcerpt = latestEpisode
    ? isEn
      ? latestEpisode.excerpt
      : latestEpisode.excerptEs?.trim() || latestEpisode.excerpt
    : null;

  return (
    <main className="flex-1 min-w-0 v3-page">
      <script type="application/ld+json">
        {JSON.stringify(homeJsonLd).replace(/</g, "\\u003c")}
      </script>
      <LandingTracker />

      <RibbonLayer
        arcText={
          isEn
            ? "Fear keeps you awake. Calm brings you back."
            : "El miedo no te deja dormir. La calma, sí."
        }
      >
        {/* 1 · HERO + 280px DAWN */}
        <HeroV3 hookId={hookId} hookText={hookText} locale={locale} />
        <div aria-hidden="true" className="v3-dawn" />

        {/* 2 · ONE SENTENCE ON THE GOLD ARCH */}
        <section
          data-ribbon="1"
          data-arc-text="1"
          data-section="sentence"
          className="v3-sentence"
        >
          <h2 className="sr-only">
            {isEn
              ? "Fear keeps you awake. Calm brings you back."
              : "El miedo no te deja dormir. La calma, sí."}
          </h2>
          <p className="v3-sentence-sub">
            {isEn
              ? "At 4am they told you sleeping less takes years off your life."
              : "A las 4am te dijeron que dormir poco te quita años."}
          </p>
        </section>

        {/* 3 · LATEST PODCAST DROP */}
        <section data-section="founder" className="v3-founder-sec">
          <Link href={podcastHref} className="v3-founder-card">
            {latestEpisode?.coverUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={latestEpisode.coverUrl}
                alt={podcastTitle}
                className="v3-founder-photo"
              />
            )}
            <div className="v3-card-top">
              <span className="v3-pill v3-card-pill">{podcastPill}</span>
              <span className="v3-card-note">{podcastMeta}</span>
            </div>
            <div className="v3-founder-copy">
              <p className="v3-founder-quote">{podcastTitle}</p>
              {podcastExcerpt && (
                <p className="v3-founder-excerpt">{podcastExcerpt}</p>
              )}
              <p className="v3-founder-attr">
                {isEn
                  ? "Listen to the latest episode →"
                  : "Escuchar el último episodio →"}
              </p>
            </div>
          </Link>
        </section>

        {/* 4 · GENERATIONS */}
        <GenerationsV3 locale={locale} testimonials={testimonials} />

        {/* 5 · 30,000 NIGHTS TIMELINE */}
        <NightsTimelineV3 locale={locale} />

        {/* 6 · THE APP */}
        <section id="v3app" data-ribbon="1" data-section="app" className="v3-app">
          <p className="v3-pill v3-app-kicker">
            {isEn
              ? "The 4am Journal · a Galene journal"
              : "Diario de las 4am · un diario de Galene"}
          </p>
          <h2 className="v3-h2 v3-app-title">
            {isEn ? "For when you wake up." : "Para cuando te despiertas."}
          </h2>

          <div className="v3-phone-shell">
            <div className="v3-phone-screen">
              <svg
                width="56"
                height="32"
                viewBox="0 0 34 20"
                aria-hidden="true"
                className="v3-phone-logo"
              >
                <path
                  d="M1 12h8M25 12h8"
                  stroke="#C9CFD6"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <path
                  d="M9 12a8 8 0 0 1 16 0"
                  fill="none"
                  stroke="#B8893E"
                  strokeWidth="1.4"
                />
                <path
                  d="M1 17h32"
                  stroke="#C9CFD6"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
              <p className="v3-phone-headline">
                {isEn
                  ? "You are awake. That is okay."
                  : "Estás despierta. Está bien."}
              </p>
              <p className="v3-phone-sub">
                {isEn
                  ? "Waking up is not taking years off your life."
                  : "Despertarte no te está quitando años."}
              </p>
              <div className="v3-phone-prompts">
                <span className="v3-phone-prompt">
                  {isEn ? "Write what I am carrying" : "Escribir lo que cargo"}
                </span>
                <span className="v3-phone-prompt">
                  {isEn ? "Breathe for a minute" : "Respirar un minuto"}
                </span>
                <span className="v3-phone-prompt">
                  {isEn ? "Listen to something calm" : "Escuchar algo en calma"}
                </span>
              </div>
            </div>
          </div>

          <div className="v3-app-pills">
            <span className="v3-pill v3-app-pill">
              {isEn ? "Journal" : "Diario"}
            </span>
            <span className="v3-pill v3-app-pill">
              {isEn ? "Learn" : "Aprender"}
            </span>
            <span className="v3-pill v3-app-pill">La Selección</span>
          </div>
        </section>

        {/* 7 · THE MASK */}
        <section data-section="mask" className="v3-mask-sec">
          <div
            role="img"
            aria-label={
              isEn
                ? "Silk eye mask macro, placeholder"
                : "Macro del antifaz de seda, placeholder"
            }
            className="v3-mask-card"
          >
            <div className="v3-silk" aria-hidden="true" />
            <div className="v3-card-top">
              <span className="v3-pill v3-card-pill">Galene Atelier</span>
              <span className="v3-card-note">
                {isEn
                  ? "[Macro video: silk in motion, dawn light]"
                  : "[Video macro: seda en movimiento, luz de amanecer]"}
              </span>
            </div>
            <div className="v3-mask-bottom">
              <div className="v3-mask-copy">
                <p className="v3-mask-title">
                  {isEn ? "Silk eye mask" : "Antifaz de seda"}
                </p>
                <p className="v3-pill v3-mask-sub">
                  {isEn ? "Handmade in Colombia" : "Hecho a mano en Colombia"}
                </p>
              </div>
              <a className="btn-night v3-mask-cta" href="#v3offer">
                {isEn ? "Explore Galene" : "Reservar el mío"}
              </a>
            </div>
          </div>
        </section>

        {/* 8 · OFFER (COMMUNITY + STORE) */}
        <OfferV3 locale={locale} />

        {/* 9 · FAQ */}
        <section id="v3faq" data-ribbon="1" data-section="faq" className="v3-faq-sec">
          <FaqList variant="v3" items={isEn ? V3_FAQS_EN : V3_FAQS_ES} />
        </section>

        {/* 10 · 300px DUSK + FOOTER */}
        <FooterV3 withDusk locale={locale} />
      </RibbonLayer>
    </main>
  );
}
