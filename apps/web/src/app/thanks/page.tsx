import Link from "next/link";
import type { Metadata } from "next";
import { ThanksTracker } from "@/components/ThanksTracker";
import { RingIntro } from "@/components/shared/RingIntro";
import "@/app/member-area.css";

export const metadata: Metadata = {
  title: "Pago confirmado · Galene",
  alternates: { canonical: "/thanks" },
  robots: { index: false, follow: false },
};

export default function Thanks() {
  return (
    <div className="ma-pg ma-night min-h-screen overflow-hidden">
      <ThanksTracker />
      <header className="flex items-center justify-between px-[max(24px,4vw)] py-6">
        <Link href="/" className="ma-mark text-[#F6F1E9]">
          GALENE
        </Link>
        <nav aria-label="Principal" className="flex items-center gap-5 text-[13px] text-[#C9CFD6]">
          <Link href="/account" className="no-underline hover:text-[#F6F1E9]">
            Mi cuenta
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-[1080px] flex-1 px-[max(24px,4vw)] pb-24 pt-10 text-center">
        <div className="mx-auto max-w-[360px]">
          <RingIntro maxWidth={360} priority />
        </div>

        <p className="ma-cap jx-quote mt-12 text-[#C9CFD6]">Pago confirmado</p>
        <h1 className="ma-serif jx-quote mt-3 text-[clamp(44px,6vw,84px)] leading-[1.02] text-[#F6F1E9]">
          Ya eres parte de Galene.
        </h1>
        <p className="jx-quote mx-auto mt-5 max-w-[560px] text-[#C9CFD6]">
          Gracias por confiar en Galene. Te enviamos el recibo a tu correo.
        </p>

        <div className="mt-16 grid gap-6 text-left md:grid-cols-3">
          <div className="border-t border-[#5A6B7E] pt-5">
            <h2 className="ma-serif text-[26px] text-[#F6F1E9]">Revisa tu correo</h2>
            <p className="mt-2.5 text-[15px] text-[#C9CFD6]">
              Ahí está tu recibo y el resumen de tu compra o membresía.
            </p>
          </div>
          <div className="border-t border-[#B8893E] pt-5">
            <h2 className="ma-serif text-[26px] text-[#F6F1E9]">Tu cuenta está lista</h2>
            <p className="mt-2.5 text-[15px] text-[#C9CFD6]">
              Si compraste antes de iniciar sesión, entra con el mismo correo para unir tu acceso.
            </p>
          </div>
          <div className="border-t border-[#5A6B7E] pt-5">
            <h2 className="ma-serif text-[26px] text-[#F6F1E9]">Mientras tanto</h2>
            <p className="mt-2.5 text-[15px] text-[#C9CFD6]">
              Escucha el podcast y explora la comunidad. Cada episodio es una noche menos sola.
            </p>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-center gap-6">
          <Link href="/bienvenida" className="ma-btn-night">
            Continuar a Galene
          </Link>
          <Link href="/comunidad" className="text-sm text-[#C9CFD6] underline underline-offset-4">
            Escuchar el podcast
          </Link>
        </div>

        <p className="mt-14 text-[13px] text-[#5A6B7E]">
          ¿Algo no está bien? Escríbenos a{" "}
          <a href="mailto:soporte@galenesleep.com" className="underline">
            soporte@galenesleep.com
          </a>
        </p>
      </main>
    </div>
  );
}
