"use client";

import { useEffect } from "react";

/**
 * Escala Tipográfica Estandarizada MiGymBrou (Mobile-First + Desktop)
 */
export const UI_TEXT = {
  h1: "text-xl sm:text-2xl font-bold tracking-tight text-white",
  h2: "text-base sm:text-lg font-semibold tracking-tight text-white",
  h3: "text-sm sm:text-base font-semibold text-white",
  subtitle: "text-xs sm:text-sm text-zinc-400 leading-relaxed",
  label: "block text-xs font-medium text-zinc-300 mb-1.5",
  badge: "text-[11px] sm:text-xs font-medium",
} as const;

/**
 * Tokens de Controles e Inputs Estandarizados
 * (En móvil globals.css garantiza font-size >= 16px para evitar auto-zoom en iOS)
 */
export const UI_INPUT = {
  base: "h-11 w-full rounded-xl border border-white/10 bg-[#0d0e11] px-3.5 text-base sm:text-sm text-white placeholder:text-zinc-500 transition focus:border-emerald-500/60 focus:outline-none disabled:opacity-50",
  compact:
    "h-9 w-full rounded-xl border border-white/10 bg-[#0d0e11] px-3 text-base sm:text-xs text-white placeholder:text-zinc-500 transition focus:border-emerald-500/60 focus:outline-none disabled:opacity-50",
  textarea:
    "min-h-[84px] w-full rounded-xl border border-white/10 bg-[#0d0e11] px-3.5 py-2.5 text-base sm:text-sm text-white placeholder:text-zinc-500 leading-relaxed transition focus:border-emerald-500/60 focus:outline-none disabled:opacity-50 resize-y",
  select:
    "h-11 w-full rounded-xl border border-white/10 bg-[#0d0e11] px-3.5 text-base sm:text-sm text-white transition focus:border-emerald-500/60 focus:outline-none disabled:opacity-50",
} as const;

/**
 * Superficies / Tarjetas Estandarizadas
 */
export const UI_CARD = {
  base: "rounded-2xl border border-white/[0.08] bg-[#0b0c0e]",
  elevated: "rounded-2xl border border-white/[0.1] bg-[#101216]",
  subtle: "rounded-xl border border-white/[0.06] bg-white/[0.02]",
} as const;

/**
 * Sistema ligero de coordinación para ocultar el FAB flotante global (+)
 * cuando hay una barra flotante de selección o un modal abierto.
 */
const FAB_SUPPRESS_EVENT = "migymbrou:fab-suppress-change";
let activeSuppressors = 0;

export function getFabSuppressedCount(): number {
  return activeSuppressors;
}

export function subscribeFabSuppressed(callback: (suppressed: boolean) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback(activeSuppressors > 0);
  window.addEventListener(FAB_SUPPRESS_EVENT, handler);
  handler();
  return () => window.removeEventListener(FAB_SUPPRESS_EVENT, handler);
}

export function useHideCoachFab(active: boolean): void {
  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    activeSuppressors += 1;
    window.dispatchEvent(new Event(FAB_SUPPRESS_EVENT));
    return () => {
      activeSuppressors = Math.max(0, activeSuppressors - 1);
      window.dispatchEvent(new Event(FAB_SUPPRESS_EVENT));
    };
  }, [active]);
}
