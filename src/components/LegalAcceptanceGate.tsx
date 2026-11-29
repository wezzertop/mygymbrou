"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, FileText, ShieldCheck } from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  CURRENT_PRIVACY_VERSION,
  CURRENT_TERMS_VERSION,
  hasAcceptedCurrentLegal,
  LEGAL_SUPPORT_EMAIL,
} from "@/lib/legal";
import { Button, useHideCoachFab } from "@/components/ui";

export function LegalAcceptanceGate({ role }: { role: "coach" | "student" }) {
  const {
    hydrated,
    isDemoMode,
    authUserId,
    coachProfile,
    studentProfile,
    acceptCurrentLegalTerms,
  } = useApp();

  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const profile = role === "coach" ? coachProfile : studentProfile;

  // Solo exigir gate en cuentas reales autenticadas cuya versión vigente aún no esté registrada
  const needsAcceptance =
    hydrated &&
    !isDemoMode &&
    Boolean(authUserId) &&
    Boolean(profile?.id) &&
    !hasAcceptedCurrentLegal(profile, authUserId);

  useHideCoachFab(needsAcceptance);

  if (!needsAcceptance) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!acceptedTerms || !acceptedPrivacy) {
      setError(
        "Marca ambas casillas para confirmar que aceptas los Términos y Condiciones y el Aviso de Privacidad."
      );
      return;
    }
    setSubmitting(true);
    try {
      await acceptCurrentLegalTerms(role, `${role}_app_gate`);
    } catch {
      setError("No se pudo registrar tu aceptación. Intenta nuevamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-gate-title"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
    >
      <form
        onSubmit={handleConfirm}
        className="w-full max-w-lg space-y-5 rounded-2xl border border-white/15 bg-[#0e0f12] p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2
              id="legal-gate-title"
              className="text-base font-bold tracking-tight text-white sm:text-lg"
            >
              Actualización de Términos y Aviso de Privacidad
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Para continuar usando tu panel, expedientes y Estados de 24h en
              MiGymBrou, revisa y confirma la versión vigente (
              <span className="font-mono text-zinc-300">
                {CURRENT_TERMS_VERSION}
              </span>
              ).
            </p>
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#060607] p-3.5 text-xs text-zinc-300">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => {
                setError(null);
                setAcceptedTerms(e.target.checked);
              }}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-zinc-600 bg-[#0e0f12] accent-emerald-500"
            />
            <span className="leading-relaxed">
              He leído y acepto los{" "}
              <Link
                href="/terminos"
                target="_blank"
                className="font-semibold text-emerald-400 underline hover:text-emerald-300"
              >
                Términos y Condiciones ({CURRENT_TERMS_VERSION})
              </Link>{" "}
              incluyendo planes vigentes, verificación y normas de Estados 24h.
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 border-t border-white/[0.06] pt-2.5">
            <input
              type="checkbox"
              checked={acceptedPrivacy}
              onChange={(e) => {
                setError(null);
                setAcceptedPrivacy(e.target.checked);
              }}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-zinc-600 bg-[#0e0f12] accent-emerald-500"
            />
            <span className="leading-relaxed">
              He leído y acepto el{" "}
              <Link
                href="/privacidad"
                target="_blank"
                className="font-semibold text-emerald-400 underline hover:text-emerald-300"
              >
                Aviso de Privacidad Integral ({CURRENT_PRIVACY_VERSION})
              </Link>{" "}
              y autorizo el registro electrónico trazable de mi aceptación (fecha,
              hora y metadatos técnicos).
            </span>
          </label>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
            {error}
          </p>
        )}

        <div className="space-y-2.5">
          <Button
            type="submit"
            variant="emerald"
            size="lg"
            fullWidth
            disabled={submitting || !acceptedTerms || !acceptedPrivacy}
          >
            <CheckCircle2 className="h-4 w-4" />
            {submitting ? "Registrando firma..." : "Aceptar y continuar"}
          </Button>
          <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-zinc-500">
            <FileText className="h-3 w-3" />
            Dudas o derechos ARCO:{" "}
            <a
              href={`mailto:${LEGAL_SUPPORT_EMAIL}`}
              className="text-zinc-300 hover:underline"
            >
              {LEGAL_SUPPORT_EMAIL}
            </a>
          </p>
        </div>
      </form>
    </div>
  );
}
