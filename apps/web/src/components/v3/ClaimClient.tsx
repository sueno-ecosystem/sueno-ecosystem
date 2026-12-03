"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeaderV3 } from "@/components/v3/PageHeaderV3";

export type ClaimMode = "found" | "done" | "none";

export function ClaimClient({
  email,
  isAppleRelay,
  initialMode,
  itemTitle,
  paidAtLabel,
  amountLabel,
  accessLabel,
}: {
  email: string;
  isAppleRelay: boolean;
  initialMode: ClaimMode;
  itemTitle: string;
  paidAtLabel: string;
  amountLabel: string;
  accessLabel: string;
}) {
  const [mode, setMode] = useState<ClaimMode>(initialMode);
  const [nextPath, setNextPath] = useState<string>("/inicio");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClaim() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/claim", { method: "POST" });
      const data = (await res.json()) as {
        claimed?: boolean;
        nextPath?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "No pudimos unir tu compra.");
      if (data.nextPath) setNextPath(data.nextPath);
      setMode(data.claimed ? "done" : "none");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No pudimos unir tu compra. Intenta de nuevo."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="pg">
      <PageHeaderV3 />
      <main className="pg-claim-main">
        {mode === "found" && (
          <>
            <p className="pg-cap pg-cap-muted-day">Tu compra</p>
            <h1 className="pg-serif pg-claim-h1">Te estaba esperando.</h1>
            <p className="pg-claim-lead">
              Encontramos una compra pagada con{" "}
              <strong style={{ color: "#1F2340", fontWeight: 500 }}>
                <span className="pg-ph">{email}</span>
              </strong>
              , el mismo correo con el que entraste.
            </p>

            <div className="pg-card pg-claim-card">
              <div className="pg-claim-card-head">
                <h2 className="pg-serif">{itemTitle}</h2>
                <span className="pg-chip pg-claim-chip">Sin reclamar</span>
              </div>
              <dl className="pg-claim-dl">
                <dt>Pagada</dt>
                <dd>
                  <span className="pg-ph">{paidAtLabel}</span>
                </dd>
                <dt>Monto</dt>
                <dd>
                  <span className="pg-ph">{amountLabel}</span>
                </dd>
                <dt>Acceso</dt>
                <dd>{accessLabel}</dd>
              </dl>

              {error && <p className="pg-claim-error">{error}</p>}

              <button
                type="button"
                disabled={loading}
                onClick={handleClaim}
                className="btn-day pg-claim-btn"
              >
                {loading ? "Uniendo…" : "Unir a mi cuenta"}
              </button>
            </div>

            <p className="pg-fine pg-claim-foot">
              ¿No es tu compra? Escríbenos a{" "}
              <a href="mailto:soporte@galenerituals.com">soporte@galenerituals.com</a>
            </p>
          </>
        )}

        {mode === "done" && (
          <>
            <p className="pg-cap" style={{ margin: 0, color: "#8A6528" }}>
              Listo
            </p>
            <h1 className="pg-serif pg-claim-h1">Tu compra está unida a tu cuenta.</h1>
            <p className="pg-claim-lead">
              Ya puedes continuar con tu acceso en Galene.
            </p>
            <div className="pg-claim-actions">
              <Link className="btn-day" href={nextPath}>
                Continuar
              </Link>
              <Link className="pg-link" href="/account">
                Ir a mi cuenta
              </Link>
            </div>
          </>
        )}

        {mode === "none" && (
          <>
            <h1 className="pg-serif pg-claim-h1">
              No encontramos una compra con este correo.
            </h1>
            <p className="pg-claim-lead">
              Puede que hayas pagado con otro. Entra con ese correo, o escríbenos con tu
              recibo y lo resolvemos.
            </p>
            <p
              className="pg-fine"
              style={{
                margin: "12px 0 0",
                color: isAppleRelay ? "#1F2340" : undefined,
                fontWeight: isAppleRelay ? 500 : undefined,
              }}
            >
              ¿Entraste con Apple y elegiste ocultar tu correo? Para reclamar tu preventa o
              pedido, entra con el correo con el que pagaste.
            </p>
            <div className="pg-claim-actions">
              <Link className="btn-day" href="/join?next=/claim">
                Entrar con otro correo
              </Link>
              <a
                href="mailto:soporte@galenerituals.com"
                style={{
                  fontSize: "14px",
                  minHeight: "44px",
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                soporte@galenerituals.com
              </a>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
