"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clock, Lock, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getCoachVerificationGraceStatus } from "@/lib/referrals";

const DISMISS_STORAGE_PREFIX = "migymbrou_verif_banner_dismissed_v1_";

/**
 * Calcula la etapa de recordatorio para re-mostrar el aviso en hitos clave:
 * - "initial": más de 10 días restantes
 * - "d10": entre 6 y 10 días restantes (recordatorio 10 días antes)
 * - "d5": entre 2 y 5 días restantes (recordatorio 5 días antes)
 * - "d1": 1 día o menos restante (último recordatorio)
 */
function getReminderMilestone(daysRemaining: number): string {
  if (daysRemaining <= 1) return "d1";
  if (daysRemaining <= 5) return "d5";
  if (daysRemaining <= 10) return "d10";
  return "initial";
}

export function CoachVerificationGraceBanner({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { coachProfile, isDemoMode, hydrated } = useApp();
  const [dismissedMilestone, setDismissedMilestone] = useState<string | null>(
    null
  );
  const [storageReady, setStorageReady] = useState(false);

  const storageKey = `${DISMISS_STORAGE_PREFIX}${coachProfile.id || "default"}`;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      setDismissedMilestone(saved);
    } catch {
      setDismissedMilestone(null);
    } finally {
      setStorageReady(true);
    }
  }, [storageKey]);

  if (!hydrated) {
    return <>{children}</>;
  }

  const grace = getCoachVerificationGraceStatus(coachProfile);

  if (grace.state === "verified") {
    return <>{children}</>;
  }

  const isOnProfilePage = pathname.startsWith("/coach/profile");
  const isDashboardHome = pathname === "/coach";

  // Si venció el plazo de 15 días sin enviar verificación, bloqueamos operación excepto en /coach/profile
  if (!isDemoMode && grace.state === "expired_locked" && !isOnProfilePage) {
    return (
      <div className="mx-auto my-8 max-w-lg rounded-2xl border border-rose-500/35 bg-[#0e0f12] p-6 text-center shadow-2xl sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
          <Lock className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-white">
          Verificación de identidad requerida (Plazo de 15 días vencido)
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-zinc-400 sm:text-sm">
          Para prevenir cuentas múltiples y proteger a los alumnos, todo Coach debe
          subir su <strong className="text-zinc-200">Identificación Oficial</strong> y{" "}
          <strong className="text-zinc-200">Comprobación de Rostro (selfie)</strong>{" "}
          dentro de los primeros 15 días naturales desde su registro.
        </p>
        <p className="mt-2 text-xs text-zinc-400">
          En cuanto envíes tus documentos para revisión, tu acceso operativo se
          restablecerá.
        </p>
        <Link
          href="/coach/profile?tab=verificacion"
          className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 text-xs font-bold text-[#0a0a0a] transition hover:bg-emerald-400"
        >
          <ShieldCheck className="h-4 w-4" />
          Completar verificación ahora
        </Link>
      </div>
    );
  }

  const currentMilestone = getReminderMilestone(grace.daysRemaining);
  const showGraceBanner =
    isDashboardHome &&
    storageReady &&
    grace.state === "grace_active" &&
    dismissedMilestone !== currentMilestone;

  const handleDismiss = () => {
    setDismissedMilestone(currentMilestone);
    try {
      window.localStorage.setItem(storageKey, currentMilestone);
    } catch {
      // ignore storage errors
    }
  };

  return (
    <>
      {showGraceBanner && (
        <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="flex min-w-0 items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span className="leading-relaxed">
              <strong>Verificación obligatoria:</strong> te quedan{" "}
              <strong className="text-white">{grace.daysRemaining} día(s)</strong> de
              15 para subir tu ID oficial y foto de rostro y mantener tu panel activo.
            </span>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2">
            <Link
              href="/coach/profile?tab=verificacion"
              className="inline-flex h-8 shrink-0 items-center rounded-xl bg-emerald-500 px-3.5 text-[11px] font-bold text-[#0a0a0a] transition hover:bg-emerald-400"
            >
              Verificar ahora →
            </Link>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Cerrar recordatorio de verificación"
              title="Cerrar (te recordaremos antes del vencimiento)"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-500/25 bg-black/25 text-amber-300 transition hover:bg-amber-500/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {isDashboardHome && grace.state === "pending_review" && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-xs text-zinc-300">
          <Clock className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Tu verificación de identidad y rostro fue enviada y está en revisión por
            administración.
          </span>
        </div>
      )}

      {children}
    </>
  );
}
